// Sound effects made from noise and tones, for new games. The menus connect the volume sliders to it.
export function makeSound() {
  let ac, out, hiss;
  let level = 1;
  const last = {};
  // true if this sound may play now, so hundreds of the same one do not pile up
  const ready = (name, ms) => {
    const t = performance.now();
    if (!ac || ac.state !== 'running' || t - (last[name] ?? -1e9) < ms) return false;
    last[name] = t;
    return true;
  };
  const shape = (node, volume, t, time) => {
    const g = ac.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + time);
    node.connect(g).connect(out);
  };
  return {
    ready,
    setVolume(v) {
      level = v;
      if (out) out.gain.value = 0.5 * level;
    },
    // browsers allow sound only after a click or a key
    start() {
      if (ac) return ac.resume();
      ac = new AudioContext();
      out = ac.createGain();
      out.gain.value = 0.5 * level;
      out.connect(ac.createDynamicsCompressor()).connect(ac.destination);
      hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = hiss.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    },
    pause() {
      ac?.suspend();
    },
    // from, to: pitch in Hz. time: seconds. wait: seconds before it starts
    tone({ from, to = from, time = 0.1, volume = 0.3, type = 'sine', wait = 0 }) {
      const t = ac.currentTime + wait,
        o = ac.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(from, t);
      o.frequency.exponentialRampToValueAtTime(to, t + time);
      shape(o, volume, t, time);
      o.start(t);
      o.stop(t + time);
    },
    noise({ from, to = from / 4, time = 0.1, volume = 0.3, type = 'lowpass', wait = 0 }) {
      const t = ac.currentTime + wait,
        s = ac.createBufferSource(),
        f = ac.createBiquadFilter();
      s.buffer = hiss;
      f.type = type;
      f.frequency.setValueAtTime(from, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + time);
      s.connect(f);
      shape(f, volume, t, time);
      s.start(t, Math.random() * 0.3);
      s.stop(t + time);
    },
  };
}
