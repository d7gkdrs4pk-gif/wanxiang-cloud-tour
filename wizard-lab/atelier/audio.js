// W05 original procedural five-spell foley. No downloaded audio; no AudioContext is
// constructed until unlock() is called from a real user gesture.
const MAX_VOICES = 8, MAX_TRACE = 120, MAX_KEYS = 1024;
const number = (x, fallback = null) => Number.isFinite(x) ? x : fallback;
const aliases = { dead: 'enemyDead', winner: 'won', win: 'won', wardBroken: 'tideSealBreak', wardSummoned: 'tideSummoned',
  wardTreasure: 'gardenTreasure', fieldRelicChosen: 'relicChosen', fieldBellReady: 'bellGuard',
  flaskCaught: 'tideShard', flaskBurst: 'bellBlock',
  fieldBellBlock: 'bellBlock', wardWarn: 'eliteWindup', wardStrike: 'eliteImpact' };
const notes = [523.25, 659.25, 783.99, 1046.5, 1174.66, 1318.51, 1567.98];
const elements = ['ice', 'fire', 'lightning', 'wind', 'mirror'];
const elementNotes = { ice: 880, fire: 392, lightning: 1046.5, wind: 587.33, mirror: 1396.91 };
const spellTypes = ['spellWindup', 'spellCast', 'spellShot', 'spellArea', 'areaPulse', 'spellHit'];
function carrierOf(event) {
  if (elements.includes(event.carrier)) return event.carrier;
  if (event.type === 'chainHit') return 'lightning';
  if (event.type === 'fireBurst' || event.type === 'steamBurst') return 'fire';
  return 'ice';
}
const priorities = { flaskCaught:4, flaskBurst:5, frostLock:4, frostShellPlant:3, frostShellBurst:4, frostShot: 1, frostHit: 2, freeze: 3, comboWindup: 3, comboRelease: 4,
  chainHit: 2, steamBurst: 4, enemyHurt: 0, enemyDead: 1, playerHurt: 4,
  eliteWindup: 3, eliteImpact: 4, choice: 5, choiceMade: 5, won: 6, lost: 6,
  spellWindup: 2, spellCast: 2, spellShot: 1, spellArea: 2, areaPulse: 0, spellHit: 2,
  fireBurst: 3, chainChanged: 5, lurePlaced: 4, lureExpired: 2, corridorRayWarn: 4, corridorRayFire: 5, bellWarning: 4, bellStrike: 5, bellGuard: 2, bellBlock: 5, relicChosen: 5, tideShard: 5, tideSealHit: 2, tideSealBreak: 5, tideSummoned: 5, gardenTreasure: 5, gardenBloom: 5, gardenSummoned: 5 };
const durations = { flaskCaught:.20, flaskBurst:.36, frostLock:.24, frostShellPlant:.28, frostShellBurst:.31, frostShot: .145, frostHit: .115, freeze: .29, comboWindup: .48,
  comboRelease: .25, chainHit: .18, steamBurst: .31, enemyHurt: .09, enemyDead: .16,
  playerHurt: .21, eliteWindup: .29, eliteImpact: .28, choice: .24, choiceMade: .25,
  won: .68, lost: .5, spellWindup: .18, spellCast: .16, spellShot: .16,
  spellArea: .19, areaPulse: .09, spellHit: .16, fireBurst: .24, chainChanged: .21,
  lurePlaced: .39, lureExpired: .24, corridorRayWarn: .34, corridorRayFire: .25, bellWarning: .38, bellStrike: .72, bellGuard: .20, bellBlock: .35, relicChosen: .46, tideShard: .39, tideSealHit: .13, tideSealBreak: .52, tideSummoned: .82, gardenTreasure: .39, gardenBloom: .66, gardenSummoned: .82 };
