/* 14 playable Web Audio synthesis kits + Full Çan, Full 808, and Custom Synth Yapma Makinesi engine */
const KITS = (() => {
  const noiseCache = new WeakMap();
  const driveCurveCache = new Map();

  function getDriveCurve(amount) {
    const key = Math.max(0, Math.min(100, Math.round(amount || 0)));
    if (key === 0) return null;
    if (driveCurveCache.has(key)) return driveCurveCache.get(key);
    const n = 512;
    const curve = new Float32Array(n);
    const k = 1 + (key / 100) * 18;
    const norm = Math.tanh(k);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh(k * x) / norm;
    }
    driveCurveCache.set(key, curve);
    return curve;
  }

  function connectWithOptionalDrive(ctx, src, dest, driveAmt) {
    const curve = getDriveCurve(driveAmt);
    if (!curve) {
      src.connect(dest);
      return null;
    }
    const ws = ctx.createWaveShaper();
    ws.curve = curve;
    ws.oversample = '2x';
    src.connect(ws);
    ws.connect(dest);
    return ws;
  }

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

  // Kits: 0 Akustik, 1 Elektronik, 2 808, 3 Lo-fi, 4 Synthwave, 5 Orkestra, 6 8-Bit, 7 Anadolu,
  //       8 Phonk, 9 Trap/Karanlık, 10 Rüya/Ambient, 11 Acid/Tekno, 12 Caz/Rhodes, 13 Arp/Pluck
  function triggerDrum(ctx, dest, kit, pad, when, vel, holdSec) {
    const v = Math.max(0.08, Math.min(1, vel));
    const isElec = kit === 1;
    const is808 = kit === 2;
    const isLofi = kit === 3;
    const isSynth = kit === 4;
    const isOrch = kit === 5;
    const is8bit = kit === 6;
    const isAnadolu = kit === 7;
    const isPhonk = kit === 8;
    const isTrap = kit === 9;
    const isAmbient = kit === 10;
    const isAcid = kit === 11;
    const isJazz = kit === 12;
    const isPluck = kit === 13;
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
        } else if (isPhonk) {
          // Gritty Memphis punchy kick
          const g = ctx.createGain();
          g.gain.value = 1;
          connectWithOptionalDrive(ctx, g, dest, 55);
          toneBurst(ctx, g, when, { type: 'sine', f0: 185, f1: 44, dur: 0.38 * Math.min(2, stretch), gain: 0.9 * v, lp: 680 });
          noiseBurst(ctx, g, when, { dur: 0.028, gain: 0.28 * v, type: 'bandpass', freq: 1100, q: 1.2 });
        } else if (isTrap) {
          // Deep tight trap kick
          toneBurst(ctx, dest, when, { type: 'sine', f0: 165, f1: 36, dur: 0.48 * Math.min(2.2, stretch), gain: 0.94 * v });
          noiseBurst(ctx, dest, when, { dur: 0.02, gain: 0.22 * v, type: 'highpass', freq: 1900, q: 1.0 });
        } else if (isAcid) {
          // TR-909 hard techno kick
          const g = ctx.createGain();
          g.gain.value = 1;
          connectWithOptionalDrive(ctx, g, dest, 38);
          toneBurst(ctx, g, when, { type: 'triangle', f0: 210, f1: 49, dur: 0.34 * Math.min(1.8, stretch), gain: 0.88 * v, lp: 900 });
          noiseBurst(ctx, g, when, { dur: 0.018, gain: 0.26 * v, type: 'bandpass', freq: 2600, q: 1.6 });
        } else if (isAmbient || isJazz) {
          // Soft warm low kick
          toneBurst(ctx, dest, when, { type: 'sine', f0: isJazz ? 132 : 108, f1: isJazz ? 58 : 48, dur: isAmbient ? 0.55 : 0.28, gain: (isAmbient ? 0.68 : 0.72) * v, attack: isAmbient ? 0.012 : 0.004, lp: 340 });
        } else if (isPluck) {
          toneBurst(ctx, dest, when, { type: 'sine', f0: 175, f1: 52, dur: 0.24, gain: 0.85 * v });
          noiseBurst(ctx, dest, when, { dur: 0.018, gain: 0.16 * v, type: 'bandpass', freq: 1700, q: 1.4 });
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
        } else if (isPhonk) {
          toneBurst(ctx, dest, when, { type: 'triangle', f0: 230, f1: 130, dur: 0.11, gain: 0.46 * v });
          noiseBurst(ctx, dest, when, { dur: 0.16, gain: 0.52 * v, type: 'bandpass', freq: 1850, q: 1.1 });
        } else if (isTrap) {
          toneBurst(ctx, dest, when, { type: 'triangle', f0: 280, f1: 145, dur: 0.09, gain: 0.44 * v });
          noiseBurst(ctx, dest, when, { dur: 0.17, gain: 0.54 * v, type: 'highpass', freq: 2600, q: 0.8 });
        } else if (isJazz) {
          // Brushed snare
          noiseBurst(ctx, dest, when, { dur: 0.22, gain: 0.3 * v, type: 'bandpass', freq: 2200, q: 0.9, attack: 0.008 });
          toneBurst(ctx, dest, when, { type: 'sine', f0: 185, f1: 135, dur: 0.09, gain: 0.22 * v });
        } else if (isAmbient) {
          noiseBurst(ctx, dest, when, { dur: 0.32, gain: 0.24 * v, type: 'bandpass', freq: 1300, q: 1.1, attack: 0.015 });
        } else if (isAcid) {
          toneBurst(ctx, dest, when, { type: 'triangle', f0: 245, f1: 138, dur: 0.11, gain: 0.5 * v });
          noiseBurst(ctx, dest, when, { dur: 0.18, gain: 0.56 * v, type: 'highpass', freq: 2100, q: 0.9 });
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
    } else if (kit === 7) { // Anadolu sıcak kaymalı bas
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq * 0.96, f1: freq, gain: 0.58 * v, attack: 0.012, decay: 0.09, sustain: 0.62, release: 0.22, lp: 740, vibrato: 1.8, holdSec }));
    } else if (kit === 8) { // Phonk distorted bass
      const g = ctx.createGain(); g.gain.value = 1; connectWithOptionalDrive(ctx, g, dest, 62);
      rels.push(sustainedOsc(ctx, g, when, { type: 'sine', f0: freq * 1.12, f1: freq, gain: 0.78 * v, attack: 0.003, decay: 0.14, sustain: 0.68, release: 0.22, lp: 580, holdSec }));
    } else if (kit === 9) { // Trap deep dark sub bass
      const g = ctx.createGain(); g.gain.value = 1; connectWithOptionalDrive(ctx, g, dest, 34);
      rels.push(sustainedOsc(ctx, g, when, { type: 'sine', f0: freq * 1.18, f1: freq, gain: 0.8 * v, attack: 0.003, decay: 0.11, sustain: 0.72, release: 0.26, lp: 420, holdSec }));
    } else if (kit === 10) { // Ambient warm deep bass
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq, gain: 0.58 * v, attack: 0.08, decay: 0.28, sustain: 0.82, release: 0.55, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq * 2, gain: 0.12 * v, attack: 0.12, decay: 0.3, sustain: 0.5, release: 0.5, lp: 480, holdSec }));
    } else if (kit === 11) { // Acid 303 squelchy bass
      const g = ctx.createGain(); g.gain.value = 1; connectWithOptionalDrive(ctx, g, dest, 45);
      rels.push(sustainedOsc(ctx, g, when, { type: 'sawtooth', f0: freq, gain: 0.34 * v, attack: 0.003, decay: 0.16, sustain: 0.45, release: 0.12, lp: Math.min(2600, freq * 7.5), q: 11.5, holdSec }));
    } else if (kit === 12) { // Jazz upright warm bass
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq, gain: 0.56 * v, attack: 0.008, decay: 0.19, sustain: 0.34, release: 0.18, lp: 540, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq, gain: 0.36 * v, attack: 0.006, decay: 0.2, sustain: 0.36, release: 0.2, holdSec }));
    } else { // Arp / Pluck tight punchy bass
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sawtooth', f0: freq, gain: 0.3 * v, attack: 0.002, decay: 0.1, sustain: 0.32, release: 0.11, lp: Math.min(1800, freq * 6), q: 2.8, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq, gain: 0.42 * v, attack: 0.002, decay: 0.14, sustain: 0.42, release: 0.14, holdSec }));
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
    } else if (kit === 7) { // Anadolu bağlama / ud mızrap tınısı (çift tel)
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sawtooth', f0: freq, gain: 0.2 * v, attack: 0.003, decay: 0.18, sustain: 0.38, release: 0.22, lp: 2900, q: 2.4, vibrato: 2.8, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq * 1.005, gain: 0.2 * v, attack: 0.003, decay: 0.16, sustain: 0.34, release: 0.2, lp: 2200, holdSec }));
    } else if (kit === 8) { // Phonk Memphis cowbell-ish gritty lead
      const g = ctx.createGain(); g.gain.value = 1; connectWithOptionalDrive(ctx, g, dest, 38);
      rels.push(sustainedOsc(ctx, g, when, { type: 'square', f0: freq, gain: 0.16 * v, attack: 0.002, decay: 0.16, sustain: 0.26, release: 0.18, lp: 2600, holdSec }));
      rels.push(sustainedOsc(ctx, g, when, { type: 'square', f0: freq * 1.495, gain: 0.1 * v, attack: 0.002, decay: 0.14, sustain: 0.18, release: 0.15, lp: 2200, holdSec }));
    } else if (kit === 9) { // Trap dark moody synth keys
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq, gain: 0.32 * v, attack: 0.008, decay: 0.24, sustain: 0.42, release: 0.32, lp: 1500, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq * 0.5, gain: 0.18 * v, attack: 0.01, decay: 0.26, sustain: 0.4, release: 0.32, holdSec }));
    } else if (kit === 10) { // Ambient dreamy lush pad
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sawtooth', f0: freq, gain: 0.14 * v, attack: 0.18, decay: 0.3, sustain: 0.85, release: 0.72, lp: 1700, vibrato: 2.2, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq * 1.008, gain: 0.16 * v, attack: 0.22, decay: 0.35, sustain: 0.8, release: 0.75, lp: 1900, holdSec }));
    } else if (kit === 11) { // Acid techno resonant lead
      const g = ctx.createGain(); g.gain.value = 1; connectWithOptionalDrive(ctx, g, dest, 35);
      rels.push(sustainedOsc(ctx, g, when, { type: 'sawtooth', f0: freq, gain: 0.2 * v, attack: 0.003, decay: 0.15, sustain: 0.52, release: 0.14, lp: Math.min(5200, freq * 6.5), q: 7.5, holdSec }));
    } else if (kit === 12) { // Jazz warm Rhodes electric piano
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq, gain: 0.36 * v, attack: 0.008, decay: 0.32, sustain: 0.46, release: 0.34, vibrato: 1.6, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq * 2, gain: 0.12 * v, attack: 0.004, decay: 0.18, sustain: 0.18, release: 0.2, holdSec }));
    } else { // Arp / Pluck crisp synth pluck
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sawtooth', f0: freq, gain: 0.2 * v, attack: 0.002, decay: 0.11, sustain: 0.14, release: 0.12, lp: Math.min(4400, freq * 7), q: 2.2, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq * 2, gain: 0.14 * v, attack: 0.002, decay: 0.08, sustain: 0.08, release: 0.1, holdSec }));
    }
    return rels;
  }

  // Helper: FM bell partial voice with sustain/gate support
  function sustainedFmBell(ctx, dest, when, {
    freq, modRatio = 2.5, modDepth = 1.6, gain = 0.28, decay = 0.45, sustain = 0.12, release = 0.36,
    filterType = 'lowpass', filterFreq = 4800, q = 1.2, drive = 0, vibrato = 0, holdSec = null
  }) {
    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(Math.max(20, freq), when);
    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(Math.max(20, freq * modRatio), when);
    const modGain = ctx.createGain();
    const peakMod = Math.max(1, freq * modDepth);
    modGain.gain.setValueAtTime(peakMod, when);
    modGain.gain.exponentialRampToValueAtTime(Math.max(1, peakMod * 0.12), when + Math.max(0.06, decay * 0.85));
    mod.connect(modGain);
    modGain.connect(carrier.frequency);

    let lfo = null;
    if (vibrato > 0) {
      lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.frequency.value = 5.4;
      lfoG.gain.value = vibrato;
      lfo.connect(lfoG);
      lfoG.connect(carrier.frequency);
      lfo.start(when);
    }

    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(Math.max(80, Math.min(ctx.sampleRate * 0.48, filterFreq)), when);
    flt.Q.setValueAtTime(q, when);

    const g = ctx.createGain();
    const peak = Math.max(0.0002, gain);
    const susLvl = Math.max(0.0002, peak * sustain);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.003);
    g.gain.exponentialRampToValueAtTime(susLvl, when + Math.max(0.04, decay));

    carrier.connect(flt);
    flt.connect(g);
    connectWithOptionalDrive(ctx, g, dest, drive);
    carrier.start(when);
    mod.start(when);

    const stopAll = (tEnd) => {
      try { carrier.stop(tEnd); } catch {}
      try { mod.stop(tEnd); } catch {}
      try { lfo?.stop(tEnd); } catch {}
    };

    if (holdSec != null) {
      const rStart = when + Math.max(0.06, holdSec);
      const rEnd = rStart + Math.max(0.08, release);
      g.gain.setValueAtTime(susLvl, rStart);
      g.gain.exponentialRampToValueAtTime(0.0001, rEnd);
      stopAll(rEnd + 0.04);
      return () => {};
    }

    const maxEnd = when + 8.0;
    g.gain.setValueAtTime(susLvl, maxEnd);
    g.gain.exponentialRampToValueAtTime(0.0001, maxEnd + release);
    stopAll(maxEnd + release + 0.04);
    return (relTime) => {
      const now = Math.max(when + 0.08, relTime != null ? relTime : ctx.currentTime);
      const rEnd = now + Math.max(0.08, release);
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(Math.max(0.0002, susLvl), now);
        g.gain.exponentialRampToValueAtTime(0.0001, rEnd);
      } catch {}
      stopAll(rEnd + 0.04);
    };
  }

  // Full 16-pad pitched Çan (Bell / Cowbell / Tubular / Glockenspiel / Kalimba)
  function startBellVoice(ctx, dest, kit, freq, when, v, holdSec) {
    const rels = [];
    if (kit === 2 || kit === 8) {
      // Iconic 808 / Memphis Phonk Cowbell (pitched across all 16 pads!)
      const g = ctx.createGain();
      g.gain.value = 1;
      connectWithOptionalDrive(ctx, g, dest, kit === 8 ? 55 : 22);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(ctx.sampleRate * 0.46, freq * 1.35), when);
      bp.Q.setValueAtTime(kit === 8 ? 3.6 : 2.8, when);
      bp.connect(g);
      rels.push(sustainedOsc(ctx, bp, when, { type: 'square', f0: freq, gain: 0.46 * v, attack: 0.002, decay: 0.22, sustain: 0.14, release: 0.22, holdSec }));
      rels.push(sustainedOsc(ctx, bp, when, { type: 'square', f0: freq * 1.495, gain: 0.38 * v, attack: 0.002, decay: 0.19, sustain: 0.12, release: 0.2, holdSec }));
    } else if (kit === 0 || kit === 5) {
      // Tubular / Kilise Çanı (inharmonic partials)
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq, gain: 0.34 * v, attack: 0.003, decay: 0.65, sustain: 0.18, release: 0.6, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq * 2.0, gain: 0.16 * v, attack: 0.002, decay: 0.42, sustain: 0.08, release: 0.42, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq * 2.756, gain: 0.12 * v, attack: 0.002, decay: 0.3, sustain: 0.04, release: 0.28, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq * 5.404, gain: 0.05 * v, attack: 0.002, decay: 0.14, sustain: 0.01, release: 0.12, holdSec }));
    } else if (kit === 3 || kit === 12) {
      // Warm Vibraphone / Rhodes Bell
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq, gain: 0.38 * v, attack: 0.005, decay: 0.52, sustain: 0.24, release: 0.48, vibrato: 2.0, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq * 3.0, gain: 0.1 * v, attack: 0.003, decay: 0.18, sustain: 0.04, release: 0.18, lp: 2800, holdSec }));
    } else if (kit === 6) {
      // 8-Bit Chiptune Bell
      rels.push(sustainedOsc(ctx, dest, when, { type: 'square', f0: freq, gain: 0.2 * v, attack: 0.002, decay: 0.22, sustain: 0.2, release: 0.14, lp: 3600, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'square', f0: freq * 2, gain: 0.09 * v, attack: 0.002, decay: 0.12, sustain: 0.06, release: 0.08, holdSec }));
    } else if (kit === 7) {
      // Anadolu Zilli / Santur FM Çanı
      rels.push(sustainedFmBell(ctx, dest, when, { freq, modRatio: 2.5, modDepth: 2.0, gain: 0.34 * v, decay: 0.48, sustain: 0.14, release: 0.4, filterFreq: 5600, vibrato: 1.8, holdSec }));
    } else if (kit === 9) {
      // Trap Karanlık Çan
      rels.push(sustainedFmBell(ctx, dest, when, { freq, modRatio: 2.0, modDepth: 1.1, gain: 0.32 * v, decay: 0.58, sustain: 0.16, release: 0.52, filterFreq: 1850, q: 1.8, drive: 18, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: Math.max(40, freq * 0.5), gain: 0.16 * v, attack: 0.006, decay: 0.45, sustain: 0.12, release: 0.42, holdSec }));
    } else if (kit === 10 || kit === 4) {
      // Rüya / Synthwave Kristal FM Çan
      rels.push(sustainedFmBell(ctx, dest, when, { freq, modRatio: 3.5, modDepth: 1.8, gain: 0.32 * v, decay: 0.72, sustain: 0.2, release: 0.68, filterFreq: 6800, vibrato: 1.5, holdSec }));
    } else if (kit === 13) {
      // Kalimba / Marimba Çan
      rels.push(sustainedOsc(ctx, dest, when, { type: 'sine', f0: freq, gain: 0.44 * v, attack: 0.002, decay: 0.3, sustain: 0.08, release: 0.26, holdSec }));
      rels.push(sustainedOsc(ctx, dest, when, { type: 'triangle', f0: freq * 4.0, gain: 0.12 * v, attack: 0.001, decay: 0.055, sustain: 0.01, release: 0.06, lp: 3800, holdSec }));
    } else {
      // Elektronik / Acid FM Metal Çan
      rels.push(sustainedFmBell(ctx, dest, when, { freq, modRatio: 2.41, modDepth: 2.4, gain: 0.36 * v, decay: 0.36, sustain: 0.12, release: 0.3, filterType: 'bandpass', filterFreq: Math.min(7200, freq * 2.2), q: 1.8, drive: kit === 11 ? 30 : 12, holdSec }));
    }
    return rels;
  }

  // Full 16-pad pitched 808 Sub Keyboard (punch pitch-drop + saturation + tight sub filter)
  function start808Voice(ctx, dest, kit, freq, when, v, holdSec) {
    const rels = [];
    const profiles = {
      0: { type: 'sine', mult: 3.2, drop: 0.042, drive: 18, lp: 460, click: 0.12, decay: 0.34, sus: 0.56, rel: 0.32 },
      1: { type: 'triangle', mult: 3.6, drop: 0.035, drive: 32, lp: 720, click: 0.18, decay: 0.32, sus: 0.62, rel: 0.28 },
      2: { type: 'sine', mult: 3.8, drop: 0.045, drive: 26, lp: 520, click: 0.1, decay: 0.42, sus: 0.68, rel: 0.38 },
      3: { type: 'sine', mult: 2.6, drop: 0.048, drive: 14, lp: 360, click: 0.06, decay: 0.38, sus: 0.58, rel: 0.36 },
      4: { type: 'triangle', mult: 3.4, drop: 0.036, drive: 34, lp: 840, click: 0.14, decay: 0.36, sus: 0.66, rel: 0.3 },
      5: { type: 'sine', mult: 2.4, drop: 0.055, drive: 10, lp: 420, click: 0.08, decay: 0.46, sus: 0.62, rel: 0.44 },
      6: { type: 'square', mult: 2.8, drop: 0.03, drive: 15, lp: 640, click: 0.1, decay: 0.22, sus: 0.58, rel: 0.18 },
      7: { type: 'sine', mult: 3.0, drop: 0.044, drive: 22, lp: 540, click: 0.14, decay: 0.38, sus: 0.6, rel: 0.34 },
      8: { type: 'sine', mult: 4.5, drop: 0.036, drive: 74, lp: 1450, click: 0.28, decay: 0.42, sus: 0.72, rel: 0.34 }, // Phonk distorted 808
      9: { type: 'sine', mult: 4.0, drop: 0.038, drive: 48, lp: 920, click: 0.22, decay: 0.48, sus: 0.74, rel: 0.44 },  // Trap Spinz 808
      10: { type: 'sine', mult: 2.2, drop: 0.058, drive: 8, lp: 320, click: 0.0, decay: 0.56, sus: 0.78, rel: 0.62 },  // Ambient clean sub
      11: { type: 'triangle', mult: 4.2, drop: 0.032, drive: 62, lp: 1200, click: 0.24, decay: 0.3, sus: 0.64, rel: 0.24 }, // Acid 808
      12: { type: 'sine', mult: 2.5, drop: 0.046, drive: 12, lp: 380, click: 0.06, decay: 0.34, sus: 0.44, rel: 0.28 }, // Warm jazz sub
      13: { type: 'sine', mult: 3.6, drop: 0.032, drive: 28, lp: 680, click: 0.16, decay: 0.28, sus: 0.52, rel: 0.24 }  // Tight pluck 808
    };
    const pr = profiles[kit] || profiles[2];
    const outG = ctx.createGain();
    outG.gain.value = 1;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(Math.max(120, Math.min(ctx.sampleRate * 0.45, pr.lp)), when);
    flt.Q.setValueAtTime(1.1, when);
    connectWithOptionalDrive(ctx, outG, flt, pr.drive);
    flt.connect(dest);

    const osc = ctx.createOscillator();
    osc.type = pr.type;
    osc.frequency.setValueAtTime(Math.max(24, freq * pr.mult), when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq), when + pr.drop);

    const g = ctx.createGain();
    const peak = Math.max(0.0002, (kit === 6 ? 0.42 : 0.86) * v);
    const susLvl = Math.max(0.0002, peak * pr.sus);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.004);
    g.gain.exponentialRampToValueAtTime(susLvl, when + pr.decay);
    osc.connect(g);
    g.connect(outG);
    osc.start(when);

    if (pr.click > 0) {
      noiseBurst(ctx, outG, when, { dur: 0.016, gain: pr.click * v, type: 'bandpass', freq: 1400, q: 1.4 });
    }

    if (holdSec != null) {
      const rStart = when + Math.max(0.08, holdSec);
      const rEnd = rStart + pr.rel;
      g.gain.setValueAtTime(susLvl, rStart);
      g.gain.exponentialRampToValueAtTime(0.0001, rEnd);
      try { osc.stop(rEnd + 0.03); } catch {}
      return [() => {}];
    }

    const maxEnd = when + 8.0;
    g.gain.setValueAtTime(susLvl, maxEnd);
    g.gain.exponentialRampToValueAtTime(0.0001, maxEnd + pr.rel);
    try { osc.stop(maxEnd + pr.rel + 0.03); } catch {}
    rels.push((relTime) => {
      const now = Math.max(when + 0.08, relTime != null ? relTime : ctx.currentTime);
      const rEnd = now + pr.rel;
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(Math.max(0.0002, susLvl), now);
        g.gain.exponentialRampToValueAtTime(0.0001, rEnd);
        osc.stop(rEnd + 0.03);
      } catch {}
    });
    return rels;
  }

  // Custom Synth Maker engine (plays live AND offline WAV identically!)
  function startCustomSynthVoice(ctx, dest, rawPatch, freq, when, v = 1, holdSec = null) {
    const p = typeof DATA !== 'undefined' && DATA.normalizeSynthPatch
      ? DATA.normalizeSynthPatch(rawPatch)
      : rawPatch;
    const f = Math.max(20, freq);
    const att = Math.max(0.001, (p.attack || 8) / 1000);
    const dec = Math.max(0.02, (p.decay || 200) / 1000);
    const sus = Math.max(0.001, Math.min(1, (p.sustain ?? 50) / 100));
    const rel = Math.max(0.02, (p.release || 220) / 1000);

    const mix = ctx.createGain();
    mix.gain.value = 1;
    const stops = [];

    // Osc 1
    const osc1 = ctx.createOscillator();
    osc1.type = p.osc1Type || 'sawtooth';
    if (p.pitchDrop > 0) {
      osc1.frequency.setValueAtTime(Math.max(24, f * (1 + p.pitchDrop / 22)), when);
      osc1.frequency.exponentialRampToValueAtTime(f, when + 0.045);
    } else {
      osc1.frequency.setValueAtTime(f, when);
    }
    const g1 = ctx.createGain();
    g1.gain.value = p.osc1Type === 'sawtooth' || p.osc1Type === 'square' ? 0.34 : 0.56;
    osc1.connect(g1);
    g1.connect(mix);
    osc1.start(when);
    stops.push(osc1);

    // Optional FM modulator into Osc 1
    if (p.fmAmount > 0) {
      const mod = ctx.createOscillator();
      mod.type = 'sine';
      mod.frequency.setValueAtTime(Math.max(20, f * (p.fmRatio || 2)), when);
      const fmG = ctx.createGain();
      const depth = Math.max(1, f * (p.fmAmount / 100) * 2.4);
      fmG.gain.setValueAtTime(depth, when);
      fmG.gain.exponentialRampToValueAtTime(Math.max(1, depth * 0.16), when + Math.max(0.04, dec));
      mod.connect(fmG);
      fmG.connect(osc1.frequency);
      mod.start(when);
      stops.push(mod);
    }

    // Optional Osc 2
    let osc2 = null;
    if (p.osc2Mix > 0) {
      osc2 = ctx.createOscillator();
      osc2.type = p.osc2Type || 'triangle';
      const f2 = Math.max(20, f * Math.pow(2, p.osc2Oct || 0));
      if (p.pitchDrop > 0) {
        osc2.frequency.setValueAtTime(Math.max(24, f2 * (1 + p.pitchDrop / 22)), when);
        osc2.frequency.exponentialRampToValueAtTime(f2, when + 0.045);
      } else {
        osc2.frequency.setValueAtTime(f2, when);
      }
      osc2.detune.setValueAtTime(p.osc2Detune || 0, when);
      const g2 = ctx.createGain();
      const base2 = p.osc2Type === 'sawtooth' || p.osc2Type === 'square' ? 0.32 : 0.52;
      g2.gain.value = base2 * (p.osc2Mix / 100);
      osc2.connect(g2);
      g2.connect(mix);
      osc2.start(when);
      stops.push(osc2);
    }

    // Optional Sub Osc
    if (p.subMix > 0) {
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      const sf = Math.max(20, f * 0.5);
      if (p.pitchDrop > 0) {
        sub.frequency.setValueAtTime(Math.max(24, sf * (1 + p.pitchDrop / 22)), when);
        sub.frequency.exponentialRampToValueAtTime(sf, when + 0.045);
      } else {
        sub.frequency.setValueAtTime(sf, when);
      }
      const gs = ctx.createGain();
      gs.gain.value = 0.52 * (p.subMix / 100);
      sub.connect(gs);
      gs.connect(mix);
      sub.start(when);
      stops.push(sub);
    }

    // Optional Noise
    if (p.noiseMix > 0) {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = getNoise(ctx);
      nSrc.loop = true;
      const nFlt = ctx.createBiquadFilter();
      nFlt.type = 'bandpass';
      nFlt.frequency.setValueAtTime(Math.min(8000, f * 3), when);
      nFlt.Q.setValueAtTime(0.9, when);
      const gn = ctx.createGain();
      gn.gain.value = 0.35 * (p.noiseMix / 100);
      nSrc.connect(nFlt);
      nFlt.connect(gn);
      gn.connect(mix);
      nSrc.start(when);
      stops.push(nSrc);
    }

    // Optional Vibrato LFO
    if (p.vibrato > 0) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.5;
      const lfoG = ctx.createGain();
      lfoG.gain.value = p.vibrato * 0.45; // cents
      lfo.connect(lfoG);
      lfoG.connect(osc1.detune);
      if (osc2) lfoG.connect(osc2.detune);
      lfo.start(when);
      stops.push(lfo);
    }

    // Filter with envelope
    const flt = ctx.createBiquadFilter();
    flt.type = p.filterType || 'lowpass';
    const maxHz = ctx.sampleRate * 0.46;
    const baseCut = Math.max(80, Math.min(maxHz, p.cutoff || 2400));
    flt.Q.setValueAtTime(Math.max(0.5, Math.min(18, p.resonance || 1)), when);
    if (p.filterEnv) {
      const envMult = p.filterEnv > 0 ? (1 + (p.filterEnv / 100) * 4.5) : Math.max(0.18, 1 + (p.filterEnv / 100) * 0.8);
      const startCut = Math.max(80, Math.min(maxHz, baseCut * envMult));
      flt.frequency.setValueAtTime(startCut, when);
      flt.frequency.exponentialRampToValueAtTime(baseCut, when + att + dec);
    } else {
      flt.frequency.setValueAtTime(baseCut, when);
    }

    const env = ctx.createGain();
    const peak = Math.max(0.0002, 0.72 * Math.max(0.08, Math.min(1, v)));
    const susLvl = Math.max(0.0002, peak * sus);
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(peak, when + att);
    env.gain.exponentialRampToValueAtTime(susLvl, when + att + dec);

    mix.connect(flt);
    connectWithOptionalDrive(ctx, flt, env, p.drive || 0);
    env.connect(dest);

    const stopAll = (tEnd) => {
      stops.forEach((n) => { try { n.stop(tEnd); } catch {} });
    };

    if (holdSec != null) {
      const rStart = when + Math.max(att + 0.02, holdSec);
      const rEnd = rStart + rel;
      env.gain.setValueAtTime(susLvl, rStart);
      env.gain.exponentialRampToValueAtTime(0.0001, rEnd);
      stopAll(rEnd + 0.04);
      return makeHandle([]);
    }

    const maxEnd = when + 8.0;
    env.gain.setValueAtTime(susLvl, maxEnd);
    env.gain.exponentialRampToValueAtTime(0.0001, maxEnd + rel);
    stopAll(maxEnd + rel + 0.04);

    return makeHandle([
      (relTime) => {
        const now = Math.max(when + Math.min(att + 0.03, 0.08), relTime != null ? relTime : ctx.currentTime);
        const rEnd = now + rel;
        try {
          env.gain.cancelScheduledValues(now);
          env.gain.setValueAtTime(Math.max(0.0002, susLvl), now);
          env.gain.exponentialRampToValueAtTime(0.0001, rEnd);
        } catch {}
        stopAll(rEnd + 0.04);
      }
    ]);
  }

  // Schedule one beat-synced slice of a real loop phrase (0..15)
  function scheduleLoopBeat(ctx, dest, kit, pad, when, vel, beatSec, beatIdx, scaleIndex, octaveShift = 0) {
    const v = Math.max(0.08, Math.min(1, vel));
    const b = beatIdx % 4;
    const freqFor = (deg, bank) => (typeof SCALES !== 'undefined' ? SCALES.getFreq(scaleIndex, bank, deg, octaveShift) : (bank === 1 ? BASS_FREQS[deg % 16] : MELODY_FREQS[deg % 16]));
    const chordFor = (deg) => (typeof SCALES !== 'undefined' ? SCALES.getChordFreqs(scaleIndex, 2, deg, octaveShift) : [261.63, 311.13, 392]);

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

  function startLoopVoice(ctx, dest, kit, pad, when, vel, bpm, scaleIndex, holdSec, octaveShift = 0) {
    const beatSec = 60 / Math.max(50, Math.min(200, bpm || 96));
    if (holdSec != null) {
      const totalBeats = Math.max(1, Math.ceil(holdSec / beatSec));
      for (let i = 0; i < totalBeats; i++) {
        const t = when + i * beatSec;
        if (t >= when + holdSec - 0.01) break;
        scheduleLoopBeat(ctx, dest, kit, pad, t, vel, beatSec, i, scaleIndex, octaveShift);
      }
      return makeHandle([]);
    }

    // Live continuous loop until release()
    const loopGain = ctx.createGain();
    loopGain.gain.value = 1;
    loopGain.connect(dest);

    let beatIdx = 0;
    let alive = true;
    scheduleLoopBeat(ctx, loopGain, kit, pad, when, vel, beatSec, beatIdx++, scaleIndex, octaveShift);
    const timer = setInterval(() => {
      if (!alive) return;
      scheduleLoopBeat(ctx, loopGain, kit, pad, ctx.currentTime + 0.02, vel, beatSec, beatIdx++, scaleIndex, octaveShift);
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

  function startSustainedVoice(ctx, dest, kitIndex, bankIndex, padIndex, when, velocity = 1, bpm = 96, scaleIndex = 0, chordMode = false, holdSec = null, octaveShift = 0, synthPatch = null) {
    const maxKit = typeof DATA !== 'undefined' ? DATA.KITS.length - 1 : 13;
    const maxBank = typeof DATA !== 'undefined' ? DATA.BANKS.length - 1 : 6;
    const kit = Math.max(0, Math.min(maxKit, kitIndex | 0));
    const bank = Math.max(0, Math.min(maxBank, bankIndex | 0));
    const pad = Math.max(0, Math.min(15, padIndex | 0));
    const t = typeof when === 'number' && Number.isFinite(when) ? when : ctx.currentTime;
    const v = Math.max(0.08, Math.min(1, velocity));

    if (bank === 0) return triggerDrum(ctx, dest, kit, pad, t, v, holdSec);
    if (bank === 3) return startLoopVoice(ctx, dest, kit, pad, t, v, bpm, scaleIndex, holdSec, octaveShift);

    // 808 (bank 5) stays monophonic so low sub-bass never muddies in chord mode
    const useChord = chordMode && bank !== 5;
    const freqs = typeof SCALES !== 'undefined'
      ? (useChord ? SCALES.getChordFreqs(scaleIndex, bank, pad, octaveShift) : [SCALES.getFreq(scaleIndex, bank, pad, octaveShift)])
      : [((bank === 1 || bank === 5) ? BASS_FREQS : MELODY_FREQS)[pad % 16]];
    const gainScale = freqs.length > 1 ? 0.56 : 1;
    const rels = [];
    if (bank === 6) {
      const patch = synthPatch || (typeof DATA !== 'undefined' ? DATA.SYNTH_PRESETS[0] : null);
      freqs.forEach((f) => {
        const h = startCustomSynthVoice(ctx, dest, patch, f, t, v * gainScale, holdSec);
        rels.push((rt) => h.release(rt));
      });
      return makeHandle(rels);
    }
    freqs.forEach((f) => {
      let sub;
      if (bank === 1) sub = startBassVoice(ctx, dest, kit, f, t, v * gainScale, holdSec);
      else if (bank === 4) sub = startBellVoice(ctx, dest, kit, f, t, v * gainScale, holdSec);
      else if (bank === 5) sub = start808Voice(ctx, dest, kit, f, t, v * gainScale, holdSec);
      else sub = startMelodyVoice(ctx, dest, kit, f, t, v * gainScale, holdSec);
      rels.push(...sub);
    });
    return makeHandle(rels);
  }

  function triggerBuiltIn(ctx, dest, kitIndex, bankIndex, padIndex, when, velocity = 1, bpm = 96, scaleIndex = 0, chordMode = false, holdSec = null, octaveShift = 0, synthPatch = null) {
    const defaultDur = bankIndex === 3
      ? (60 / Math.max(50, bpm || 96)) * 2
      : bankIndex === 5
        ? 0.62
        : bankIndex === 4
          ? 0.55
          : bankIndex === 6
            ? 0.36
            : 0.3;
    const dur = holdSec != null ? holdSec : defaultDur;
    return startSustainedVoice(ctx, dest, kitIndex, bankIndex, padIndex, when, velocity, bpm, scaleIndex, chordMode, dur, octaveShift, synthPatch);
  }

  return { startSustainedVoice, triggerBuiltIn, startCustomSynthVoice };
})();
