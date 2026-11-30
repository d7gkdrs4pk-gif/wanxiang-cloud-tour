// Short, original melee cues. All scheduling uses AudioContext time; combat and
// animation clocks are never changed. Ice/pulse audio remains owned by main.
const MAX_IDS = 256, MAX_CUES = 80;
const finite = value => Number.isFinite(value) ? value : null;

export function createCombatAudio({ getContext = () => null,
  getOutput = context => context.destination, isEnabled = () => true } = {}) {
  const noiseCache = new WeakMap(), active = new Set();
  const seen = { swing: new Set(), impact: new Set() };
  const order = { swing: [], impact: [] };
  let lastContext = null;
  const stats = { counts: { swing: 0, hit: 0, kill: 0 }, consumed: { swing: 0, impact: 0 },
    deduped: 0, ignoredSource: 0, unavailable: 0, buffersCreated: 0,
    maxDuration: 0, maxScheduledPeak: 0, cues: [], errors: [] };

  function claim(channel, event) {
    // attackId groups every enemy in one cone. Effect ID is a safe fallback for
    // callers without that contract; no time-based throttle can swallow a hit.
    const id = event.attackId ?? event.id;
    const key = id == null ? event : String(id);
    if (seen[channel].has(key)) { stats.deduped++; return false; }
    seen[channel].add(key); order[channel].push(key); stats.consumed[channel]++;
    if (order[channel].length > MAX_IDS) seen[channel].delete(order[channel].shift());
    return true;
  }

  function noise(context) {
    let buffer = noiseCache.get(context);
    if (buffer) return buffer;
    buffer = context.createBuffer(1, Math.ceil(context.sampleRate * .2), context.sampleRate);
    const data = buffer.getChannelData(0);
    // A private, fixed noise seed never consumes the game's deterministic RNG.
    let seed = 0x7052a34f;
    for (let i = 0; i < data.length; i++) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      data[i] = ((seed >>> 0) / 0xffffffff * 2 - 1) * .86;
    }
    noiseCache.set(context, buffer); stats.buffersCreated++;
    return buffer;
  }

  function play(type, event, channel) {
    if (!event || typeof event !== 'object') return false;
    if (event.source === 'pulse' || (channel === 'impact' && event.source !== 'melee')) {
      stats.ignoredSource++; return false;
    }
    // Consume even when muted/suspended: unlocking audio later must not replay a
    // previous strike. Restart calls reset() to start a fresh attack-ID space.
    if (!claim(channel, event)) return false;
    let context, output;
    try {
      context = getContext();
      if (!isEnabled() || !context || context.state !== 'running') {
        stats.unavailable++; return false;
      }
      output = getOutput(context);
      if (!output || (output.context && output.context !== context)) {
        stats.unavailable++; return false;
      }
    } catch (error) {
      stats.errors.push(String(error.message || error));
      if (stats.errors.length > 12) stats.errors.shift();
      return false;
    }
    lastContext = context;
    const swing = type === 'swing', kill = type === 'kill';
    const duration = swing ? .115 : kill ? .185 : .115;
    const peak = swing ? .021 : kill ? .036 : .031;
    const now = context.currentTime, nodes = [], sources = [];
    let disposed = false, voice;
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      for (const node of nodes) { try { node.disconnect(); } catch {} }
      active.delete(voice);
    };
    voice = { stop() {
      for (const source of sources) { try { source.stop(); } catch {} }
      dispose();
    } };
    try {
      const bus = context.createGain(); nodes.push(bus);
      bus.gain.setValueAtTime(.0001, now);
      bus.gain.linearRampToValueAtTime(peak, now + (swing ? .007 : .0025));
      bus.gain.exponentialRampToValueAtTime(.0001, now + duration);
      bus.connect(output);

      const rush = context.createBufferSource(), filter = context.createBiquadFilter();
      nodes.push(rush, filter); sources.push(rush);
      rush.buffer = noise(context);
      filter.type = 'bandpass'; filter.Q.value = swing ? .65 : kill ? .85 : 1.05;
      filter.frequency.setValueAtTime(swing ? 3500 : kill ? 2700 : 1950, now);
      filter.frequency.exponentialRampToValueAtTime(swing ? 1100 : kill ? 440 : 540, now + duration);
      rush.connect(filter); filter.connect(bus);
      rush.onended = dispose;
      rush.start(now); rush.stop(now + duration);

      function tone(frequency, endFrequency, level, life, delay = 0, wave = 'sine') {
        const oscillator = context.createOscillator(), gain = context.createGain();
        nodes.push(oscillator, gain); sources.push(oscillator);
        const at = now + delay, end = Math.min(now + duration, at + life);
        oscillator.type = wave;
        oscillator.frequency.setValueAtTime(frequency, at);
        oscillator.frequency.exponentialRampToValueAtTime(endFrequency, end);
        gain.gain.setValueAtTime(level, at);
        gain.gain.exponentialRampToValueAtTime(.0001, end);
        oscillator.connect(gain); gain.connect(bus);
        oscillator.start(at); oscillator.stop(end);
      }
      if (swing) {
        // A light edge, not the low thump reserved for a real impact.
        tone(1120, 470, .075, .085, .008);
      } else {
        tone(kill ? 188 : 158, kill ? 66 : 78, .4, kill ? .15 : .105, 0, 'triangle');
        tone(kill ? 2250 : 1920, kill ? 1050 : 1220, .14, .042);
        if (kill) {
          // Tiny settling chips at staggered times keep a kill distinct from a
          // surviving enemy's dry contact, without a large musical flourish.
          tone(1480, 980, .085, .062, .046);
          tone(1110, 760, .055, .05, .096);
        }
      }
      active.add(voice);
      stats.counts[type]++; stats.maxDuration = Math.max(stats.maxDuration, duration);
      stats.maxScheduledPeak = Math.max(stats.maxScheduledPeak, peak);
      stats.cues.push({ type, attackId: event.attackId ?? null, enemyId: event.enemyId ?? null,
        eventId: event.id ?? null, hitAt: finite(event.hitAt),
        simTime: finite(event.simTime) ?? finite(event.hitAt), eventAge: finite(event.t),
        audioTime: now, duration, peak });
      if (stats.cues.length > MAX_CUES) stats.cues.shift();
      return true;
    } catch (error) {
      voice.stop();
      stats.errors.push(String(error.message || error));
      if (stats.errors.length > 12) stats.errors.shift();
      return false;
    }
  }

  return {
    playSwing: event => play('swing', event, 'swing'),
    // Decide kill for the whole attack group before the first call; later
    // targets in that group are deliberately not stacked or replayed.
    playImpact: (event, { kill = false } = {}) => play(kill ? 'kill' : 'hit', event, 'impact'),
    snapshot: () => ({ ...stats, counts: { ...stats.counts }, consumed: { ...stats.consumed },
      activeVoices: active.size, cachedNoiseBuffers: lastContext && noiseCache.has(lastContext) ? 1 : 0,
      cues: stats.cues.map(cue => ({ ...cue })), errors: [...stats.errors],
      independentSwingImpactChannels: true, usesGameClockMutation: false }),
    reset() {
      for (const voice of [...active]) voice.stop();
      for (const key of Object.keys(seen)) { seen[key].clear(); order[key].length = 0; }
      for (const key of Object.keys(stats.counts)) stats.counts[key] = 0;
      stats.consumed.swing = stats.consumed.impact = 0;
      stats.deduped = stats.ignoredSource = stats.unavailable = stats.buffersCreated = 0;
      stats.maxDuration = stats.maxScheduledPeak = 0;
      stats.cues.length = stats.errors.length = 0;
    }
  };
}