const levels = { flaskCaught:.026, flaskBurst:.045, frostLock:.031, frostShellPlant:.028, frostShellBurst:.042, frostShot: .023, frostHit: .026, freeze: .03, comboWindup: .028,
  comboRelease: .039, chainHit: .025, steamBurst: .045, enemyHurt: .012, enemyDead: .021,
  playerHurt: .026, eliteWindup: .026, eliteImpact: .044, choice: .024, choiceMade: .024,
  won: .033, lost: .026, spellWindup: .012, spellCast: .024, spellShot: .024,
  spellArea: .024, areaPulse: .009, spellHit: .025, fireBurst: .032, chainChanged: .022,
  lurePlaced: .036, lureExpired: .018, corridorRayWarn: .040, corridorRayFire: .042, bellWarning: .035, bellStrike: .048, bellGuard: .018, bellBlock: .034, relicChosen: .030, tideShard: .038, tideSealHit: .018, tideSealBreak: .036, tideSummoned: .045, gardenTreasure: .036, gardenBloom: .041, gardenSummoned: .044 };

export function createBattleAudio({refinedFlask=false}={}) {
  const eventAliases = refinedFlask ? {...aliases, flaskCaught:'flaskCaught', flaskBurst:'flaskBurst'} : aliases;
  let context = null, input = null, master = null, capture = null, compressor = null;
  let enabled = true, volume = 1, unlockPromise = null, runId = 'local-0', runSerial = 0;
  let noiseBuffer = null;
  const active = new Set(), watermarks = new Map(), keys = new Set(), keyOrder = [], gates = new Map();
  const launches = new Set(), launchOrder = [];
  const stats = { version: 'W05', eventsConsumed: 0, duplicateEvents: 0, mutedEvents: 0,
    unknownEvents: 0, missingIds: 0, groupedHurt: 0, rateSuppressed: 0,
    overflowSuppressed: 0, voicesEvicted: 0, maxActiveVoices: 0, unlockAttempts: 0,
    buffersCreated: 0, groupedLaunches: 0, areaPulsesSuppressed: 0, counts: {}, profileCounts: {}, cues: [], errors: [] };
  function error(e) { stats.errors.push(String(e?.message || e)); if (stats.errors.length > 8) stats.errors.shift(); }
  function disconnect(node) { try { node?.disconnect(); } catch {} }
  function stopAll(predicate = () => true) { for (const voice of [...active]) if (predicate(voice)) voice.stop(); }

  function buildContext() {
    const Constructor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Constructor) throw Error('Web Audio is unavailable');
    context = new Constructor(); input = context.createGain(); master = context.createGain();
    master.gain.value = enabled ? .68 * volume : 0;
    if (typeof context.createDynamicsCompressor === 'function') {
      compressor = context.createDynamicsCompressor();
      compressor.threshold.value = -17; compressor.knee.value = 18; compressor.ratio.value = 3.5;
      compressor.attack.value = .003; compressor.release.value = .12;
      input.connect(compressor); compressor.connect(master);
    } else input.connect(master);
    master.connect(context.destination);
    if (typeof context.createMediaStreamDestination === 'function') {
      try { capture = context.createMediaStreamDestination(); master.connect(capture); }
      catch (e) { capture = null; error(e); }
    }
  }
  function noise() {
    if (noiseBuffer) return noiseBuffer;
    noiseBuffer = context.createBuffer(1, Math.ceil(context.sampleRate * .85), context.sampleRate);
    const data = noiseBuffer.getChannelData(0); let seed = 0x43a73f1b;
    for (let i = 0; i < data.length; i++) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      data[i] = ((seed >>> 0) / 0xffffffff * 2 - 1) * .75;
    }
    stats.buffersCreated++; return noiseBuffer;
  }

  function claim(event) {
    const id = event.seq ?? event.id, run = String(event.runId ?? runId);
    if (id == null) { stats.missingIds++; return false; }
    if (Number.isFinite(id)) {
      const previous = watermarks.get(run) ?? -Infinity;
      if (id <= previous) { stats.duplicateEvents++; return false; }
      watermarks.set(run, id);
      if (watermarks.size > 8) watermarks.delete(watermarks.keys().next().value);
    } else {
      const key = run + '|' + String(id);
      if (keys.has(key)) { stats.duplicateEvents++; return false; }
      keys.add(key); keyOrder.push(key);
      if (keyOrder.length > MAX_KEYS) keys.delete(keyOrder.shift());
    }
    stats.eventsConsumed++; return true;
  }
  function gate(type, event) {
    const gap = type === 'enemyHurt' || type === 'enemyDead' ? .055
      : type === 'frostShot' || type === 'frostHit' ? .025
      : type === 'frostLock' || type === 'frostShellPlant' || type === 'frostShellBurst' ? .085
      : type === 'spellHit' ? .045 : type === 'freeze' ? .1 : type === 'fireBurst' ? .1
      : type === 'chainChanged' ? .075 : type === 'areaPulse' ? .17 : 0;
    if (!gap) return true;
    // Configuration can change while simulation is paused; its confirmation
    // gate must use the advancing audio clock, never a frozen simulation time.
    const time = type === 'chainChanged' ? context.currentTime : number(event.time, context.currentTime);
    const key = type === 'spellHit' ? type + ':' + carrierOf(event) : type;
    const previous = gates.get(key) ?? -Infinity;
    if (time - previous < gap) {
      stats.rateSuppressed++; if (type === 'areaPulse') stats.areaPulsesSuppressed++; return false;
    }
    if (type === 'areaPulse') {
      const areaKey = 'area:' + (event.areaId ?? event.castId ?? 'global');
      if (time - (gates.get(areaKey) ?? -Infinity) < .43) {
        stats.rateSuppressed++; stats.areaPulsesSuppressed++; return false;
      }
      gates.set(areaKey, time);
    }
    gates.set(key, time);
    if (gates.size > 160) gates.delete(gates.keys().next().value);
    return true;
  }

  function play(type, event) {
    const priority = priorities[type];
    if (active.size >= MAX_VOICES) {
      const weakest = [...active].reduce((a, b) => a.priority <= b.priority ? a : b);
      if (weakest.priority > priority) { stats.overflowSuppressed++; return false; }
      weakest.stop(); stats.voicesEvicted++;
    }
    if (type === 'comboRelease') stopAll(v => v.type === 'comboWindup' &&
      (event.castId == null || v.castId === event.castId));
    if (['spellCast', 'spellShot', 'spellArea'].includes(type)) stopAll(v => v.type === 'spellWindup' &&
      (event.castId == null || v.castId === event.castId));
    if (type === 'won' || type === 'lost') stopAll(v => v.priority < 5);
    const untilRelease = number(event.releaseAt) == null || number(event.time) == null ? .18 : event.releaseAt - event.time;
    const duration = type === 'comboWindup' ? Math.max(.2, Math.min(.75, number(event.duration, .48)))
      : type === 'spellWindup' ? Math.max(.08, Math.min(.4, untilRelease)) : durations[type];
    const carrier = carrierOf(event);
    const peak = levels[type], now = context.currentTime, nodes = [], sources = [];
    let ended = 0, disposed = false, voice;
    function dispose() {
      if (disposed) return;
      disposed = true; for (const node of nodes) disconnect(node); active.delete(voice);
    }
    voice = { type, priority, castId: event.castId, stop() {
      for (const source of sources) { try { source.stop(); } catch {} } dispose();
    } };
    function scheduled(source, at, life) {
      sources.push(source); source.onended = () => { ended++; if (ended === sources.length) dispose(); };
      source.start(at); source.stop(Math.min(now + duration, at + life));
    }
    try {
      const bus = context.createGain(); nodes.push(bus);
      bus.gain.setValueAtTime(.0001, now);
      bus.gain.linearRampToValueAtTime(peak, now + (type === 'comboWindup' || type === 'spellWindup' ? .025 : .004));
      bus.gain.exponentialRampToValueAtTime(.0001, now + duration); bus.connect(input);
      function tone(f, to, level = .6, life = .13, delay = 0, wave = 'sine') {
        const source = context.createOscillator(), gain = context.createGain(); nodes.push(source, gain);
        const at = now + delay, until = Math.min(now + duration, at + life);
        source.type = wave; source.frequency.setValueAtTime(f, at);
        source.frequency.exponentialRampToValueAtTime(Math.max(20, to), until);
        gain.gain.setValueAtTime(level, at); gain.gain.exponentialRampToValueAtTime(.0001, until);
        source.connect(gain); gain.connect(bus); scheduled(source, at, life);
      }
      function hiss(f, to, level = .3, life = .12, delay = 0, filterType = 'bandpass') {
        const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
        nodes.push(source, filter, gain); source.buffer = noise();
        const at = now + delay, until = Math.min(now + duration, at + life);
        filter.type = filterType; filter.Q.value = .65;
        filter.frequency.setValueAtTime(f, at); filter.frequency.exponentialRampToValueAtTime(to, until);
        gain.gain.setValueAtTime(level, at); gain.gain.exponentialRampToValueAtTime(.0001, until);
        source.connect(filter); filter.connect(gain); gain.connect(bus); scheduled(source, at, life);
      }
      if (spellTypes.includes(type)) {
        const hit = type === 'spellHit';
        if (type === 'spellWindup') {
          const f = elementNotes[carrier];
          tone(f * .34, f * .56, .36, duration, 0, carrier === 'fire' ? 'triangle' : 'sine');
          if (carrier === 'wind') hiss(1000, 2300, .22, duration);
        } else if (type === 'spellArea' && event.windForm === 'frost-front') {
          hiss(1050, 3900, .43, .16);
          tone(1670, 2240, .18, .12, .025);
        } else if (type === 'spellArea' && event.windForm === 'gale-lance') {
          hiss(4300, 720, .46, .07);
          tone(1550, 305, .38, .10, 0, 'triangle');
        } else if (type === 'spellArea' && event.windForm === 'storm-cloud') {
          tone(190, 71, .52, .18, 0, 'triangle');
          hiss(1300, 260, .27, .16, .02, 'lowpass');
        } else if (type === 'spellArea' && event.windForm === 'ember-stream') {
          hiss(430, 1700, .55, .16);
          hiss(2200, 660, .33, .05, .1);
        } else if (type === 'areaPulse') {
          // Sustained fields get a low breath or soft tick, never an explosion.
          if (carrier === 'fire') hiss(650, 280, .32, .08, 0, 'lowpass');
          else if (carrier === 'wind') hiss(1700, 1000, .25, .08);
          else tone(elementNotes[carrier] * .5, elementNotes[carrier] * .48, .28, .075);
        } else if (carrier === 'ice') {
          tone(hit ? 1880 : 980, hit ? 1180 : 1480, .46, .11);
          if (hit) hiss(3200, 1250, .17, .075);
          else tone(1960, 1440, .12, .11, .018);
        } else if (carrier === 'fire') {
          tone(hit ? 185 : 370, hit ? 85 : 190, .55, .145, 0, 'triangle');
          hiss(hit ? 1600 : 950, hit ? 420 : 300, hit ? .4 : .28, .13, 0, 'lowpass');
          if (hit) tone(1480, 790, .1, .065, .025);
        } else if (carrier === 'lightning') {
          tone(hit ? 1245 : 680, hit ? 830 : 1046.5, .43, .12, 0, 'triangle');
          tone(hit ? 1870 : 1568, hit ? 1245 : 1318, .13, .085, .015);
          if (hit) hiss(3100, 1400, .14, .055);
        } else if (carrier === 'wind') {
          hiss(hit ? 1700 : 1200, hit ? 700 : 2300, .46, .145);
          tone(hit ? 392 : 493.88, hit ? 523.25 : 739.99, .17, .13);
        } else {
          // Mirror is a soft, paired glass chime rather than the ice's dry tick.
          tone(hit ? 932.33 : 1244.51, hit ? 830.61 : 1256.96, .4, .14);
          tone(hit ? 1396.91 : 1864.66, hit ? 1244.51 : 1846.01, .18, .13, .022);
        }
        if (['spellCast', 'spellShot', 'spellArea'].includes(type) && Array.isArray(event.chain)) {
          const other = [...event.chain].reverse().find(value => elements.includes(value) && value !== carrier);
          if (other) tone(elementNotes[other] * .75, elementNotes[other] * .8, .075, .075, .024);
        }
      } else if (type === 'chainChanged') {
        const chain = Array.isArray(event.chain) ? event.chain.filter(value => elements.includes(value)).slice(-3) : [];
        const values = chain.length ? chain : ['mirror'];
        values.forEach((value, index) => tone(elementNotes[value], elementNotes[value] * 1.012,
          .35 / Math.sqrt(values.length), .105, index * .038));
      } else if (type === 'tideShard' || type === 'gardenTreasure') {
        const root = [659.25, 783.99, 987.77][Math.max(0, Math.min(2, (event.collected || 1) - 1))];
        tone(root, root, .50, .21); tone(root*1.5, root*1.49, .4, .24, .068);
        tone(root*2, root*2.003, .23, .19, .16);
      } else if (type === 'gardenBloom') {
        const pitch=event.bellId==='rosebell'?659.25:523.25;
        tone(pitch,pitch*.998,.58,.57);tone(pitch*2.40,pitch*2.39,.26,.30);
        tone(pitch*1.5,pitch*1.498,.31,.41,.12);
      } else if (type === 'gardenSummoned') {
        [261.63,329.63,392,523.25].forEach((f,i)=>tone(f,f*.998,.41,.47,.065*i,'triangle'));
      } else if (type === 'tideSealHit') {
        tone(588, 265, .46, .11, 0, 'triangle');hiss(2200, 1100, .28, .085);
      } else if (type === 'tideSealBreak') {
        tone(200, 66, .52, .36, 0, 'triangle');hiss(3900, 470, .49, .24);
        [1490,1090,733].forEach((f,i)=>tone(f,f*.69,.26,.23,.05+i*.06));
      } else if (type === 'tideSummoned') {
        tone(130.81, 98, .61, .67, 0, 'triangle');
        [261.63, 392, 523.25].forEach((f,i)=>tone(f, f*.997, .42, .48, .09+i*.095));
      } else if (type === 'fireBurst') {
        hiss(1100, 230, .55, .22, 0, 'lowpass'); tone(164, 69, .62, .21, 0, 'triangle');
        tone(1340, 780, .1, .06, .025);
      } else if (type === 'frostLock') {
        // Falling tones settle hard into the solid barrier.
        hiss(2600, 900, .32, .10);
        tone(1175, 567, .48, .17, .015, 'triangle');
        tone(784, 392, .24, .18, .033);
      } else if (type === 'frostShellPlant') {
        tone(587, 659, .39, .21);
        tone(880, 1175, .28, .17, .05);
      } else if (type === 'frostShellBurst') {
        hiss(4200, 660, .84, .13);
        tone(196, 66, .67, .19, .008, 'triangle');
        tone(1760, 659, .30, .16, .045);
      } else if (type === 'frostShot') {
        tone(980, 1480, .5, .1); tone(1960, 1440, .13, .11, .018);
      } else if (type === 'frostHit') {
        tone(1880, 1180, .45, .09); hiss(3300, 1250, .2, .075);
      } else if (type === 'freeze') {
        tone(740, 880, .42, .18); tone(1110, 1320, .24, .17, .047); tone(1480, 1760, .13, .13, .1);
      } else if (type === 'comboWindup') {
        tone(220, event.route === 'fire' ? 390 : 520, .45, duration, 0, 'triangle');
        hiss(450, 1600, .3, duration); tone(440, 880, .13, duration * .72, duration * .2);
      } else if (type === 'comboRelease') {
        tone(156, 74, .65, .19, 0, 'triangle'); tone(784, 1046, .3, .17, .015); hiss(1800, 600, .25, .16);
      } else if (type === 'chainHit') {
        const index = Math.max(0, Math.min(notes.length - 1, Math.floor(number(event.index, number(event.hop, 0)))));
        const f = notes[index]; tone(f, f * .985, .55, .15, 0, 'triangle');
        tone(f * 1.5, f, .12, .095, .014); hiss(2900, 1700, .1, .045);
      } else if (type === 'steamBurst') {
        hiss(1050, 160, .85, .29, 0, 'lowpass'); tone(118, 48, .7, .26, 0, 'triangle');
        tone(1360, 720, .12, .065, .027); tone(960, 610, .09, .055, .082);
      } else if (type === 'enemyHurt') {
        tone(310, 155, .45, .075, 0, 'triangle');
      } else if (type === 'enemyDead') {
        tone(470, 190, .55, .135, 0, 'triangle'); tone(820, 420, .16, .08, .025);
      } else if (type === 'playerHurt') {
        tone(224, 106, .65, .18, 0, 'triangle'); hiss(520, 260, .18, .11);
      } else if (type === 'lurePlaced') {
        // A winding ratchet snaps shut, followed by a pair of hollow frog notes.
        hiss(2700, 1300, .25, .055);
        tone(392, 784, .53, .12, .02, 'triangle');
        tone(554, 247, .53, .19, .13, 'triangle');
      } else if (type === 'lureExpired') {
        tone(523, 262, .42, .13, 0, 'triangle');
        tone(349, 196, .25, .13, .08);
      } else if (type === 'corridorRayWarn') {
        tone(event.relocked ? 831 : 554, event.relocked ? 1047 : 784, .5, .22);
        tone(831, event.twin ? 1397 : 1175, .37, .19, .09);
      } else if (type === 'corridorRayFire') {
        tone(1568, 349, .51, .21);
        tone(1047, 262, .29, .17, .015, 'triangle');
        if (event.ownerId != null) {
          tone(1976, 1480, .23, .16, .06);
          tone(2637, 2093, .13, .12, .10);
        }
      } else if (type === 'bellWarning') {
        // A short escapement click precedes the sustained bronze strike.
        const pitch = event.beat === 3 ? 1245 : event.beat === 2 ? 988 : 740;
        tone(pitch, pitch * .99, .57, .11, 0, 'triangle');
        tone(pitch * 1.52, pitch * 1.5, .28, .22, .11);
      } else if (type === 'bellStrike') {
        const pitch = event.beat === 3 ? 330 : event.beat === 2 ? 262 : 196;
        tone(pitch, pitch * .985, .65, .68);
        tone(pitch * 2.39, pitch * 2.36, .42, .52);
        tone(pitch * 4.17, pitch * 4.11, .23, .31);
        hiss(2300, 640, .22, .05);
        if (event.sovereign) tone(pitch * .5, pitch * .49, .44, .68, .012, 'triangle');
      } else if (type === 'bellGuard') {
        tone(784, 1046, .36, .18);
        tone(1568, 2093, .16, .15, .035);
      } else if (type === 'flaskCaught') {
        // Soft cork pop with a short resonance from the glass neck.
        tone(1060, 475, .60, .042, 0, 'triangle');
        tone(1472, 1482, .29, .13, .018);
      } else if (type === 'flaskBurst') {
        // One split-glass transient, followed by the lower resonating wave.
        hiss(4780, 1620, .71, .051);
        tone(2265, 2110, .45, .083, .006);
        tone(3020, 2745, .26, .092, .019);
        tone(535, 264, .67, .22, .013, 'triangle');
        if (event.clearedCount > 0) tone(740, 1109, .42, .18, .063);
      } else if (type === 'bellBlock') {
        hiss(2600, 540, .38, .13);
        tone(932, 698, .52, .28, 0, 'triangle');
      } else if (type === 'relicChosen') {
        tone(523, 523, .38, .18);
        tone(784, 784, .4, .24, .07);
        tone(1046, 1046, .45, .3, .14);
      } else if (type === 'eliteWindup') {
        tone(132, 206, .5, .25, 0, 'triangle'); tone(264, 310, .15, .15, .08);
        if (event.move === 'sweep') hiss(410, 1800, .34, .23);
      } else if (type === 'eliteImpact') {
        tone(152, 48, .8, .25, 0, 'triangle'); hiss(950, 200, .55, .23, 0, 'lowpass');
        if (event.move === 'sweep') tone(930, 466, .27, .17, .06);
      } else if (type === 'choice') {
        tone(880, 1046, .5, .17); tone(1320, 1568, .2, .14, .055);
      } else if (type === 'choiceMade') {
        tone(659, 784, .45, .17, 0, 'triangle'); tone(1046, 1175, .24, .15, .055);
      } else if (type === 'won') {
        for (const [i, f] of [523.25, 659.25, 783.99].entries()) {
          tone(f, f * 1.015, .5, .29, i * .14, 'triangle'); tone(f * 2, f * 2, .1, .2, i * .14 + .018);
        }
      } else if (type === 'lost') {
        tone(294, 220, .5, .2, 0, 'triangle'); tone(196, 147, .38, .23, .16, 'triangle');
      }
      active.add(voice); stats.maxActiveVoices = Math.max(stats.maxActiveVoices, active.size);
      stats.counts[type] = (stats.counts[type] || 0) + 1;
      const profile = spellTypes.includes(type) ? carrier + '.' + type : type;
      stats.profileCounts[profile] = (stats.profileCounts[profile] || 0) + 1;
      stats.cues.push({ type, id: event.seq ?? event.id, runId: event.runId ?? runId,
        simTime: number(event.time), audioTime: now, castId: event.castId ?? null,
        enemyId: event.enemyId ?? null, index: number(event.index), route: event.route ?? null,
        carrier, shape: event.shape ?? null, configVersion: event.configVersion ?? null,
        chain: Array.isArray(event.chain) ? event.chain.slice(0, 5) : [], profile, duration, peak });
      if (stats.cues.length > MAX_TRACE) stats.cues.shift();
      return true;
    } catch (e) { voice.stop(); error(e); return false; }
  }

  return {
    async unlock() {
      stats.unlockAttempts++;
      if (unlockPromise) return unlockPromise;
      const pending = (async () => {
        try {
          if (!context || context.state === 'closed') {
            stopAll(); context = input = master = capture = compressor = null; noiseBuffer = null; buildContext();
          }
          if (context.state !== 'running' && context.state !== 'closed' && context.resume) await context.resume();
          return context.state === 'running';
        } catch (e) { error(e); return false; }
      })();
      unlockPromise = pending;
      try { return await pending; }
      finally { if (unlockPromise === pending) unlockPromise = null; }
    },
    setEnabled(value) {
      enabled = Boolean(value);
      if (!enabled) stopAll();
      if (master && context) {
        master.gain.cancelScheduledValues?.(context.currentTime);
        master.gain.setValueAtTime(enabled ? .68 * volume : 0, context.currentTime);
      }
      return enabled;
    },
    setVolume(value) {
      volume = Math.max(0, Math.min(1, number(value, volume)));
      if (volume === 0) stopAll();
      if (master && context) {
        master.gain.cancelScheduledValues?.(context.currentTime);
        master.gain.setValueAtTime(enabled ? .68 * volume : 0, context.currentTime);
      }
      return volume;
    },
    consume(events = []) {
      if (!Array.isArray(events)) return 0;
      const fresh = [];
      for (const event of events) if (event && typeof event === 'object' && claim(event)) fresh.push(event);
      const direct = fresh.filter(e => ['frostHit', 'spellHit', 'chainHit', 'steamBurst', 'fireBurst', 'frostShellBurst'].includes(e.type));
      const emissions = fresh.filter(e => ['spellShot', 'spellArea'].includes(e.type));
      let played = 0;
      for (const event of fresh) {
        const type = eventAliases[event.type] || event.type;
        if (!(type in priorities)) {
          if (!['frostBlock', 'steamBulge', 'enemySpawn', 'eliteSpawn', 'autoWindup', 'comboFizzle', 'mirrorWindup', 'mirrorRelease', 'mirrorSkipped'].includes(type)) stats.unknownEvents++;
          continue;
        }
        if (type === 'spellCast' && event.castId != null && emissions.some(e => e.castId === event.castId &&
          Math.abs(number(e.time, 0) - number(event.time, 0)) < .05)) {
          stats.groupedLaunches++; continue;
        }
        if (['spellCast', 'spellShot', 'spellArea'].includes(type) && event.castId != null) {
          const launchKey = String(event.runId ?? runId) + '|' + event.castId;
          if (launches.has(launchKey)) { stats.groupedLaunches++; continue; }
          launches.add(launchKey); launchOrder.push(launchKey);
          if (launchOrder.length > 256) launches.delete(launchOrder.shift());
        }
        if (type === 'enemyHurt' && direct.some(hit => Math.abs(number(hit.time, 0) - number(event.time, 0)) < .035 &&
          (hit.enemyId === event.enemyId || hit.hitIds?.includes(event.enemyId)))) { stats.groupedHurt++; continue; }
        if (!enabled || volume === 0 || !context || context.state !== 'running') { stats.mutedEvents++; continue; }
        if (gate(type, event) && play(type, event)) played++;
      }
      return played;
    },
    reset(nextRunId = null) {
      // Reconfiguring a running program may call reset with the same run ID.
      // Stop its old notes, but retain ID watermarks so its recent event ring
      // cannot be replayed. A new ID (or no argument) starts a fresh run.
      const preserveIds = nextRunId != null && String(nextRunId) === String(runId);
      stopAll(); runId = nextRunId ?? 'local-' + (++runSerial);
      if (!preserveIds) {
        watermarks.clear(); keys.clear(); keyOrder.length = 0; gates.clear();
        launches.clear(); launchOrder.length = 0;
      }
      for (const key of ['eventsConsumed', 'duplicateEvents', 'mutedEvents', 'unknownEvents', 'missingIds',
        'groupedHurt', 'groupedLaunches', 'areaPulsesSuppressed', 'rateSuppressed', 'overflowSuppressed', 'voicesEvicted', 'maxActiveVoices']) stats[key] = 0;
      stats.counts = {}; stats.profileCounts = {}; stats.cues.length = stats.errors.length = 0;
    },
    snapshot: () => ({ ...stats, enabled, volume, runId, state: context?.state ?? 'locked',
      contextCreated: Boolean(context), recordingAvailable: Boolean(capture?.stream),
      activeVoices: active.size, voiceLimit: MAX_VOICES, noiseCached: Boolean(noiseBuffer),
      compressor: Boolean(compressor), rememberedRuns: watermarks.size,
      supportedCarriers: [...elements], profileCounts: { ...stats.profileCounts },
      counts: { ...stats.counts }, cues: stats.cues.map(cue => ({ ...cue, chain: [...cue.chain] })), errors: [...stats.errors] }),
    get audioStream() { return capture?.stream ?? null; },
    get audioContext() { return context; }
  };
}
