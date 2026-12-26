/* Unified 12-effect DSP chain builder (shared by live AudioContext & OfflineAudioContext WAV export) */
const EFFECTS = (() => {
  const irCache = new WeakMap();
  const driveCache = new Map();
  const crushCache = new Map();

  function getHallIR(ctx) {
    let ir = irCache.get(ctx);
    if (ir) return ir;
    const dur = 2.2;
    const len = Math.floor(ctx.sampleRate * dur);
    ir = ctx.createBuffer(2, len, ctx.sampleRate);
    let seed = 0x5f3759df;
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        const white = ((seed >>> 0) / 0xffffffff) * 2 - 1;
        const env = Math.pow(1 - i / len, 2.8);
        data[i] = white * env * (i < 60 ? i / 60 : 1);
      }
    }
    irCache.set(ctx, ir);
    return ir;
  }

  function getDriveCurve(amount01) {
    const bucket = Math.round(amount01 * 20);
    if (driveCache.has(bucket)) return driveCache.get(bucket);
    const k = 1 + (bucket / 20) * 32;
    const n = 512;
    const curve = new Float32Array(n);
    const norm = Math.tanh(k);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.tanh(k * x) / norm;
    }
    driveCache.set(bucket, curve);
    return curve;
  }

  function getTapeCurve(amount01) {
    const bucket = Math.round(amount01 * 20);
    if (crushCache.has(bucket)) return crushCache.get(bucket);
    const levels = Math.max(4, Math.round(64 - (bucket / 20) * 52));
    const n = 512;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.round(x * levels) / levels;
    }
    crushCache.set(bucket, curve);
    return curve;
  }

  function buildChain(ctx, inputNode, outputNode, chainItems, bypassed, bpm = 96, isLive = true) {
    const nodes = [];
    const updates = [];
    const oscs = [];
    const keep = (n) => {
      nodes.push(n);
      return n;
    };
    const setParam = (param, val) => {
      if (isLive) param.setTargetAtTime(val, ctx.currentTime, 0.01);
      else param.value = val;
    };

    let tail = inputNode;
    if (!bypassed && Array.isArray(chainItems)) {
      chainItems.forEach((item) => {
        const id = item[0];
        const on = item[2];
        if (!on) return;
        const getAmt = () => Math.max(0, Math.min(1, (item[1] || 0) / 100));

        if (id === 0 || id === 2) {
          // 0: Oda Yankısı, 2: Ritmik Tekrar
          const out = keep(ctx.createGain());
          const wet = keep(ctx.createGain());
          tail.connect(out);
          wet.connect(out);
          const beatSec = 60 / Math.max(50, Math.min(200, bpm));
          const times = id === 0 ? [0.018, 0.029, 0.043, 0.061, 0.089, 0.131] : [0.5, 1, 1.5].map((m) => m * beatSec);
          times.forEach((t, j) => {
            const dl = keep(ctx.createDelay(2.5));
            const lvl = keep(ctx.createGain());
            dl.delayTime.value = Math.min(2.4, t);
            lvl.gain.value = id === 0 ? 0.34 * Math.pow(0.78, j) : 0.6 * Math.pow(0.54, j);
            tail.connect(dl);
            dl.connect(lvl);
            lvl.connect(wet);
          });
          wet.gain.value = getAmt();
          updates.push(() => setParam(wet.gain, getAmt()));
          tail = out;
        } else if (id === 1) {
          // Filtre (lowpass)
          const f = keep(ctx.createBiquadFilter());
          f.type = 'lowpass';
          f.Q.value = 0.7;
          const apply = () => setParam(f.frequency, Math.min(ctx.sampleRate * 0.48, 20000 * Math.pow(0.012, getAmt())));
          f.frequency.value = Math.min(ctx.sampleRate * 0.48, 20000 * Math.pow(0.012, getAmt()));
          updates.push(apply);
          tail.connect(f);
          tail = f;
        } else if (id === 3 || id === 4) {
          // 3: Bas (lowshelf), 4: Tiz (highshelf)
          const f = keep(ctx.createBiquadFilter());
          f.type = id === 3 ? 'lowshelf' : 'highshelf';
          f.frequency.value = id === 3 ? 165 : 3800;
          f.gain.value = getAmt() * 12;
          updates.push(() => setParam(f.gain, getAmt() * 12));
          tail.connect(f);
          tail = f;
        } else if (id === 5) {
          // Radyo (highpass + gentle lowpass)
          const hp = keep(ctx.createBiquadFilter());
          hp.type = 'highpass';
          hp.Q.value = 0.9;
          hp.frequency.value = 40 + getAmt() * 1250;
          const lp = keep(ctx.createBiquadFilter());
          lp.type = 'lowpass';
          lp.frequency.value = 19000 - getAmt() * 15000;
          updates.push(() => {
            setParam(hp.frequency, 40 + getAmt() * 1250);
            setParam(lp.frequency, 19000 - getAmt() * 15000);
          });
          tail.connect(hp);
          hp.connect(lp);
          tail = lp;
        } else if (id === 6) {
          // Salon Yankısı (ConvolverNode)
          const out = keep(ctx.createGain());
          const dry = keep(ctx.createGain());
          const wet = keep(ctx.createGain());
          const conv = keep(ctx.createConvolver());
          conv.buffer = getHallIR(ctx);
          const apply = () => {
            const a = getAmt();
            setParam(wet.gain, a * 0.85);
            setParam(dry.gain, 1 - a * 0.25);
          };
          wet.gain.value = getAmt() * 0.85;
          dry.gain.value = 1 - getAmt() * 0.25;
          tail.connect(dry);
          dry.connect(out);
          tail.connect(conv);
          conv.connect(wet);
          wet.connect(out);
          updates.push(apply);
          tail = out;
        } else if (id === 7) {
          // Sağ-Sol Tekrar (Stereo ping-pong delay)
          const out = keep(ctx.createGain());
          const wet = keep(ctx.createGain());
          const dlL = keep(ctx.createDelay(2.5));
          const dlR = keep(ctx.createDelay(2.5));
          const fbL = keep(ctx.createGain());
          const fbR = keep(ctx.createGain());
          const merger = keep(ctx.createChannelMerger(2));
          const beatSec = Math.min(1.1, (60 / Math.max(50, Math.min(200, bpm))) * 0.75);
          dlL.delayTime.value = beatSec;
          dlR.delayTime.value = beatSec;
          fbL.gain.value = 0.42;
          fbR.gain.value = 0.42;
          tail.connect(out);
          tail.connect(dlL);
          dlL.connect(fbL);
          fbL.connect(dlR);
          dlR.connect(fbR);
          fbR.connect(dlL);
          dlL.connect(merger, 0, 0);
          dlR.connect(merger, 0, 1);
          merger.connect(wet);
          wet.connect(out);
          wet.gain.value = getAmt() * 0.9;
          updates.push(() => {
            const a = getAmt();
            setParam(wet.gain, a * 0.9);
            setParam(fbL.gain, 0.25 + a * 0.4);
            setParam(fbR.gain, 0.25 + a * 0.4);
          });
          tail = out;
        } else if (id === 8) {
          // Doygunluk (WaveShaper overdrive)
          const out = keep(ctx.createGain());
          const dry = keep(ctx.createGain());
          const wet = keep(ctx.createGain());
          const ws = keep(ctx.createWaveShaper());
          ws.oversample = '2x';
          ws.curve = getDriveCurve(getAmt());
          const apply = () => {
            const a = getAmt();
            ws.curve = getDriveCurve(a);
            setParam(wet.gain, a * 0.75);
            setParam(dry.gain, 1 - a * 0.35);
          };
          wet.gain.value = getAmt() * 0.75;
          dry.gain.value = 1 - getAmt() * 0.35;
          tail.connect(dry);
          dry.connect(out);
          tail.connect(ws);
          ws.connect(wet);
          wet.connect(out);
          updates.push(apply);
          tail = out;
        } else if (id === 9) {
          // Eski Kaset (Lo-fi quantize + warm lowpass + subtle wow)
          const ws = keep(ctx.createWaveShaper());
          ws.curve = getTapeCurve(getAmt());
          const lp = keep(ctx.createBiquadFilter());
          lp.type = 'lowpass';
          lp.frequency.value = Math.max(950, 9000 - getAmt() * 7200);
          const dl = keep(ctx.createDelay(0.1));
          dl.delayTime.value = 0.012;
          const lfo = keep(ctx.createOscillator());
          const lfoG = keep(ctx.createGain());
          lfo.frequency.value = 1.8;
          lfoG.gain.value = getAmt() * 0.0028;
          lfo.connect(lfoG);
          lfoG.connect(dl.delayTime);
          lfo.start(isLive ? ctx.currentTime : 0);
          oscs.push(lfo);
          updates.push(() => {
            const a = getAmt();
            ws.curve = getTapeCurve(a);
            setParam(lp.frequency, Math.max(950, 9000 - a * 7200));
            setParam(lfoG.gain, a * 0.0028);
          });
          tail.connect(ws);
          ws.connect(lp);
          lp.connect(dl);
          tail = dl;
        } else if (id === 10) {
          // Chorus (modulated stereo delay)
          const out = keep(ctx.createGain());
          const wet = keep(ctx.createGain());
          const dl = keep(ctx.createDelay(0.1));
          dl.delayTime.value = 0.022;
          const lfo = keep(ctx.createOscillator());
          const lfoG = keep(ctx.createGain());
          lfo.type = 'sine';
          lfo.frequency.value = 0.9;
          lfoG.gain.value = 0.004 + getAmt() * 0.006;
          lfo.connect(lfoG);
          lfoG.connect(dl.delayTime);
          lfo.start(isLive ? ctx.currentTime : 0);
          oscs.push(lfo);
          wet.gain.value = getAmt() * 0.7;
          tail.connect(out);
          tail.connect(dl);
          dl.connect(wet);
          wet.connect(out);
          updates.push(() => {
            const a = getAmt();
            setParam(wet.gain, a * 0.7);
            setParam(lfoG.gain, 0.004 + a * 0.006);
          });
          tail = out;
        } else if (id === 11) {
          // Kompresör
          const comp = keep(ctx.createDynamicsCompressor());
          const makeup = keep(ctx.createGain());
          const apply = () => {
            const a = getAmt();
            comp.threshold.value = -6 - a * 26;
            comp.ratio.value = 2 + a * 10;
            comp.knee.value = 12;
            comp.attack.value = 0.005;
            comp.release.value = 0.14;
            setParam(makeup.gain, 1 + a * 0.45);
          };
          apply();
          tail.connect(comp);
          comp.connect(makeup);
          tail = makeup;
          updates.push(apply);
        }
      });
    }

    tail.connect(outputNode);
    return {
      nodes,
      oscs,
      updates,
      update: () => updates.forEach((fn) => fn()),
      dispose: () => {
        oscs.forEach((o) => {
          try { o.stop(); } catch {}
          try { o.disconnect(); } catch {}
        });
        nodes.forEach((n) => {
          try { n.disconnect(); } catch {}
        });
      }
    };
  }

  return { buildChain };
})();
