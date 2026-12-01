// F.3.2 original rock/water foley, observed from simulation-owned transitions.
// This module never changes the enemy, damage, phase durations or game clock.
const FRESH_PHASE = .16, MAX_KEYS = 128, MAX_TRACE = 64, MAX_VOICES = 3;
const finite = value => Number.isFinite(value) ? value : null;

export function createOgreAudio({ getContext = () => null,
  getOutput = context => context.destination, isEnabled = () => true } = {}) {
  const noiseCache = new WeakMap(), active = new Set(), seen = new Set(), order = [];
  let last = null, lastContext = null;
  const stats = { version: 'F.3.2', observations: 0, counts: { windup: 0, slam: 0, surge: 0, break: 0 },
    transitions: 0, repeatedObservations: 0, unavailable: 0, lateTransitions: 0,
    unwitnessedTransitions: 0, voiceEvictions: 0, buffersCreated: 0,
    maxActiveVoices: 0, maxDuration: 0, maxScheduledPeak: 0, trace: [], errors: [] };
  function remember(entry) { stats.trace.push(entry); if (stats.trace.length > MAX_TRACE) stats.trace.shift(); }
  function fail(error) { stats.errors.push(String(error.message || error)); if (stats.errors.length > 8) stats.errors.shift(); }
  function noise(context) {
    let buffer = noiseCache.get(context); if (buffer) return buffer;
    buffer = context.createBuffer(1, Math.ceil(context.sampleRate * .55), context.sampleRate);
    const data = buffer.getChannelData(0); let seed = 0x72a93c51;
    for (let i = 0; i < data.length; i++) { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; data[i] = ((seed >>> 0) / 0xffffffff * 2 - 1) * .72; }
    noiseCache.set(context, buffer); stats.buffersCreated++; return buffer;
  }
  function cancelMotion(enemyId = null) {
    for (const voice of [...active]) if ((enemyId == null || voice.enemyId === enemyId) && voice.type === 'windup') voice.stop();
  }
  function play(type, boss, entry) {
    let context, output;
    try {
      context = getContext();
      if (!isEnabled() || !context || context.state !== 'running') {
        stats.unavailable++; remember({ ...entry, played: false, reason: 'audio-unavailable', audioTime: null }); return false;
      }
      output = getOutput(context);
      if (!output || (output.context && output.context !== context)) {
        stats.unavailable++; remember({ ...entry, played: false, reason: 'output-unavailable', audioTime: null }); return false;
      }
    } catch (error) { fail(error); remember({ ...entry, played: false, reason: 'audio-error', audioTime: null }); return false; }
    lastContext = context;
    const rock = entry.attackKind === 'stone-slam';
    const duration = type === 'windup' ? rock ? .31 : .24 : type === 'slam' ? .34 : type === 'surge' ? .39 : .3;
    const peak = type === 'windup' ? .018 : type === 'slam' ? .041 : type === 'surge' ? .027 : .026;
    const now = context.currentTime, nodes = [], sources = []; let disposed = false, voice;
    function dispose() { if (disposed) return; disposed = true; for (const node of nodes) { try { node.disconnect(); } catch {} } active.delete(voice); }
    voice = { enemyId: entry.enemyId, type, stop() { for (const source of sources) { try { source.stop(); } catch {} } dispose(); } };
    try {
      while (active.size >= MAX_VOICES) { active.values().next().value.stop(); stats.voiceEvictions++; }
      const bus = context.createGain(); nodes.push(bus);
      bus.gain.setValueAtTime(.0001, now); bus.gain.linearRampToValueAtTime(peak, now + (type === 'surge' ? .025 : .004));
      bus.gain.exponentialRampToValueAtTime(.0001, now + duration); bus.connect(output);
      const grit = context.createBufferSource(), filter = context.createBiquadFilter();
      nodes.push(grit, filter); sources.push(grit); grit.buffer = noise(context);
      filter.type = type === 'slam' ? 'lowpass' : 'bandpass'; filter.Q.value = type === 'windup' && rock ? 1.4 : .65;
      const start = type === 'windup' ? rock ? 460 : 1150 : type === 'slam' ? 820 : type === 'surge' ? 2100 : 2900;
      const end = type === 'windup' ? rock ? 220 : 1650 : type === 'slam' ? 130 : type === 'surge' ? 520 : 980;
      filter.frequency.setValueAtTime(start, now); filter.frequency.exponentialRampToValueAtTime(end, now + duration);
      grit.connect(filter); filter.connect(bus); grit.onended = dispose; grit.start(now); grit.stop(now + duration);
      function tone(frequency, endFrequency, level, life, delay = 0, wave = 'sine') {
        const oscillator = context.createOscillator(), gain = context.createGain(); nodes.push(oscillator, gain); sources.push(oscillator);
        const at = now + delay, until = Math.min(now + duration, at + life);
        oscillator.type = wave; oscillator.frequency.setValueAtTime(frequency, at); oscillator.frequency.exponentialRampToValueAtTime(endFrequency, until);
        gain.gain.setValueAtTime(level, at); gain.gain.exponentialRampToValueAtTime(.0001, until);
        oscillator.connect(gain); gain.connect(bus); oscillator.start(at); oscillator.stop(until);
      }
      if (type === 'windup') {
        tone(rock ? 94 : 170, rock ? 66 : 220, rock ? .48 : .13, duration * .88, 0, 'triangle');
      } else if (type === 'slam') {
        tone(96, 34, .76, .31, 0, 'triangle'); tone(188, 64, .18, .12); tone(320, 124, .08, .08, .045, 'triangle');
      } else if (type === 'surge') {
        tone(130, 64, .16, .33, 0, 'triangle'); tone(530, 210, .055, .2, .025);
      } else {
        tone(680, 490, .18, .19, 0, 'triangle'); tone(1050, 850, .085, .24, .035); tone(165, 79, .2, .12);
      }
      active.add(voice); stats.counts[type]++; stats.maxActiveVoices = Math.max(stats.maxActiveVoices, active.size);
      stats.maxDuration = Math.max(stats.maxDuration, duration); stats.maxScheduledPeak = Math.max(stats.maxScheduledPeak, peak);
      remember({ ...entry, played: true, reason: null, audioTime: now, duration, peak }); return true;
    } catch (error) { voice.stop(); fail(error); remember({ ...entry, played: false, reason: 'schedule-error', audioTime: null }); return false; }
  }
  function consume(key, type, boss, entry, witnessed) {
    if (seen.has(key)) { stats.repeatedObservations++; return false; }
    // Consume even while muted or suspended. Resume never replays an old cue.
    seen.add(key); order.push(key); stats.transitions++; if (order.length > MAX_KEYS) seen.delete(order.shift());
    if (!witnessed) { stats.unwitnessedTransitions++; remember({ ...entry, type, played: false, reason: 'unwitnessed-transition', audioTime: null }); return false; }
    if (entry.phaseTime > FRESH_PHASE) { stats.lateTransitions++; remember({ ...entry, type, played: false, reason: 'late-phase', audioTime: null }); return false; }
    if (type !== 'windup') cancelMotion(entry.enemyId);
    return play(type, boss, { ...entry, type });
  }
  return {
    observe(boss, simTime) {
      stats.observations++;
      const previous = last, enemyId = boss?.id ?? boss?.enemyId;
      if (!boss || boss.dead || boss.hp <= 0 || boss.variant !== 'ravine-ogre' || (boss.type && boss.type !== 'stag')) {
        cancelMotion(previous?.enemyId ?? null); last = null; return false;
      }
      if (previous && previous.enemyId !== enemyId) cancelMotion(previous.enemyId);
      const serial = finite(boss.attackSerial), phaseTime = finite(boss.attackT), time = finite(simTime), mode = boss.mode, kind = boss.attackKind;
      const interrupted = boss.lastBreakReason === 'frost-interrupt', breakSerial = finite(boss.armorBreakSerial) ?? 0;
      last = { enemyId, attackSerial: serial, attackKind: kind, mode, simTime: time, phaseTime, interrupted, breakSerial };
      if (enemyId == null || serial == null || serial <= 0 || time == null || phaseTime == null || phaseTime < 0 ||
          !['stone-slam','river-surge'].includes(kind) || !['windup','slam','surge','recover'].includes(mode)) return false;
      const sameAttack = previous?.enemyId === enemyId && previous.attackSerial === serial && previous.attackKind === kind;
      const entry = { enemyId, attackSerial: serial, attackKind: kind, mode, simTime: time, phaseTime, phaseEnteredAt: time - phaseTime };
      let type, witnessed;
      if (mode === 'windup') { type = 'windup'; witnessed = true; }
      else if (interrupted && mode === 'recover' && breakSerial > 0) { type = 'break'; witnessed = sameAttack && previous.mode === 'windup' && breakSerial > (previous.breakSerial || 0); }
      else if (kind === 'stone-slam' && mode === 'slam') { type = 'slam'; witnessed = sameAttack && previous.mode === 'windup'; }
      else if (kind === 'river-surge' && mode === 'surge') { type = 'surge'; witnessed = sameAttack && previous.mode === 'windup'; }
      else return false;
      return consume([enemyId,serial,kind,type].join('|'),type,boss,entry,witnessed);
    },
    reset() {
      for (const voice of [...active]) voice.stop(); seen.clear(); order.length = 0; last = null;
      for (const key of Object.keys(stats.counts)) stats.counts[key] = 0;
      for (const key of ['observations','transitions','repeatedObservations','unavailable','lateTransitions','unwitnessedTransitions','voiceEvictions','buffersCreated','maxActiveVoices','maxDuration','maxScheduledPeak']) stats[key] = 0;
      stats.trace.length = stats.errors.length = 0;
    },
    snapshot: () => ({ ...stats, counts: { ...stats.counts }, trace: stats.trace.map(entry => ({ ...entry })), errors: [...stats.errors],
      lastObservation: last ? { ...last } : null, activeVoices: active.size, cachedNoiseBuffers: lastContext && noiseCache.has(lastContext) ? 1 : 0,
      maxVoiceLimit: MAX_VOICES, freshPhaseLimit: FRESH_PHASE, usesGameClockMutation: false })
  };
}
