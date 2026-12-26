/* 8 playable Web Audio synthesis kits with real sustain/gate (press & hold) and multi-beat loop phrases */
const KITS = (() => {
  const noiseCache = new WeakMap();

  const BASS_FREQS = [
    65.41, 73.42, 77.78, 98.00, 103.83, 116.54, 130.81, 146.83,
    155.56, 196.00, 207.65, 233.08, 65.41, 87.31, 98.00, 116.54
  ];
  const MELODY_FREQS = [
    261.63, 293.66, 311.13, 392.00, 415.30, 466.16, 523.25, 587.33,
    622.25, 783.99, 830.61, 932.33, 523.25, 587.33, 622.25, 783.99
  ];

  function getNoise(ctx) {
    let buf = noiseCache.get(ctx);
    if (buf) return buf;
    const len = Math.floor(ctx.sampleRate * 1.5);
    buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let seed = 0x12345678;
    for (let i = 0; i < len; i++) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      ch[i] = ((seed >>> 0) / 0xffffffff) * 2 - 1;
    }
    noiseCache.set(ctx, buf);
    return buf;
  }

  function makeHandle(releaseFns) {
    let released = false;
    return {
      release(relTime) {
        if (released) return;
        released = true;
        releaseFns.forEach((fn) => {
          try { fn(relTime); } catch {}
        });
      }
    };
  }

  // Sustained/gated oscillator voice
  function sustainedOsc(ctx, dest, when, {
    type = 'sine', f0, f1 = null, gain = 0.3, attack = 0.006, decay = 0.12,
    sustain = 0.55, release = 0.16, lp = 0, q = 1, vibrato = 0, holdSec = null
  }) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), when);
    if (f1 != null && f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), when + Math.max(0.02, decay));
    }

    let lfo = null;
    if (vibrato > 0) {
      lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.frequency.value = 5.6;
      lfoG.gain.value = vibrato;
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);
      lfo.start(when);
    }

    const g = ctx.createGain();
    const peak = Math.max(0.0002, gain);
    const susLvl = Math.max(0.0002, peak * sustain);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + attack);
    g.gain.exponentialRampToValueAtTime(susLvl, when + attack + decay);

    if (lp > 0) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(Math.max(80, Math.min(ctx.sampleRate * 0.48, lp)), when);
      f.Q.setValueAtTime(q, when);
      osc.connect(f);
      f.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(dest);
    osc.start(when);

    const stopAll = (tEnd) => {
      try { osc.stop(tEnd); } catch {}
      try { lfo?.stop(tEnd); } catch {}
    };

    if (holdSec != null) {
      const rStart = when + Math.max(0.04, holdSec);
      const rEnd = rStart + Math.max(0.06, release);
      g.gain.setValueAtTime(susLvl, rStart);
      g.gain.exponentialRampToValueAtTime(0.0001, rEnd);
      stopAll(rEnd + 0.03);
      return () => {};
    }

    // Live sustain safety cap (8s max)
    const maxEnd = when + 8.0;
    g.gain.setValueAtTime(susLvl, maxEnd);
    g.gain.exponentialRampToValueAtTime(0.0001, maxEnd + release);
    stopAll(maxEnd + release + 0.03);

    return (relTime) => {
      const now = Math.max(when + 0.08, relTime != null ? relTime : ctx.currentTime);
      const rEnd = now + Math.max(0.06, release);
      try {
        g.gain.cancelScheduledValues(now);
        const curVal = Math.max(0.0002, Math.min(peak, susLvl));
        g.gain.setValueAtTime(curVal, now);
        g.gain.exponentialRampToValueAtTime(0.0001, rEnd);
      } catch {}
      stopAll(rEnd + 0.03);
    };
  }

  function toneBurst(ctx, dest, when, { type = 'sine', f0, f1, dur, gain, attack = 0.002, lp = 0 }) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), when);
    if (f1 != null && f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), when + Math.max(0.015, dur * 0.72));
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    if (lp > 0) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(Math.max(80, Math.min(ctx.sampleRate * 0.48, lp)), when);
      osc.connect(f);
      f.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(dest);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  function noiseBurst(ctx, dest, when, { dur, gain, type = 'highpass', freq = 5000, q = 1, attack = 0.001, offset = 0 }) {
    const src = ctx.createBufferSource();
    src.buffer = getNoise(ctx);
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(Math.max(40, Math.min(ctx.sampleRate * 0.48, freq)), when);
    f.Q.setValueAtTime(q, when);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    src.start(when, offset % 0.7, dur + 0.03);
    src.stop(when + dur + 0.04);
  }

  // Kits: 0 Akustik, 1 Elektronik, 2 808, 3 Lo-fi, 4 Synthwave, 5 Orkestra, 6 8-Bit, 7 Anadolu
  function triggerDrum(ctx, dest, kit, pad, when, vel, holdSec) {
    const v = Math.max(0.08, Math.min(1, vel));
    const isElec = kit === 1;
    const is808 = kit === 2;
    const isLofi = kit === 3;
    const isSynth = kit === 4;
    const isOrch = kit === 5;
    const is8bit = kit === 6;
    const isAnadolu = kit === 7;
    const stretch = holdSec != null ? Math.max(0.5, Math.min(3.5, holdSec / 0.25)) : 1;

    switch (pad) {
      case 12: { // Kick / Düm / Timpani
        if (is8bit) {
          toneBurst(ctx, dest, when, { type: 'square', f0: 180, f1: 42, dur: 0.14 * Math.min(2, stretch), gain: 0.32 * v, lp: 900 });
        } else if (isOrch) {
          toneBurst(ctx, dest, when, { type: 'sine', f0: 118, f1: 68, dur: 0.65 * Math.min(2.2, stretch), gain: 0.85 * v, attack: 0.008 });
          noiseBurst(ctx, dest, when, { dur: 0.09, gain: 0.14 * v, type: 'lowpass', freq: 520, q: 0.8 });
        } else if (isAnadolu) {
          // Bendir / Darbuka "Düm"
          toneBurst(ctx, dest, when, { type: 'sine', f0: 190, f1: 72, dur: 0.32 * Math.min(2, stretch), gain: 0.82 * v, attack: 0.003 });
          noiseBurst(ctx, dest, when, { dur: 0.04, gain: 0.16 * v, type: 'bandpass', freq: 720, q: 1.5 });
        } else if (isSynth) {
          toneBurst(ctx, dest, when, { type: 'sine', f0: 195, f1: 46, dur: 0.36 * Math.min(1.8, stretch), gain: 0.92 * v });
          noiseBurst(ctx, dest, when, { dur: 0.04, gain: 0.22 * v, type: 'bandpass', freq: 1800, q: 1.1 });
        } else {
          toneBurst(ctx, dest, when, {
            type: isElec ? 'triangle' : 'sine',
            f0: is808 ? 135 : isElec ? 180 : isLofi ? 120 : 155,
            f1: is808 ? 42 : isElec ? 48 : isLofi ? 52 : 54,
            dur: (is808 ? 0.56 : isLofi ? 0.28 : isElec ? 0.26 : 0.31) * (is808 ? Math.min(2.4, stretch) : 1),
            gain: 0.92 * v,
            attack: 0.002,
            lp: isLofi ? 380 : 0
          });
          if (!is808) {
            noiseBurst(ctx, dest, when, { dur: 0.025, gain: (isElec ? 0.2 : 0.12) * v, type: 'bandpass', freq: isLofi ? 600 : 1400, q: 1.5 });
          }
        }
        break;
      }
      case 13: // Trampet / Tek
        if (is8bit) {
          noiseBurst(ctx, dest, when, { dur: 0.12, gain: 0.34 * v, type: 'bandpass', freq: 2200, q: 0.6 });
          toneBurst(ctx, dest, when, { type: 'square', f0: 290, f1: 110, dur: 0.08, gain: 0.2 * v });
        } else if (isAnadolu) {
          // Crisp Darbuka "Tek"
          toneBurst(ctx, dest, when, { type: 'triangle', f0: 410, f1: 245, dur: 0.09, gain: 0.45 * v });
          noiseBurst(ctx, dest, when, { dur: 0.08, gain: 0.42 * v, type: 'bandpass', freq: 3400, q: 2.2 });
        } else if (isSynth) {
          // Big 80s gated snare
          toneBurst(ctx, dest, when, { type: 'triangle', f0: 230, f1: 120, dur: 0.16, gain: 0.48 * v });
          noiseBurst(ctx, dest, when, { dur: 0.34 * Math.min(1.6, stretch), gain: 0.56 * v, type: 'highpass', freq: 1100, q: 0.7 });
        } else if (isOrch) {
          noiseBurst(ctx, dest, when, { dur: 0.26, gain: 0.44 * v, type: 'bandpass', freq: 1900, q: 1.2 });
          toneBurst(ctx, dest, when, { type: 'sine', f0: 190, f1: 140, dur: 0.14, gain: 0.36 * v });
        } else {
          toneBurst(ctx, dest, when, { type: 'triangle', f0: is808 ? 220 : isElec ? 260 : isLofi ? 175 : 210, f1: isLofi ? 110 : 125, dur: 0.13, gain: 0.48 * v });
          noiseBurst(ctx, dest, when, { dur: is808 ? 0.21 : isLofi ? 0.15 : 0.19, gain: (isLofi ? 0.38 : 0.56) * v, type: isLofi ? 'bandpass' : 'highpass', freq: isLofi ? 1500 : isElec ? 2400 : 1700, q: 0.8 });
        }
        break;
      case 14: // Alkış / Ka
        [0, 0.011, 0.023].forEach((off, idx) => {
          noiseBurst(ctx, dest, when + off, {
            dur: idx === 2 ? (isSynth ? 0.28 : 0.19) : 0.04,
            gain: (idx === 2 ? 0.44 : 0.28) * v,
            type: 'bandpass',
            freq: isAnadolu ? 2600 : isLofi ? 1100 : isElec ? 1800 : 1350,
            q: 1.3,
            offset: off * 3
          });
        });
        break;
      case 15: // Djembe
        toneBurst(ctx, dest, when, { type: is8bit ? 'triangle' : 'sine', f0: isAnadolu ? 290 : is808 ? 200 : 250, f1: isLofi ? 95 : 108, dur: 0.26, gain: 0.68 * v });
        noiseBurst(ctx, dest, when, { dur: 0.06, gain: 0.16 * v, type: 'bandpass', freq: 900, q: 1.8 });
        break;
      case 8: // Kapalı zil
        noiseBurst(ctx, dest, when, { dur: is8bit ? 0.035 : 0.055, gain: 0.3 * v, type: 'highpass', freq: isLofi ? 4200 : isElec ? 7800 : 6200, q: 0.9 });
        break;
      case 9: // Açık zil (uzun basınca uzar)
        noiseBurst(ctx, dest, when, { dur: Math.min(1.1, 0.32 * stretch), gain: 0.28 * v, type: 'highpass', freq: isLofi ? 3800 : isElec ? 7200 : 5400, q: 0.7 });
        break;
      case 10: // Büyük zil / Crash
        noiseBurst(ctx, dest, when, { dur: Math.min(2.2, 0.85 * stretch), gain: 0.34 * v, type: 'highpass', freq: isLofi ? 2800 : 4200, q: 0.5 });
        break;
      case 11: // Baget / Rim
        toneBurst(ctx, dest, when, { type: 'square', f0: isAnadolu ? 1320 : isElec ? 1100 : 880, f1: 420, dur: 0.045, gain: 0.25 * v, lp: 2600 });
        noiseBurst(ctx, dest, when, { dur: 0.03, gain: 0.24 * v, type: 'bandpass', freq: 2400, q: 2.2 });
        break;
      case 4:
      case 5:
      case 6: {
        const base = pad === 4 ? 225 : pad === 5 ? 165 : 118;
        toneBurst(ctx, dest, when, {
          type: is8bit ? 'square' : isElec ? 'triangle' : 'sine',
          f0: base * (isSynth ? 1.7 : 1.45),
          f1: base * 0.65,
          dur: (0.25 + (pad - 4) * 0.06) * (isOrch ? 1.5 : 1),
          gain: (is8bit ? 0.34 : 0.66) * v,
          lp: isLofi ? 620 : is8bit ? 1400 : 0
        });
        break;
      }
      case 7: // Bongo / Darbuka Orta
        toneBurst(ctx, dest, when, { type: is8bit ? 'square' : 'sine', f0: isAnadolu ? 490 : 420, f1: 240, dur: 0.14, gain: 0.5 * v });
        break;
      case 0: // Çan / Zilli Def
        toneBurst(ctx, dest, when, { type: 'square', f0: is808 ? 560 : 540, f1: 538, dur: 0.18, gain: 0.16 * v, lp: 1800 });
        toneBurst(ctx, dest, when, { type: 'square', f0: is808 ? 845 : 800, f1: 798, dur: 0.14, gain: 0.12 * v, lp: 2000 });
        break;
      case 1: // Marakas / Shaker
        noiseBurst(ctx, dest, when, { dur: 0.075, gain: 0.24 * v, type: 'bandpass', freq: isLofi ? 3800 : 6500, q: 2.1, attack: 0.008 });
        break;
      case 2: // Tef
        noiseBurst(ctx, dest, when, { dur: isAnadolu ? 0.2 : 0.16, gain: 0.28 * v, type: 'bandpass', freq: 5200, q: 1.4 });
        toneBurst(ctx, dest, when, { type: 'sine', f0: 210, f1: 150, dur: 0.09, gain: 0.25 * v });
        break;
      case 3: // Gong
        toneBurst(ctx, dest, when, { type: 'sine', f0: 140, f1: 122, dur: 1.05 * Math.min(2, stretch), gain: 0.36 * v });
        toneBurst(ctx, dest, when, { type: 'triangle', f0: 211, f1: 196, dur: 0.9 * Math.min(2, stretch), gain: 0.2 * v });
        noiseBurst(ctx, dest, when, { dur: 0.9, gain: 0.18 * v, type: 'bandpass', freq: 1100, q: 1.2, attack: 0.02 });
        break;
      default:
        break;
    }
    return makeHandle([]);
  }

  function startBassVoice(ctx, dest, kit, freq, when, v, holdSec) {
    const rels = [];
    if (kit === 0) {
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq, gain: 0.56 * v, attack: 0.006, decay: 0.18, sustain: 0.5, release: 0.18, lp: 680, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq, gain: 0.38 * v, attack: 0.005, decay: 0.2, sustain: 0.55, release: 0.2, holdSec }));
    } else if (kit === 1) {
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sawtooth', f0: freq, gain: 0.36 * v, attack: 0.004, decay: 0.16, sustain: 0.62, release: 0.14, lp: freq * 6, q: 4.5, holdSec }));
    } else if (kit === 2) {
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq * 1.05, f1: freq, gain: 0.8 * v, attack: 0.004, decay: 0.12, sustain: 0.68, release: 0.22, holdSec }));
    } else if (kit === 3) {
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq, gain: 0.64 * v, attack: 0.014, decay: 0.2, sustain: 0.58, release: 0.22, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq * 1.004, gain: 0.2 * v, attack: 0.015, decay: 0.18, sustain: 0.45, release: 0.2, lp: 420, holdSec }));
    } else if (kit === 4) { // Synthwave analog bass
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sawtooth', f0: freq, gain: 0.28 * v, attack: 0.005, decay: 0.15, sustain: 0.72, release: 0.2, lp: freq * 5.2, q: 2.2, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sawtooth', f0: freq * 1.007, gain: 0.24 * v, attack: 0.005, decay: 0.15, sustain: 0.72, release: 0.2, lp: freq * 4.5, holdSec }));
    } else if (kit === 5) { // Orkestra çello / kontrabas
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sawtooth', f0: freq, gain: 0.34 * v, attack: 0.075, decay: 0.2, sustain: 0.78, release: 0.32, lp: 580, vibrato: 1.4, holdSec }));
    } else if (kit === 6) { // 8-Bit retro bass
      rels.push(sustainedOsc(ctx, dest, when, { type: 'square', f0: freq, gain: 0.28 * v, attack: 0.002, decay: 0.06, sustain: 0.75, release: 0.06, lp: 1200, holdSec }));
    } else { // Anadolu sıcak kaymalı bas
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq * 0.96, f1: freq, gain: 0.58 * v, attack: 0.012, decay: 0.09, sustain: 0.62, release: 0.22, lp: 740, vibrato: 1.8, holdSec }));
    }
    return rels;
  }

  function startMelodyVoice(ctx, dest, kit, freq, when, v, holdSec) {
    const rels = [];
    if (kit === 0) {
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq, gain: 0.36 * v, attack: 0.006, decay: 0.22, sustain: 0.42, release: 0.2, lp: 2400, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq * 2, gain: 0.14 * v, attack: 0.004, decay: 0.16, sustain: 0.25, release: 0.14, holdSec }));
    } else if (kit === 1) {
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sawtooth', f0: freq, gain: 0.18 * v, attack: 0.004, decay: 0.14, sustain: 0.62, release: 0.18, lp: 2800, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sawtooth', f0: freq * 1.006, gain: 0.15 * v, attack: 0.004, decay: 0.14, sustain: 0.6, release: 0.18, lp: 2400, holdSec }));
    } else if (kit === 2) {
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq, gain: 0.34 * v, attack: 0.003, decay: 0.2, sustain: 0.48, release: 0.22, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq * 3, gain: 0.09 * v, attack: 0.002, decay: 0.12, sustain: 0.15, release: 0.12, holdSec }));
    } else if (kit === 3) {
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq, gain: 0.34 * v, attack: 0.015, decay: 0.25, sustain: 0.52, release: 0.28, vibrato: 1.5, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq * 2, gain: 0.08 * v, attack: 0.015, decay: 0.16, sustain: 0.25, release: 0.16, lp: 1200, holdSec }));
    } else if (kit === 4) { // Synthwave bright pad/lead
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sawtooth', f0: freq, gain: 0.17 * v, attack: 0.025, decay: 0.18, sustain: 0.78, release: 0.34, lp: 3400, vibrato: 2.2, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sawtooth', f0: freq * 0.994, gain: 0.17 * v, attack: 0.025, decay: 0.18, sustain: 0.78, release: 0.34, lp: 3200, holdSec }));
    } else if (kit === 5) { // Orkestra yaylılar
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sawtooth', f0: freq, gain: 0.2 * v, attack: 0.095, decay: 0.22, sustain: 0.82, release: 0.38, lp: 2000, vibrato: 3.2, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq * 2, gain: 0.09 * v, attack: 0.11, decay: 0.22, sustain: 0.65, release: 0.34, lp: 1600, holdSec }));
    } else if (kit === 6) { // 8-Bit chiptune lead
      rels.push(sustainedOsc(ctx, dest, when, { type: 'square', f0: freq, gain: 0.16 * v, attack: 0.002, decay: 0.07, sustain: 0.78, release: 0.06, vibrato: 4.5, holdSec }));
    } else { // Anadolu bağlama / ud mızrap tınısı (çift tel)
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sawtooth', f0: freq, gain: 0.2 * v, attack: 0.003, decay: 0.18, sustain: 0.38, release: 0.22, lp: 2900, q: 2.4, vibrato: 2.8, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq * 1.005, gain: 0.2 * v, attack: 0.003, decay: 0.16, sustain: 0.34, release: 0.2, lp: 2200, holdSec }));
    }
    return rels;
  }

  // Schedule one beat-synced slice of a real loop phrase (0..15)
  function scheduleLoopBeat(ctx, dest, kit, pad, when, vel, beatSec, beatIdx, scaleIndex) {
    const v = Math.max(0.08, Math.min(1, vel));
    const b = beatIdx % 4;
    const freqFor = (deg, bank) => (typeof SCALES !== 'undefined' ? SCALES.getFreq(scaleIndex, bank, deg) : (bank === 1 ? BASS_FREQS[deg % 16] : MELODY_FREQS[deg % 16]));
    const chordFor = (deg) => (typeof SCALES !== 'undefined' ? SCALES.getChordFreqs(scaleIndex, 2, deg) : [261.63, 311.13, 392]);

    if (pad <= 3) {
      // Atmospheric loops: Yağmur, Dalga, Plak, Sokak
      const freqs = [1800, 440 + b * 60, 3200, 920];
      noiseBurst(ctx, dest, when, {
        dur: beatSec * 1.05,
        gain: (pad === 2 ? 0.14 : 0.18) * v,
        type: pad === 2 ? 'highpass' : 'bandpass',
        freq: freqs[pad],
        q: pad === 1 ? 0.55 : 1.1,
        attack: pad === 1 ? 0.12 : 0.02,
        offset: (pad * 0.17 + b * 0.09) % 0.6
      });
      if (pad === 2) {
        // Subtle vinyl crackle tick
        noiseBurst(ctx, dest, when + beatSec * 0.45, { dur: 0.015, gain: 0.15 * v, type: 'highpass', freq: 5500, q: 1.2 });
      }
    } else if (pad <= 7) {
      // Sustained melodic/vocal pads: Koro, Nefes, Islık, Uğultu
      const deg = [0, 2, 4, 3][b];
      const freqs = pad === 4 ? chordFor(deg) : [freqFor(deg + (pad === 6 ? 5 : 0), pad === 7 ? 1 : 2)];
      freqs.forEach((f) => {
        sustainedOsc(ctx, dest, when, {
          type: pad === 5 ? 'triangle' : 'sine',
          f0: f,
          gain: (pad === 4 ? 0.11 : 0.22) * v,
          attack: 0.06,
          decay: 0.12,
          sustain: 0.72,
          release: 0.14,
          lp: pad === 7 ? 420 : 1800,
          holdSec: beatSec * 0.92
        });
      });
    } else if (pad <= 11) {
      // Harmonic chord loops: Gitar, Piyano, Yaylı, Org
      const chordDeg = [0, 0, 3, 2][b];
      const freqs = chordFor(chordDeg);
      const wave = pad === 10 ? 'sawtooth' : pad === 11 ? 'triangle' : pad === 8 ? 'triangle' : 'sine';
      freqs.forEach((f, idx) => {
        const off = pad === 8 ? idx * 0.035 : 0; // guitar strum feel
        sustainedOsc(ctx, dest, when + off, {
          type: wave,
          f0: f,
          gain: 0.13 * v,
          attack: pad === 10 ? 0.08 : 0.012,
          decay: 0.14,
          sustain: pad === 11 ? 0.8 : 0.5,
          release: 0.14,
          lp: kit === 3 ? 1150 : 2200,
          holdSec: beatSec * 0.88
        });
      });
    } else if (pad === 12) {
      // Full Drum Loop
      if (b === 0 || b === 2) triggerDrum(ctx, dest, kit, 12, when, v * 0.95, 0.25);
      if (b === 1 || b === 3) triggerDrum(ctx, dest, kit, 13, when, v * 0.88, 0.25);
      triggerDrum(ctx, dest, kit, 8, when, v * 0.55, 0.15);
      triggerDrum(ctx, dest, kit, 8, when + beatSec * 0.5, v * 0.45, 0.15);
    } else if (pad === 13) {
      // Hi-hat / Zil Loop
      triggerDrum(ctx, dest, kit, 8, when, v * 0.65, 0.15);
      triggerDrum(ctx, dest, kit, b === 3 ? 9 : 8, when + beatSec * 0.5, v * 0.7, 0.22);
    } else if (pad === 14) {
      // Bassline Loop
      const deg = [0, 0, 2, 3][b];
      startBassVoice(ctx, dest, kit, freqFor(deg, 1), when, v * 0.72, beatSec * 0.44);
      startBassVoice(ctx, dest, kit, freqFor(deg, 1), when + beatSec * 0.5, v * 0.52, beatSec * 0.32);
    } else {
      // Tef / Perküsyon Loop
      triggerDrum(ctx, dest, kit, b === 0 ? 12 : 2, when, v * 0.7, 0.2);
      triggerDrum(ctx, dest, kit, 1, when + beatSec * 0.5, v * 0.65, 0.15);
    }
  }

  function startLoopVoice(ctx, dest, kit, pad, when, vel, bpm, scaleIndex, holdSec) {
    const beatSec = 60 / Math.max(50, Math.min(200, bpm || 96));
    if (holdSec != null) {
      const totalBeats = Math.max(1, Math.ceil(holdSec / beatSec));
      for (let i = 0; i < totalBeats; i++) {
        const t = when + i * beatSec;
        if (t >= when + holdSec - 0.01) break;
        scheduleLoopBeat(ctx, dest, kit, pad, t, vel, beatSec, i, scaleIndex);
      }
      return makeHandle([]);
    }

    // Live continuous loop until release()
    const loopGain = ctx.createGain();
    loopGain.gain.value = 1;
    loopGain.connect(dest);

    let beatIdx = 0;
    let alive = true;
    scheduleLoopBeat(ctx, loopGain, kit, pad, when, vel, beatSec, beatIdx++, scaleIndex);
    const timer = setInterval(() => {
      if (!alive) return;
      scheduleLoopBeat(ctx, loopGain, kit, pad, ctx.currentTime + 0.02, vel, beatSec, beatIdx++, scaleIndex);
    }, Math.max(180, Math.round(beatSec * 1000)));

    return makeHandle([
      () => {
        alive = false;
        clearInterval(timer);
        const now = ctx.currentTime;
        try {
          loopGain.gain.setValueAtTime(loopGain.gain.value, now);
          loopGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
        } catch {}
        setTimeout(() => { try { loopGain.disconnect(); } catch {} }, 120);
      }
    ]);
  }

  function startSustainedVoice(ctx, dest, kitIndex, bankIndex, padIndex, when, velocity = 1, bpm = 96, scaleIndex = 0, chordMode = false, holdSec = null) {
    const kit = Math.max(0, Math.min(7, kitIndex | 0));
    const bank = Math.max(0, Math.min(3, bankIndex | 0));
    const pad = Math.max(0, Math.min(15, padIndex | 0));
    const t = typeof when === 'number' && Number.isFinite(when) ? when : ctx.currentTime;
    const v = Math.max(0.08, Math.min(1, velocity));

    if (bank === 0) return triggerDrum(ctx, dest, kit, pad, t, v, holdSec);
    if (bank === 3) return startLoopVoice(ctx, dest, kit, pad, t, v, bpm, scaleIndex, holdSec);

    const freqs = typeof SCALES !== 'undefined'
      ? (chordMode ? SCALES.getChordFreqs(scaleIndex, bank, pad) : [SCALES.getFreq(scaleIndex, bank, pad)])
      : [(bank === 1 ? BASS_FREQS : MELODY_FREQS)[pad % 16]];
    const gainScale = freqs.length > 1 ? 0.56 : 1;
    const rels = [];
    freqs.forEach((f) => {
      const sub = bank === 1
        ? startBassVoice(ctx, dest, kit, f, t, v * gainScale, holdSec)
        : startMelodyVoice(ctx, dest, kit, f, t, v * gainScale, holdSec);
      rels.push(...sub);
    });
    return makeHandle(rels);
  }

  function triggerBuiltIn(ctx, dest, kitIndex, bankIndex, padIndex, when, velocity = 1, bpm = 96, scaleIndex = 0, chordMode = false, holdSec = null) {
    const dur = holdSec != null ? holdSec : (bankIndex === 3 ? (60 / Math.max(50, bpm || 96)) * 2 : 0.3);
    return startSustainedVoice(ctx, dest, kitIndex, bankIndex, padIndex, when, velocity, bpm, scaleIndex, chordMode, dur);
  }

  return { startSustainedVoice, triggerBuiltIn };
})();
