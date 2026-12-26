/* Multi-layer per-key audio router + independent per-channel mixer & OfflineAudioContext WAV renderer */
const SERBEST_FX = [
  { id: 0, name: 'Yankı', def: 28 },
  { id: 1, name: 'Filtre', def: 45 },
  { id: 2, name: 'Tekrar', def: 32 },
  { id: 3, name: 'Bas', def: 40 },
  { id: 4, name: 'Tiz', def: 35 },
  { id: 5, name: 'Radyo', def: 48 },
  { id: 6, name: 'Salon Yankısı', def: 38 },
  { id: 7, name: 'Sağ-Sol Tekrar', def: 36 },
  { id: 8, name: 'Doygunluk', def: 38 },
  { id: 9, name: 'Eski Kaset', def: 42 },
  { id: 10, name: 'Chorus', def: 38 },
  { id: 11, name: 'Kompresör', def: 45 }
];

const SERBEST_AUDIO = (() => {
  const uid = (p = 'id') => `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  function defaultLayer(overrides = {}) {
    return {
      id: uid('ly'),
      on: true,
      type: 'inherit', // 'inherit' | 'melody' | 'bass' | 'drum' | 'loop' | 'clip'
      kit: null,       // null = global kit, 0..7 override
      sub: 0,          // drum/loop pad index or degree offset or clip id index
      clipId: '',
      pitch: 0,        // -24..+24 semitones
      vol: 100,        // 0..150 %
      pan: 0,          // -100..+100
      delayMs: 0,      // 0..300 ms
      sendMasterFx: true,
      fxChain: [],     // [[fxId, amt, on], ...]
      ...overrides
    };
  }

  function defaultKeyConfig(idx, hotkey = '') {
    return {
      hotkey,
      label: '',
      color: '', // '' | 'red' | 'teal' | 'gold' | 'purple' | 'green'
      empty: false,
      layers: [defaultLayer()]
    };
  }

  function makePanner(ctx, panVal) {
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, (panVal || 0) / 100));
      return p;
    }
    return ctx.createGain();
  }

  function encodeWav16(audioBuffer) {
    const numCh = audioBuffer.numberOfChannels;
    const sr = audioBuffer.sampleRate;
    const len = audioBuffer.length;
    const dataBytes = len * numCh * 2;
    const buf = new ArrayBuffer(44 + dataBytes);
    const v = new DataView(buf);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, 36 + dataBytes, true); ws(8, 'WAVE');
    ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, numCh, true); v.setUint32(24, sr, true);
    v.setUint32(28, sr * numCh * 2, true); v.setUint16(32, numCh * 2, true);
    v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, dataBytes, true);
    const chs = Array.from({ length: numCh }, (_, c) => audioBuffer.getChannelData(c));
    let off = 44;
    for (let i = 0; i < len; i++) {
      for (let c = 0; c < numCh; c++) {
        const s = Math.max(-0.966, Math.min(0.966, chs[c][i]));
        v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        off += 2;
      }
    }
    return new Blob([buf], { type: 'audio/wav' });
  }

  function triggerSingleLayer(ctx, destDry, destWet, layer, keyIdx, globalState, when, holdSec, clipBuffers, isLive) {
    if (!layer || layer.on === false) return { release() {} };
    const startWhen = when + Math.max(0, (layer.delayMs || 0) / 1000);
    const target = layer.sendMasterFx === false ? destDry : destWet;

    const lIn = ctx.createGain();
    const lVol = ctx.createGain();
    lVol.gain.value = Math.max(0, Math.min(1.5, (layer.vol == null ? 100 : layer.vol) / 100));
    const lPan = makePanner(ctx, layer.pan || 0);
    const activeFx = (layer.fxChain || []).filter((it) => it && it[2]);
    let chainHandle = null;
    if (activeFx.length > 0) {
      chainHandle = EFFECTS.buildChain(ctx, lIn, lVol, activeFx, false, 100, isLive);
    } else {
      lIn.connect(lVol);
    }
    lVol.connect(lPan);
    lPan.connect(target);

    const kt = layer.kit !== null && layer.kit !== undefined ? (layer.kit | 0) : (globalState.kit | 0);
    const scIdx = globalState.scale | 0;
    const oct = globalState.octave | 0;
    const chord = !!globalState.chordMode;
    const pitchSemi = Number(layer.pitch) || 0;
    const type = layer.type === 'inherit'
      ? (globalState.bank === 0 ? 'drum' : globalState.bank === 1 ? 'bass' : globalState.bank === 3 ? 'loop' : 'melody')
      : layer.type;

    const cleanupLater = (ms) => {
      if (!isLive) return;
      setTimeout(() => {
        try { chainHandle?.dispose(); } catch {}
        try { lIn.disconnect(); lVol.disconnect(); lPan.disconnect(); } catch {}
      }, Math.max(250, ms));
    };

    // Custom clip sample (either explicit layer clipId, or global custom sample on melody/bass)
    if (type === 'clip' || ((type === 'melody' || type === 'bass') && layer.type === 'inherit' && globalState.customSample?.buffer)) {
      const clipObj = type === 'clip' ? clipBuffers.get(layer.clipId) : globalState.customSample;
      if (clipObj && clipObj.buffer) {
        const src = ctx.createBufferSource();
        src.buffer = clipObj.buffer;
        let semi = pitchSemi;
        if (type !== 'clip') {
          const baseM = SCALES.midiForDegree(scIdx, type === 'bass' ? 1 : 2, keyIdx) + oct * 12;
          semi += baseM - (clipObj.baseMidi || 60);
        }
        src.playbackRate.value = Math.max(0.25, Math.min(4, Math.pow(2, semi / 12)));
        const g = ctx.createGain();
        g.gain.value = 0.9;
        src.connect(g);
        g.connect(lIn);
        src.start(startWhen);
        if (holdSec != null) {
          const endT = startWhen + Math.max(0.08, holdSec);
          g.gain.setValueAtTime(0.9, endT);
          g.gain.exponentialRampToValueAtTime(0.0001, endT + 0.05);
          src.stop(endT + 0.06);
          cleanupLater((holdSec + 1.2) * 1000);
          return { release() {} };
        }
        cleanupLater(8500);
        return {
          release() {
            const now = ctx.currentTime;
            try {
              g.gain.setValueAtTime(g.gain.value, now);
              g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
              src.stop(now + 0.06);
            } catch {}
            cleanupLater(600);
          }
        };
      }
    }

    if (type === 'drum' || type === 'loop') {
      const padIdx = (layer.type === 'inherit' ? keyIdx : (layer.sub | 0)) % 16;
      const effectiveHold = holdSec != null ? holdSec : (type === 'loop' && globalState.sustainMode ? null : null);
      if (type === 'loop' && effectiveHold === null && holdSec == null && globalState.sustainMode) {
        const h = KITS.startSustainedVoice(ctx, lIn, kt, 3, padIdx, startWhen, 0.9, 100, scIdx, chord, null);
        return { release: () => { h.release(); cleanupLater(700); } };
      }
      KITS.triggerBuiltIn(ctx, lIn, kt, type === 'drum' ? 0 : 3, padIdx, startWhen, 0.92, 100, scIdx, chord, holdSec);
      cleanupLater(type === 'loop' ? 3200 : 1800);
      return { release() {} };
    }

    // Melody or Bass (supports pitch, octave, chord, natural decay or sustain)
    const deg = layer.type === 'inherit' ? keyIdx : (layer.sub | 0);
    const baseMidi = Math.max(18, Math.min(96, SCALES.midiForDegree(scIdx, type === 'bass' ? 1 : 2, deg) + oct * 12 + pitchSemi));
    const notes = chord
      ? [baseMidi, Math.min(96, baseMidi + 3), Math.min(96, baseMidi + 7)]
      : [baseMidi];
    const oscType = kt === 6 ? 'square' : (kt === 1 || kt === 4 || kt === 5 ? 'sawtooth' : kt === 2 ? 'sine' : 'triangle');
    const attack = kt === 5 ? 0.075 : kt === 3 ? 0.015 : 0.005;
    const release = kt === 5 ? 0.34 : kt === 6 ? 0.06 : 0.2;
    const gainEach = (notes.length > 1 ? 0.2 : 0.34) * (kt === 6 ? 0.65 : 1);
    const relFns = [];

    notes.forEach((m) => {
      const freq = SCALES.midiToFreq(m);
      const osc = ctx.createOscillator();
      osc.type = oscType;
      osc.frequency.setValueAtTime(freq, startWhen);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(type === 'bass' ? (kt === 1 ? 680 : 500) : (kt === 3 ? 1300 : kt === 4 ? 3200 : 2400), startWhen);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, startWhen);
      g.gain.linearRampToValueAtTime(gainEach, startWhen + attack);
      osc.connect(f); f.connect(g); g.connect(lIn);
      osc.start(startWhen);

      if (holdSec != null) {
        const stopAt = startWhen + Math.max(0.08, holdSec);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainEach * 0.62), stopAt);
        g.gain.exponentialRampToValueAtTime(0.0001, stopAt + release);
        osc.stop(stopAt + release + 0.03);
      } else if (!globalState.sustainMode) {
        const natDur = type === 'bass' ? 0.45 : kt === 5 ? 0.9 : 0.55;
        g.gain.exponentialRampToValueAtTime(0.0001, startWhen + natDur);
        osc.stop(startWhen + natDur + 0.03);
      } else {
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainEach * 0.7), startWhen + attack + 0.14);
        const cap = startWhen + 8.0;
        g.gain.setValueAtTime(Math.max(0.0002, gainEach * 0.7), cap);
        g.gain.exponentialRampToValueAtTime(0.0001, cap + release);
        osc.stop(cap + release + 0.03);
        relFns.push(() => {
          const now = Math.max(startWhen + 0.08, ctx.currentTime);
          try {
            g.gain.cancelScheduledValues(now);
            g.gain.setValueAtTime(Math.max(0.0002, gainEach * 0.65), now);
            g.gain.exponentialRampToValueAtTime(0.0001, now + release);
            osc.stop(now + release + 0.03);
          } catch {}
        });
      }
    });

    if (holdSec != null || !globalState.sustainMode) {
      cleanupLater((holdSec != null ? holdSec : 0.9) * 1000 + 1200);
    }

    return {
      release() {
        relFns.forEach((fn) => fn());
        cleanupLater(800);
      }
    };
  }

  function playKeyConfig(ctx, destDry, destWet, keyCfg, keyIdx, globalState, when, holdSec, clipBuffers, isLive = true) {
    const layers = keyCfg?.layers?.length ? keyCfg.layers : [defaultLayer()];
    const handles = layers.map((ly) =>
      triggerSingleLayer(ctx, destDry, destWet, ly, keyIdx, globalState, when, holdSec, clipBuffers, isLive)
    );
    return {
      release() {
        handles.forEach((h) => { try { h?.release?.(); } catch {} });
      }
    };
  }

  function channelTimelineDuration(ch, buffer) {
    if (!buffer || !buffer.duration) return 0;
    const rate = Math.max(0.5, Math.min(2.0, Number(ch?.rate) || 1));
    const ts = Math.max(0, Math.min(buffer.duration, Number(ch?.trimStartSec) || 0));
    const te = ch?.trimEndSec != null ? Math.max(ts, Math.min(buffer.duration, Number(ch.trimEndSec))) : buffer.duration;
    return Math.max(0, (te - ts) / rate);
  }

  function scheduleAudioChannel(ctx, destDry, destWet, ch, buffer, whenOffset = 0, isLive = true, rangeStart = 0, rangeEnd = null) {
    if (!buffer || !buffer.duration) return null;
    const rate = Math.max(0.5, Math.min(2.0, Number(ch.rate) || 1));
    const chTrimStart = Math.max(0, Math.min(buffer.duration, Number(ch.trimStartSec) || 0));
    const chTrimEnd = ch.trimEndSec != null ? Math.max(chTrimStart, Math.min(buffer.duration, Number(ch.trimEndSec))) : buffer.duration;
    const effBufDur = Math.max(0.02, chTrimEnd - chTrimStart);
    const chStart = Math.max(0, Number(ch.offsetSec) || 0);
    const chEnd = chStart + effBufDur / rate;

    const winStart = Math.max(0, Number(rangeStart) || 0);
    const winEnd = rangeEnd != null ? Number(rangeEnd) : chEnd;
    const ovStart = Math.max(winStart, chStart);
    const ovEnd = Math.min(winEnd, chEnd);
    if (ovEnd <= ovStart + 0.01) return null;

    const target = ch.sendMasterFx === false ? destDry : destWet;
    const cIn = ctx.createGain();
    const cVol = ctx.createGain();
    const gainVal = Math.max(0, Math.min(1.5, (ch.vol == null ? 100 : ch.vol) / 100));
    cVol.gain.value = gainVal;
    const cPan = makePanner(ctx, ch.pan || 0);
    const activeFx = (ch.fxChain || []).filter((it) => it && it[2]);
    let chain = null;
    if (activeFx.length) chain = EFFECTS.buildChain(ctx, cIn, cVol, activeFx, false, 100, isLive);
    else cIn.connect(cVol);
    cVol.connect(cPan);
    cPan.connect(target);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    src.connect(cIn);

    const whenToStart = Math.max(0, (whenOffset || 0) + (ovStart - winStart));
    const bufOffset = Math.max(0, Math.min(buffer.duration - 0.01, chTrimStart + (ovStart - chStart) * rate));
    const playDurSec = Math.max(0.02, ovEnd - ovStart);
    const stopAt = whenToStart + playDurSec;
    const fadeStart = Math.max(whenToStart, stopAt - 0.015);
    cVol.gain.setValueAtTime(gainVal, whenToStart);
    cVol.gain.setValueAtTime(gainVal, fadeStart);
    cVol.gain.linearRampToValueAtTime(0.0001, stopAt);

    src.start(whenToStart, bufOffset);
    src.stop(stopAt + 0.01);
    src.onended = () => {
      if (!isLive) return;
      try { chain?.dispose(); src.disconnect(); cIn.disconnect(); cVol.disconnect(); cPan.disconnect(); } catch {}
    };
    return {
      stop() {
        try { src.stop(); } catch {}
        try { chain?.dispose(); src.disconnect(); cIn.disconnect(); cVol.disconnect(); cPan.disconnect(); } catch {}
      }
    };
  }

  function activeChannels(noteTakes, audioTracks) {
    const anySolo = noteTakes.some((t) => t.solo) || audioTracks.some((a) => a.solo);
    return {
      takes: noteTakes.filter((t) => (anySolo ? t.solo : !t.muted)),
      audios: audioTracks.filter((a) => (anySolo ? a.solo : !a.muted))
    };
  }

  async function renderFullMixWav({ noteTakes, audioTracks, clipBuffers, globalState, masterChainItems, masterVol, rangeStart = 0, rangeEnd = null }) {
    const { takes, audios } = activeChannels(noteTakes, audioTracks);
    let fullDur = 0;
    takes.forEach((t) => t.events.forEach((e) => {
      const end = e.atSec + e.durSec;
      if (end > fullDur) fullDur = end;
    }));
    audios.forEach((a) => {
      const clip = clipBuffers.get(a.blobId);
      const buf = clip?.buffer || clip;
      if (!buf || !buf.duration) return;
      const end = Math.max(0, Number(a.offsetSec) || 0) + channelTimelineDuration(a, buf);
      if (end > fullDur) fullDur = end;
    });
    const winStart = Math.max(0, Number(rangeStart) || 0);
    const winEnd = rangeEnd != null ? Math.min(fullDur, Number(rangeEnd)) : fullDur;
    if (winEnd - winStart <= 0.05) return null;

    const sr = 44100;
    const totalFrames = Math.ceil((winEnd - winStart + 0.8) * sr);
    const OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    const offCtx = new OAC(2, totalFrames, sr);

    const dryIn = offCtx.createGain();
    const wetIn = offCtx.createGain();
    const masterOut = offCtx.createGain();
    masterOut.gain.value = Math.max(0, Math.min(1, masterVol));
    const lim = offCtx.createDynamicsCompressor();
    lim.threshold.value = -2; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.1;

    EFFECTS.buildChain(offCtx, wetIn, masterOut, masterChainItems, false, 100, false);
    dryIn.connect(masterOut);
    masterOut.connect(lim);
    lim.connect(offCtx.destination);

    // Schedule each note take through its own mixer channel
    takes.forEach((tk) => {
      const tIn = offCtx.createGain();
      const tVol = offCtx.createGain();
      tVol.gain.value = Math.max(0, Math.min(1.5, (tk.vol == null ? 100 : tk.vol) / 100));
      const tPan = makePanner(offCtx, tk.pan || 0);
      const tFx = (tk.fxChain || []).filter((it) => it && it[2]);
      if (tFx.length) EFFECTS.buildChain(offCtx, tIn, tVol, tFx, false, 100, false);
      else tIn.connect(tVol);
      tVol.connect(tPan);
      tPan.connect(tk.sendMasterFx === false ? dryIn : wetIn);

      tk.events.forEach((ev) => {
        if (ev.atSec + ev.durSec <= winStart || ev.atSec >= winEnd) return;
        const gs = { ...globalState, kit: ev.kit, scale: ev.scale, octave: ev.octave, chordMode: ev.chord, bank: ev.bank };
        const cfg = ev.keyCfg || defaultKeyConfig(ev.idx);
        const relStart = Math.max(0, ev.atSec - winStart);
        const effDur = Math.max(0.06, Math.min(winEnd, ev.atSec + ev.durSec) - Math.max(winStart, ev.atSec));
        playKeyConfig(offCtx, tIn, tIn, cfg, ev.idx, gs, relStart, effDur, clipBuffers, false);
      });
    });

    // Schedule each imported/mic/vocal audio channel
    audios.forEach((ch) => {
      const clip = clipBuffers.get(ch.blobId);
      const buf = clip?.buffer || clip;
      if (buf && buf.duration) scheduleAudioChannel(offCtx, dryIn, wetIn, ch, buf, 0, false, winStart, winEnd);
    });

    const rendered = await offCtx.startRendering();
    return encodeWav16(rendered);
  }

  return {
    uid,
    defaultLayer,
    defaultKeyConfig,
    makePanner,
    channelTimelineDuration,
    playKeyConfig,
    scheduleAudioChannel,
    activeChannels,
    renderFullMixWav
  };
})();
