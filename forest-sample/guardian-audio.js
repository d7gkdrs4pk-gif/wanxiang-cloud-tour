// F.2.6: original guardian foley, observed from simulation-owned transitions.
// No damage, phase duration, game clock or existing melee/ice sound is changed.
const FRESH_PHASE = .16, MAX_KEYS = 128, MAX_TRACE = 64, MAX_VOICES = 3;
const finite = value => Number.isFinite(value) ? value : null;

export function createGuardianAudio({ getContext = () => null,
  getOutput = context => context.destination, isEnabled = () => true } = {}) {
  const noiseCache = new WeakMap(), active = new Set(), seen = new Set(), order = [];
  let last = null, lastContext = null;
  const stats = { version: 'F.2.6', observations: 0,
    counts: { windup: 0, charge: 0, stomp: 0, skid: 0 }, transitions: 0,
    repeatedObservations: 0, unavailable: 0, lateTransitions: 0,
    unwitnessedTransitions: 0, voiceEvictions: 0, buffersCreated: 0,
    maxActiveVoices: 0, maxDuration: 0, maxScheduledPeak: 0, trace: [], errors: [] };

  function remember(entry) {
    stats.trace.push(entry);
    if (stats.trace.length > MAX_TRACE) stats.trace.shift();
  }
  function fail(error) {
    stats.errors.push(String(error.message || error));
    if (stats.errors.length > 8) stats.errors.shift();
  }
  function noise(context) {
    let buffer = noiseCache.get(context);
    if (buffer) return buffer;
    buffer = context.createBuffer(1, Math.ceil(context.sampleRate * .6), context.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 0x47326a51;
    for (let i = 0; i < data.length; i++) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      data[i] = ((seed >>> 0) / 0xffffffff * 2 - 1) * .82;
    }
    noiseCache.set(context, buffer); stats.buffersCreated++;
    return buffer;
  }
  function cancelMotion(enemyId = null) {
    for (const voice of [...active]) {
      if ((enemyId == null || voice.enemyId === enemyId) &&
          (voice.type === 'windup' || voice.type === 'charge')) voice.stop();
    }
  }
  function play(type, boss, entry) {
    let context, output;
    try {
      context = getContext();
      if (!isEnabled() || !context || context.state !== 'running') {
        stats.unavailable++; remember({ ...entry, played: false, reason: 'audio-unavailable', audioTime: null });
        return false;
      }
      output = getOutput(context);
      if (!output || (output.context && output.context !== context)) {
        stats.unavailable++; remember({ ...entry, played: false, reason: 'output-unavailable', audioTime: null });
        return false;
      }
    } catch (error) {
      fail(error); remember({ ...entry, played: false, reason: 'audio-error', audioTime: null }); return false;
    }
    lastContext = context;
    // A charge wind ends before its simulation-owned .55s active path ends.
    const remaining = Math.max(.04, (finite(boss.phaseDuration) ?? .55) - entry.phaseTime);
    const duration = type === 'windup' ? .27 : type === 'charge' ? Math.min(.53, remaining)
      : type === 'stomp' ? .27 : .18;
    const peak = type === 'windup' ? .023 : type === 'charge' ? .032 : type === 'stomp' ? .05 : .025;
    const now = context.currentTime, nodes = [], sources = [];
    let disposed = false, voice;
    function dispose() {
      if (disposed) return;
      disposed = true;
      for (const node of nodes) { try { node.disconnect(); } catch {} }
      active.delete(voice);
    }
    voice = { enemyId: entry.enemyId, type, stop() {
      for (const source of sources) { try { source.stop(); } catch {} }
      dispose();
    } };
    try {
      while (active.size >= MAX_VOICES) {
        active.values().next().value.stop(); stats.voiceEvictions++;
      }
      const bus = context.createGain(); nodes.push(bus);
      bus.gain.setValueAtTime(.0001, now);
      bus.gain.linearRampToValueAtTime(peak, now + (type === 'charge' ? .025 : .004));
      bus.gain.exponentialRampToValueAtTime(.0001, now + duration);
      bus.connect(output);
      const rush = context.createBufferSource(), filter = context.createBiquadFilter();
      nodes.push(rush, filter); sources.push(rush); rush.buffer = noise(context);
      filter.type = 'bandpass'; filter.Q.value = type === 'windup' ? 1.7 : .7;
      const start = type === 'windup' ? 430 : type === 'charge' ? 2400 : type === 'stomp' ? 650 : 1750;
      const end = type === 'windup' ? 220 : type === 'charge' ? 750 : type === 'stomp' ? 150 : 520;
      filter.frequency.setValueAtTime(start, now);
      filter.frequency.exponentialRampToValueAtTime(end, now + duration);
      rush.connect(filter); filter.connect(bus);
      rush.onended = dispose; rush.start(now); rush.stop(now + duration);

      function tone(frequency, endFrequency, level, life, delay = 0, wave = 'sine') {
        const oscillator = context.createOscillator(), gain = context.createGain();
        nodes.push(oscillator, gain); sources.push(oscillator);
        const at = now + delay, until = Math.min(now + duration, at + life);
        oscillator.type = wave; oscillator.frequency.setValueAtTime(frequency, at);
        oscillator.frequency.exponentialRampToValueAtTime(endFrequency, until);
        gain.gain.setValueAtTime(level, at); gain.gain.exponentialRampToValueAtTime(.0001, until);
        oscillator.connect(gain); gain.connect(bus); oscillator.start(at); oscillator.stop(until);
      }
      if (type === 'windup') {
        const charge = entry.attackKind === 'charge';
        tone(charge ? 118 : 92, charge ? 86 : 68, .5, .18, 0, 'triangle');
        tone(charge ? 192 : 146, charge ? 134 : 105, .19, .11, .09, 'triangle');
      } else if (type === 'charge') {
        tone(105, 61, .28, duration, 0, 'triangle');
      } else if (type === 'stomp') {
        tone(112, 38, .8, .25, 0, 'triangle');
        tone(238, 74, .22, .105);
      } else {
        tone(142, 69, .22, .13, 0, 'triangle');
      }
      active.add(voice); stats.maxActiveVoices = Math.max(stats.maxActiveVoices, active.size);
      stats.counts[type]++; stats.maxDuration = Math.max(stats.maxDuration, duration);
      stats.maxScheduledPeak = Math.max(stats.maxScheduledPeak, peak);
      remember({ ...entry, played: true, reason: null, audioTime: now, duration, peak });
      return true;
    } catch (error) {
      voice.stop(); fail(error);
      remember({ ...entry, played: false, reason: 'schedule-error', audioTime: null });
      return false;
    }
  }

  return {
    observe(boss, simTime) {
      stats.observations++;
      const previous = last, enemyId = boss?.id ?? boss?.enemyId;
      if (!boss || boss.dead || boss.hp <= 0 || (boss.type && boss.type !== 'stag')) {
        cancelMotion(previous?.enemyId ?? null); last = null; return false;
      }
      if (previous && previous.enemyId !== enemyId) cancelMotion(previous.enemyId);
      const serial = finite(boss.attackSerial), phaseTime = finite(boss.attackT), time = finite(simTime);
      const mode = boss.mode, kind = boss.attackKind;
      last = { enemyId, attackSerial: serial, attackKind: kind, mode, simTime: time, phaseTime };
      if (enemyId == null || serial == null || serial <= 0 || time == null || phaseTime == null || phaseTime < 0 ||
          (kind !== 'charge' && kind !== 'stomp') || !['windup', 'charge', 'recover'].includes(mode)) return false;
      const key = [enemyId, serial, kind, mode].join('|');
      if (seen.has(key)) { stats.repeatedObservations++; return false; }
      // Record the transition before checking the audio lock. Enabling sound or
      // resuming the same simulation phase can never replay an old signal.
      seen.add(key); order.push(key); stats.transitions++;
      if (order.length > MAX_KEYS) seen.delete(order.shift());
      const type = mode === 'windup' ? 'windup' : mode === 'charge' ? 'charge' : kind === 'stomp' ? 'stomp' : 'skid';
      const entry = { type, enemyId, attackSerial: serial, attackKind: kind, mode,
        simTime: time, phaseTime, phaseEnteredAt: time - phaseTime };
      const sameAttack = previous?.enemyId === enemyId && previous.attackSerial === serial && previous.attackKind === kind;
      const witnessed = mode === 'windup' || (mode === 'charge' && kind === 'charge' && sameAttack && previous.mode === 'windup') ||
        (mode === 'recover' && sameAttack && previous.mode === (kind === 'charge' ? 'charge' : 'windup'));
      if (!witnessed) {
        stats.unwitnessedTransitions++;
        remember({ ...entry, played: false, reason: 'unwitnessed-transition', audioTime: null }); return false;
      }
      if (phaseTime > FRESH_PHASE) {
        stats.lateTransitions++;
        remember({ ...entry, played: false, reason: 'late-phase', audioTime: null }); return false;
      }
      return play(type, boss, entry);
    },
    reset() {
      for (const voice of [...active]) voice.stop();
      seen.clear(); order.length = 0; last = null;
      for (const key of Object.keys(stats.counts)) stats.counts[key] = 0;
      for (const key of ['observations', 'transitions', 'repeatedObservations', 'unavailable', 'lateTransitions',
        'unwitnessedTransitions', 'voiceEvictions', 'buffersCreated', 'maxActiveVoices', 'maxDuration', 'maxScheduledPeak']) stats[key] = 0;
      stats.trace.length = stats.errors.length = 0;
    },
    snapshot: () => ({ ...stats, counts: { ...stats.counts }, trace: stats.trace.map(entry => ({ ...entry })),
      errors: [...stats.errors], lastObservation: last ? { ...last } : null, activeVoices: active.size,
      cachedNoiseBuffers: lastContext && noiseCache.has(lastContext) ? 1 : 0,
      maxVoiceLimit: MAX_VOICES, freshPhaseLimit: FRESH_PHASE, usesGameClockMutation: false })
  };
}
