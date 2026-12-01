// W03 original procedural spell foley. No downloaded audio; no AudioContext is
// constructed until unlock() is called from a real user gesture.
const MAX_VOICES = 8, MAX_TRACE = 120, MAX_KEYS = 1024;
const number = (x, fallback = null) => Number.isFinite(x) ? x : fallback;
const aliases = { dead: 'enemyDead', winner: 'won', win: 'won', eliteImpact: 'eliteImpact' };
const notes = [523.25, 659.25, 783.99, 1046.5, 1174.66, 1318.51, 1567.98];
const priorities = { frostShot: 1, frostHit: 2, freeze: 3, comboWindup: 3, comboRelease: 4,
  chainHit: 2, steamBurst: 4, enemyHurt: 0, enemyDead: 1, playerHurt: 4,
  eliteWindup: 3, eliteImpact: 4, choice: 5, choiceMade: 5, won: 6, lost: 6 };
const durations = { frostShot: .145, frostHit: .115, freeze: .29, comboWindup: .48,
  comboRelease: .25, chainHit: .18, steamBurst: .31, enemyHurt: .09, enemyDead: .16,
  playerHurt: .21, eliteWindup: .29, eliteImpact: .28, choice: .24, choiceMade: .25,
  won: .68, lost: .5 };
const levels = { frostShot: .023, frostHit: .026, freeze: .03, comboWindup: .028,
  comboRelease: .039, chainHit: .025, steamBurst: .045, enemyHurt: .012, enemyDead: .021,
  playerHurt: .026, eliteWindup: .026, eliteImpact: .044, choice: .024, choiceMade: .024,
  won: .033, lost: .026 };

export function createBattleAudio() {
  let context = null, input = null, master = null, capture = null, compressor = null;
  let enabled = true, unlockPromise = null, runId = 'local-0', runSerial = 0;
  let noiseBuffer = null;
  const active = new Set(), watermarks = new Map(), keys = new Set(), keyOrder = [], gates = new Map();
  const stats = { version: 'W03', eventsConsumed: 0, duplicateEvents: 0, mutedEvents: 0,
    unknownEvents: 0, missingIds: 0, groupedHurt: 0, rateSuppressed: 0,
    overflowSuppressed: 0, voicesEvicted: 0, maxActiveVoices: 0, unlockAttempts: 0,
    buffersCreated: 0, counts: {}, cues: [], errors: [] };
  function error(e) { stats.errors.push(String(e?.message || e)); if (stats.errors.length > 8) stats.errors.shift(); }
  function disconnect(node) { try { node?.disconnect(); } catch {} }
  function stopAll(predicate = () => true) { for (const voice of [...active]) if (predicate(voice)) voice.stop(); }

  function buildContext() {
    const Constructor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Constructor) throw Error('Web Audio is unavailable');
    context = new Constructor(); input = context.createGain(); master = context.createGain();
    master.gain.value = enabled ? .68 : 0;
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
      : type === 'frostShot' ? .025 : type === 'frostHit' ? .025 : 0;
    if (!gap) return true;
    const time = number(event.time, context.currentTime), previous = gates.get(type) ?? -Infinity;
    if (time - previous < gap) { stats.rateSuppressed++; return false; }
    gates.set(type, time); return true;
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
    if (type === 'won' || type === 'lost') stopAll(v => v.priority < 5);
    const duration = type === 'comboWindup' ? Math.max(.2, Math.min(.75, number(event.duration, .48))) : durations[type];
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
      bus.gain.linearRampToValueAtTime(peak, now + (type === 'comboWindup' ? .045 : .004));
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
      if (type === 'frostShot') {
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
      } else if (type === 'eliteWindup') {
        tone(132, 206, .5, .25, 0, 'triangle'); tone(264, 310, .15, .15, .08);
      } else if (type === 'eliteImpact') {
        tone(152, 48, .8, .25, 0, 'triangle'); hiss(950, 200, .55, .23, 0, 'lowpass');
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
      stats.cues.push({ type, id: event.seq ?? event.id, runId: event.runId ?? runId,
        simTime: number(event.time), audioTime: now, castId: event.castId ?? null,
        enemyId: event.enemyId ?? null, index: number(event.index), route: event.route ?? null, duration, peak });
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
        master.gain.setValueAtTime(enabled ? .68 : 0, context.currentTime);
      }
      return enabled;
    },
    consume(events = []) {
      if (!Array.isArray(events)) return 0;
      const fresh = [];
      for (const event of events) if (event && typeof event === 'object' && claim(event)) fresh.push(event);
      const direct = fresh.filter(e => ['frostHit', 'chainHit', 'steamBurst'].includes(e.type));
      let played = 0;
      for (const event of fresh) {
        const type = aliases[event.type] || event.type;
        if (!(type in priorities)) { if (type !== 'steamBulge') stats.unknownEvents++; continue; }
        if (type === 'enemyHurt' && direct.some(hit => Math.abs(number(hit.time, 0) - number(event.time, 0)) < .035 &&
          (hit.enemyId === event.enemyId || hit.hitIds?.includes(event.enemyId)))) { stats.groupedHurt++; continue; }
        if (!enabled || !context || context.state !== 'running') { stats.mutedEvents++; continue; }
        if (gate(type, event) && play(type, event)) played++;
      }
      return played;
    },
    reset(nextRunId = null) {
      stopAll(); runId = nextRunId ?? 'local-' + (++runSerial);
      watermarks.clear(); keys.clear(); keyOrder.length = 0; gates.clear();
      for (const key of ['eventsConsumed', 'duplicateEvents', 'mutedEvents', 'unknownEvents', 'missingIds',
        'groupedHurt', 'rateSuppressed', 'overflowSuppressed', 'voicesEvicted', 'maxActiveVoices']) stats[key] = 0;
      stats.counts = {}; stats.cues.length = stats.errors.length = 0;
    },
    snapshot: () => ({ ...stats, enabled, runId, state: context?.state ?? 'locked',
      contextCreated: Boolean(context), recordingAvailable: Boolean(capture?.stream),
      activeVoices: active.size, voiceLimit: MAX_VOICES, noiseCached: Boolean(noiseBuffer),
      compressor: Boolean(compressor), rememberedRuns: watermarks.size,
      counts: { ...stats.counts }, cues: stats.cues.map(cue => ({ ...cue })), errors: [...stats.errors] }),
    get audioStream() { return capture?.stream ?? null; },
    get audioContext() { return context; }
  };
}
