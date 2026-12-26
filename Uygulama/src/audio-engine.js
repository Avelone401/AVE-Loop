/* Live Web Audio engine: master bus + limiter + real AnalyserNode meter + per-layer FX + lookahead scheduler */
const AUDIO = (() => {
  let ac = null;
  let masterIn = null;
  let masterOut = null;
  let masterChain = null;
  let xyFilter = null;
  let xyEchoDelay = null;
  let xyEchoFb = null;
  let xyEchoWet = null;
  let stutterGain = null;
  let limiter = null;
  let analyser = null;
  let freqData = null;
  let buses = [];
  let activeSources = new Set();
  let liveVoices = new Set();
  const decodedCache = new Map(); // blobId -> AudioBuffer

  let meterEls = [];
  let clipIndEl = null;
  let meterRaf = 0;
  let peaks = new Array(40).fill(0);
  let lastLevels = new Array(40).fill(0);

  let previewFX = null; // { target: 0..3 | 'master', item: [id, amt, 1], enabled: true }
  let reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function ensureContext() {
    if (!ac) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      ac = new AC();
      masterIn = ac.createGain();
      masterOut = ac.createGain();
      limiter = ac.createDynamicsCompressor();
      limiter.threshold.value = -2;
      limiter.knee.value = 3;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.1;

      analyser = ac.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      freqData = new Uint8Array(analyser.frequencyBinCount);

      xyFilter = ac.createBiquadFilter();
      xyFilter.type = 'lowpass';
      xyFilter.Q.value = 1.0;
      xyFilter.frequency.value = 20000;

      xyEchoDelay = ac.createDelay(1.0);
      xyEchoDelay.delayTime.value = 0.28;
      xyEchoFb = ac.createGain();
      xyEchoFb.gain.value = 0.45;
      xyEchoWet = ac.createGain();
      xyEchoWet.gain.value = 0;

      stutterGain = ac.createGain();
      stutterGain.gain.value = 1;

      masterOut.connect(xyFilter);
      xyFilter.connect(stutterGain);
      xyFilter.connect(xyEchoDelay);
      xyEchoDelay.connect(xyEchoFb);
      xyEchoFb.connect(xyEchoDelay);
      xyEchoDelay.connect(xyEchoWet);
      xyEchoWet.connect(stutterGain);
      stutterGain.connect(limiter);
      limiter.connect(analyser);
      analyser.connect(ac.destination);
      rebuildMasterChain([], 0, 96);
    }
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }
    return ac;
  }

  function getContext() {
    return ac;
  }

  function isReady() {
    return !!ac;
  }

  async function decodeBlob(blobId, bytes) {
    if (decodedCache.has(blobId)) return decodedCache.get(blobId);
    const ctx = ensureContext();
    const copy = bytes instanceof Uint8Array ? bytes.slice().buffer : bytes.slice(0);
    const buf = await ctx.decodeAudioData(copy);
    decodedCache.set(blobId, buf);
    return buf;
  }

  function getDecoded(blobId) {
    return decodedCache.get(blobId) || null;
  }

  function rebuildMasterChain(masterRack, masterBypass, bpm) {
    if (!ac || !masterIn || !masterOut) return;
    masterIn.disconnect();
    if (masterChain) masterChain.dispose();
    const chain = (masterRack || []).slice();
    if (previewFX && previewFX.target === 'master' && previewFX.enabled) {
      chain.push(previewFX.item);
    }
    masterChain = EFFECTS.buildChain(ac, masterIn, masterOut, chain, !!masterBypass, bpm, true);
  }

  function makePanner(ctx, panVal = 0) {
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, (panVal || 0) / 100));
      return p;
    }
    return ctx.createGain();
  }

  function disposeBus(bus) {
    if (!bus) return;
    try { bus.input.disconnect(); } catch {}
    try { bus.out.disconnect(); } catch {}
    try { bus.pan.disconnect(); } catch {}
    try { bus.chain?.dispose?.(); } catch {}
  }

  function rebuildLayerBus(i, scene, bpm) {
    if (!ac || !masterIn) return;
    const ly = scene.layers?.[i];
    if (!ly) return;
    let bus = buses[i];
    if (!bus) {
      bus = { input: ac.createGain(), out: ac.createGain(), pan: makePanner(ac, ly.pan || 0), chain: null };
      buses[i] = bus;
    }
    bus.input.disconnect();
    bus.out.disconnect();
    try { bus.pan.disconnect(); } catch {}
    if (bus.chain) bus.chain.dispose();

    const chain = (ly.rack || []).slice();
    if (previewFX && previewFX.target === i && previewFX.enabled) {
      chain.push(previewFX.item);
    }
    bus.chain = EFFECTS.buildChain(ac, bus.input, bus.out, chain, !!ly.bypass, bpm, true);
    bus.out.connect(bus.pan);
    bus.pan.connect(masterIn);
    bus.out.gain.value = ly.muted ? 0 : ((ly.vol ?? 76) / 120);
    if (bus.pan.pan) bus.pan.pan.value = Math.max(-1, Math.min(1, (ly.pan || 0) / 100));
  }

  function rebuildAll(doc) {
    if (!ac) return;
    const sc = doc.scenes[doc.currentScene] || doc.scenes[0];
    const len = sc.layers.length;
    for (let i = 0; i < len; i++) rebuildLayerBus(i, sc, doc.bpm);
    while (buses.length > len) disposeBus(buses.pop());
    rebuildMasterChain(doc.masterRack, doc.masterBypass, doc.bpm);
  }

  function updateLayerLevel(i, scene) {
    const ly = scene.layers?.[i];
    if (!ac || !buses[i] || !ly) return;
    buses[i].out.gain.setTargetAtTime(ly.muted ? 0 : ((ly.vol ?? 76) / 120), ac.currentTime, 0.008);
    if (buses[i].pan?.pan) {
      buses[i].pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, (ly.pan || 0) / 100)), ac.currentTime, 0.008);
    }
    if (buses[i].chain) buses[i].chain.update();
  }

  function updateMasterLevel() {
    if (masterChain) masterChain.update();
  }

  function setPreviewFX(nextPreview, doc) {
    previewFX = nextPreview;
    if (ac && doc) rebuildAll(doc);
  }

  function stopAllSounds() {
    for (const v of liveVoices) {
      try { v.release(); } catch {}
    }
    liveVoices.clear();
    for (const src of activeSources) {
      try { src.stop(); } catch {}
      try { src.disconnect(); } catch {}
    }
    activeSources.clear();
  }

  const effKit = (doc, ly) => (ly?.kit !== null && ly?.kit !== undefined ? ly.kit : (doc.kit || 0));
  const effScale = (doc, ly) => (ly?.scale !== null && ly?.scale !== undefined ? ly.scale : (doc.scale || 0));
  const effOct = (doc, ly) => (ly?.octave !== null && ly?.octave !== undefined ? ly.octave : (doc.octave || 0));

  function startPadVoice({ doc, scene, layerIndex, soundBank, bank, pad, velocity = 1, ignoreMute = false, sustain = false, synthId = null, synthPatch = null, onEnded }) {
    const li = layerIndex != null ? layerIndex : (bank ?? 0);
    const sb = soundBank != null ? soundBank : (bank ?? 0);
    const ly = scene.layers?.[li];
    if (!ly || (!ignoreMute && ly.muted)) return { release() {} };
    const ctx = ensureContext();
    if (!buses[li]) rebuildLayerBus(li, scene, doc.bpm);
    const clipMeta = doc.clips?.[DATA.slotKey(sb, pad)];
    if (clipMeta && decodedCache.has(clipMeta.blobId)) {
      const buf = decodedCache.get(clipMeta.blobId);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = Math.max(0.08, Math.min(1, velocity));
      src.connect(g);
      g.connect(buses[li].input);
      let released = false;
      const handle = {
        release(heldMs = 0) {
          if (released) return;
          released = true;
          liveVoices.delete(handle);
          // Only cut early when sustain mode is enabled and user intentionally held & released (>= 60ms)
          if (sustain && heldMs >= 60) {
            const now = ctx.currentTime;
            try {
              g.gain.setValueAtTime(g.gain.value, now);
              g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
              src.stop(now + 0.05);
            } catch {}
          }
        }
      };
      src.onended = () => {
        activeSources.delete(src);
        liveVoices.delete(handle);
        try { src.disconnect(); g.disconnect(); } catch {}
        if (onEnded && !activeSources.size) onEnded();
      };
      const start = Math.max(0, Math.min(buf.duration - 0.01, clipMeta.start || 0));
      const dur = Math.max(0.01, Math.min(buf.duration - start, (clipMeta.end || buf.duration) - start));
      src.start(ctx.currentTime, start, dur);
      activeSources.add(src);
      liveVoices.add(handle);
      startMeterLoop();
      return handle;
    }
    const kit = effKit(doc, ly);
    const scIdx = effScale(doc, ly);
    const oct = effOct(doc, ly);
    const patch = synthPatch || (sb === 6 ? DATA.getSynthPatch(doc, synthId || doc.activeSynthId) : null);
    if (!sustain) {
      // Natural one-shot decay (default): does not hold infinitely when key is held down
      KITS.triggerBuiltIn(ctx, buses[li].input, kit, sb, pad, ctx.currentTime, velocity, doc.bpm, scIdx, !!doc.chordMode, null, oct, patch);
      startMeterLoop();
      return { release() {} };
    }
    const rawHandle = KITS.startSustainedVoice(ctx, buses[li].input, kit, sb, pad, ctx.currentTime, velocity, doc.bpm, scIdx, !!doc.chordMode, null, oct, patch);
    const wrapped = {
      release(heldMs = 0) {
        liveVoices.delete(wrapped);
        rawHandle?.release(ctx.currentTime + (heldMs < 60 && sb !== 3 ? 0.14 : 0));
        if (onEnded) setTimeout(() => { if (!liveVoices.size && !activeSources.size) onEnded(); }, 180);
      }
    };
    liveVoices.add(wrapped);
    startMeterLoop();
    return wrapped;
  }

  function triggerPad({ doc, scene, layerIndex, soundBank, bank, pad, delaySec = 0, velocity = 1, holdSec = null, ignoreMute = false, synthId = null, synthPatch = null, onEnded }) {
    const li = layerIndex != null ? layerIndex : (bank ?? 0);
    const sb = soundBank != null ? soundBank : (bank ?? 0);
    const ly = scene.layers?.[li];
    if (!ly || (!ignoreMute && ly.muted)) return;
    const ctx = ensureContext();
    if (!buses[li]) rebuildLayerBus(li, scene, doc.bpm);
    const when = ctx.currentTime + Math.max(0, delaySec);
    const clipMeta = doc.clips?.[DATA.slotKey(sb, pad)];
    if (clipMeta && decodedCache.has(clipMeta.blobId)) {
      const buf = decodedCache.get(clipMeta.blobId);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = Math.max(0.08, Math.min(1, velocity));
      src.connect(g);
      g.connect(buses[li].input);
      src.onended = () => {
        activeSources.delete(src);
        try { src.disconnect(); g.disconnect(); } catch {}
        if (onEnded && !activeSources.size) onEnded();
      };
      const start = Math.max(0, Math.min(buf.duration - 0.01, clipMeta.start || 0));
      const fullDur = Math.max(0.01, Math.min(buf.duration - start, (clipMeta.end || buf.duration) - start));
      const dur = holdSec != null ? Math.min(fullDur, Math.max(0.05, holdSec)) : fullDur;
      src.start(when, start, dur);
      activeSources.add(src);
      startMeterLoop();
      return;
    }
    const patch = synthPatch || (sb === 6 ? DATA.getSynthPatch(doc, synthId || doc.activeSynthId) : null);
    KITS.triggerBuiltIn(ctx, buses[li].input, effKit(doc, ly), sb, pad, when, velocity, doc.bpm, effScale(doc, ly), !!doc.chordMode, holdSec, effOct(doc, ly), patch);
    startMeterLoop();
  }

  function auditionSynthPatch({ doc, scene, layerIndex = 0, patch, freqs = [261.63], holdSec = 0.42 }) {
    const li = Math.max(0, Math.min((scene?.layers?.length || 1) - 1, layerIndex | 0));
    const ctx = ensureContext();
    if (!buses[li]) rebuildLayerBus(li, scene, doc.bpm);
    const list = Array.isArray(freqs) && freqs.length ? freqs : [261.63];
    const vel = list.length > 1 ? 0.56 : 0.92;
    list.forEach((f) => {
      KITS.startCustomSynthVoice(ctx, buses[li].input, patch, f, ctx.currentTime, vel, holdSec);
    });
    startMeterLoop();
  }

  function triggerAudioLayer({ doc, scene, layerIndex, delaySec = 0, ignoreMute = false, maxDurSec = null }) {
    const ly = scene.layers?.[layerIndex];
    if (!ly || !ly.audioClip?.blobId || (!ignoreMute && ly.muted)) return;
    const buf = decodedCache.get(ly.audioClip.blobId);
    if (!buf) return;
    const ctx = ensureContext();
    if (!buses[layerIndex]) rebuildLayerBus(layerIndex, scene, doc.bpm);
    const when = ctx.currentTime + Math.max(0, delaySec);
    const start = Math.max(0, Math.min(buf.duration - 0.01, ly.audioClip.start || 0));
    const fullDur = Math.max(0.02, Math.min(buf.duration - start, (ly.audioClip.end || buf.duration) - start));
    const dur = maxDurSec != null ? Math.min(fullDur, Math.max(0.02, maxDurSec)) : fullDur;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(buses[layerIndex].input);
    src.onended = () => {
      activeSources.delete(src);
      try { src.disconnect(); } catch {}
    };
    src.start(when, start, dur);
    activeSources.add(src);
    startMeterLoop();
  }

  function playMetronomeClick(accent = false, delaySec = 0) {
    const ctx = ensureContext();
    const when = ctx.currentTime + Math.max(0, delaySec);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1180 : 780, when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(accent ? 0.24 : 0.14, when + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.055);
    osc.connect(g);
    g.connect(ctx.destination); // bypasses FX & never enters WAV export
    osc.start(when);
    osc.stop(when + 0.065);
  }

  function setLiveXY(x, y, active) {
    if (!ac || !xyFilter || !xyEchoWet) return;
    if (!active) {
      xyFilter.frequency.setTargetAtTime(20000, ac.currentTime, 0.03);
      xyEchoWet.gain.setTargetAtTime(0, ac.currentTime, 0.04);
      return;
    }
    const freq = Math.max(280, Math.min(20000, 320 * Math.pow(62.5, x)));
    xyFilter.frequency.setTargetAtTime(freq, ac.currentTime, 0.015);
    xyEchoWet.gain.setTargetAtTime(Math.max(0, Math.min(0.75, y * 0.75)), ac.currentTime, 0.02);
  }

  function setMomentaryMuffle(on) {
    if (!ac || !xyFilter) return;
    xyFilter.frequency.setTargetAtTime(on ? 520 : 20000, ac.currentTime, 0.015);
  }

  function setStutterGain(val, freqOverride) {
    if (!ac || !stutterGain) return;
    stutterGain.gain.setTargetAtTime(Math.max(0.04, Math.min(1, val)), ac.currentTime, 0.008);
    if (freqOverride != null && xyFilter) {
      xyFilter.frequency.setTargetAtTime(freqOverride, ac.currentTime, 0.02);
    }
  }

  function auditionRawBuffer(buf, start, end, bank, doc, scene, onEnded) {
    const ctx = ensureContext();
    if (!buses[bank]) rebuildLayerBus(bank, scene, doc.bpm);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(buses[bank].input);
    src.onended = () => {
      activeSources.delete(src);
      try { src.disconnect(); } catch {}
      if (onEnded && !activeSources.size) onEnded();
    };
    const s = Math.max(0, Math.min(buf.duration - 0.01, start));
    const d = Math.max(0.01, Math.min(buf.duration - s, end - s));
    src.start(ctx.currentTime, s, d);
    activeSources.add(src);
    startMeterLoop();
  }

  function bindMeter(containerEl, clipEl) {
    meterEls = [];
    clipIndEl = clipEl || null;
    containerEl.replaceChildren();
    for (let i = 0; i < 40; i++) {
      const bar = document.createElement('i');
      bar.style.height = '0%';
      bar.style.visibility = 'hidden';
      containerEl.append(bar);
      meterEls.push(bar);
    }
  }

  function getMeterSnapshot() {
    if (!analyser || !freqData) return { max: 0, activeBars: 0 };
    analyser.getByteFrequencyData(freqData);
    let max = 0;
    for (let i = 0; i < freqData.length; i++) if (freqData[i] > max) max = freqData[i];
    const activeBars = meterEls.filter((el) => el.style.visibility === 'visible' && parseFloat(el.style.height) > 2).length;
    return { max, activeBars };
  }

  function startMeterLoop() {
    if (meterRaf || !meterEls.length) return;
    const step = () => {
      if (!analyser || !freqData) {
        meterRaf = 0;
        return;
      }
      analyser.getByteFrequencyData(freqData);
      const binCount = freqData.length;
      let peakAll = 0;
      for (let i = 0; i < 40; i++) {
        // Log-ish frequency mapping for pleasant visual spread
        const f0 = Math.floor(Math.pow(i / 40, 1.55) * (binCount - 2));
        const f1 = Math.max(f0 + 1, Math.floor(Math.pow((i + 1) / 40, 1.55) * (binCount - 1)));
        let sum = 0;
        for (let b = f0; b < f1; b++) sum += freqData[b];
        const raw = (sum / Math.max(1, f1 - f0)) / 255;
        const pct = Math.min(96, Math.round(raw * 112));
        if (pct > peakAll) peakAll = pct;
        if (reducedMotion.matches) {
          lastLevels[i] = pct;
          peaks[i] = pct;
        } else {
          lastLevels[i] = pct > lastLevels[i] ? pct : Math.max(0, lastLevels[i] - 5);
          peaks[i] = Math.max(lastLevels[i], peaks[i] - 1.5);
        }
        const bar = meterEls[i];
        bar.style.height = `${Math.round(lastLevels[i])}%`;
        bar.style.visibility = lastLevels[i] > 1 ? 'visible' : 'hidden';
      }
      if (clipIndEl) {
        clipIndEl.classList.toggle('hot', peakAll >= 90);
      }
      // Keep running while sound energy exists or active sources/playback
      const anyVisible = lastLevels.some((v) => v > 1);
      if (anyVisible || activeSources.size > 0 || (ac && ac.state === 'running')) {
        meterRaf = requestAnimationFrame(step);
      } else {
        meterRaf = 0;
      }
    };
    meterRaf = requestAnimationFrame(step);
  }

  return {
    ensureContext,
    getContext,
    isReady,
    decodeBlob,
    getDecoded,
    rebuildMasterChain,
    rebuildLayerBus,
    rebuildAll,
    updateLayerLevel,
    updateMasterLevel,
    setPreviewFX,
    stopAllSounds,
    startPadVoice,
    triggerPad,
    auditionSynthPatch,
    triggerAudioLayer,
    auditionRawBuffer,
    playMetronomeClick,
    setLiveXY,
    setMomentaryMuffle,
    setStutterGain,
    bindMeter,
    getMeterSnapshot,
    startMeterLoop
  };
})();
