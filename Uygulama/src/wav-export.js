/* OfflineAudioContext WAV renderer (loop & performance) + 16-bit PCM RIFF/WAVE encoder */
const WAV_EXPORT = (() => {
  function encodeWav16(audioBuffer) {
    const numCh = audioBuffer.numberOfChannels;
    const sampleRate = audioBuffer.sampleRate;
    const length = audioBuffer.length;
    const dataBytes = length * numCh * 2;
    const buffer = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buffer);

    const writeStr = (off, s) => {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataBytes, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, numCh, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numCh * 2, true);
    view.setUint16(32, numCh * 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataBytes, true);

    const channels = [];
    for (let c = 0; c < numCh; c++) channels.push(audioBuffer.getChannelData(c));
    let off = 44;
    const ceil = 0.966; // ~ -0.3 dBFS safety ceiling
    for (let i = 0; i < length; i++) {
      for (let c = 0; c < numCh; c++) {
        let s = channels[c][i];
        if (s > ceil) s = ceil;
        else if (s < -ceil) s = -ceil;
        view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        off += 2;
      }
    }
    return new Blob([buffer], { type: 'audio/wav' });
  }

  async function decodeDocClipsOffline(offCtx, doc) {
    const map = new Map();
    const ids = new Set();
    Object.values(doc.clips || {}).forEach((clip) => { if (clip?.blobId) ids.add(clip.blobId); });
    (doc.scenes || []).forEach((sc) => (sc.layers || []).forEach((ly) => { if (ly.audioClip?.blobId) ids.add(ly.audioClip.blobId); }));
    for (const blobId of ids) {
      if (map.has(blobId)) continue;
      const rec = await STORAGE.getBlob(blobId);
      if (!rec) continue;
      const raw = rec.bytes instanceof Uint8Array ? rec.bytes.slice().buffer : rec.bytes.slice(0);
      try {
        map.set(blobId, await offCtx.decodeAudioData(raw));
      } catch {
        // Ignore undecodable blob during export
      }
    }
    return map;
  }

  function makePanner(ctx, panVal = 0) {
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, (panVal || 0) / 100));
      return p;
    }
    return ctx.createGain();
  }

  function scheduleClipOrBuiltIn(offCtx, dest, doc, layer, soundBank, pad, when, velocity, clipMap, holdSec = null, synthId = null) {
    const sb = Math.max(0, Math.min(DATA.BANKS.length - 1, soundBank | 0));
    const clipMeta = doc.clips?.[DATA.slotKey(sb, pad)];
    if (clipMeta && clipMap.has(clipMeta.blobId)) {
      const buf = clipMap.get(clipMeta.blobId);
      const src = offCtx.createBufferSource();
      src.buffer = buf;
      const g = offCtx.createGain();
      g.gain.value = Math.max(0.08, Math.min(1, velocity));
      src.connect(g);
      g.connect(dest);
      const s = Math.max(0, Math.min(buf.duration - 0.01, clipMeta.start || 0));
      const fullDur = Math.max(0.01, Math.min(buf.duration - s, (clipMeta.end || buf.duration) - s));
      const d = holdSec != null ? Math.min(fullDur, Math.max(0.05, holdSec)) : fullDur;
      src.start(when, s, d);
      return;
    }
    const kit = (layer?.kit !== null && layer?.kit !== undefined) ? layer.kit : (doc.kit || 0);
    const scIdx = (layer?.scale !== null && layer?.scale !== undefined) ? layer.scale : (doc.scale || 0);
    const oct = (layer?.octave !== null && layer?.octave !== undefined) ? layer.octave : (doc.octave || 0);
    const patch = sb === 6 ? DATA.getSynthPatch(doc, synthId || doc.activeSynthId) : null;
    KITS.triggerBuiltIn(offCtx, dest, kit, sb, pad, when, velocity, doc.bpm, scIdx, !!doc.chordMode, holdSec, oct, patch);
  }

  function scheduleAudioClipOffline(offCtx, dest, ly, when, maxDurSec, clipMap) {
    if (!ly?.audioClip?.blobId || !clipMap.has(ly.audioClip.blobId)) return;
    const buf = clipMap.get(ly.audioClip.blobId);
    const s = Math.max(0, Math.min(buf.duration - 0.01, ly.audioClip.start || 0));
    const fullDur = Math.max(0.02, Math.min(buf.duration - s, (ly.audioClip.end || buf.duration) - s));
    const d = maxDurSec != null ? Math.min(fullDur, Math.max(0.02, maxDurSec)) : fullDur;
    if (d <= 0.01) return;
    const src = offCtx.createBufferSource();
    src.buffer = buf;
    src.connect(dest);
    src.start(when, s, d);
  }

  function setupOfflineGraph(offCtx, doc, scene) {
    const masterIn = offCtx.createGain();
    const masterOut = offCtx.createGain();
    const limiter = offCtx.createDynamicsCompressor();
    limiter.threshold.value = -2;
    limiter.knee.value = 3;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.1;

    EFFECTS.buildChain(offCtx, masterIn, masterOut, doc.masterRack, !!doc.masterBypass, doc.bpm, false);
    masterOut.connect(limiter);
    limiter.connect(offCtx.destination);

    const layers = scene.layers || [];
    const busInputs = layers.map((ly) => {
      const inp = offCtx.createGain();
      const out = offCtx.createGain();
      const pan = makePanner(offCtx, ly.pan || 0);
      out.gain.value = ly.muted ? 0 : ((ly.vol ?? 76) / 120);
      EFFECTS.buildChain(offCtx, inp, out, ly.rack || [], !!ly.bypass, doc.bpm, false);
      out.connect(pan);
      pan.connect(masterIn);
      return { inp, out, pan };
    });
    return busInputs;
  }

  async function renderLoopWav({ doc, sceneIndex, cycles = 2, sampleRate = 44100 }) {
    const sc = doc.scenes[sceneIndex] || doc.scenes[0];
    const stepDurSec = 15 / Math.max(50, Math.min(200, doc.bpm));
    const sceneSteps = sc.beats * 4;
    const bodySec = sceneSteps * cycles * stepDurSec;
    const tailSec = 1.5;
    const totalFrames = Math.ceil((bodySec + tailSec) * sampleRate);

    const OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    const offCtx = new OAC(2, totalFrames, sampleRate);
    const clipMap = await decodeDocClipsOffline(offCtx, doc);
    const buses = setupOfflineGraph(offCtx, doc, sc);

    sc.layers.forEach((ly, j) => {
      const layerSteps = (ly.beats || sc.beats) * 4;
      const repeats = Math.ceil((sceneSteps * cycles) / layerSteps);
      if (ly.kind === 'audio' && ly.audioClip?.blobId) {
        for (let r = 0; r < repeats; r++) {
          const when = r * layerSteps * stepDurSec;
          if (when >= bodySec - 0.005) continue;
          scheduleAudioClipOffline(offCtx, buses[j].inp, ly, when, Math.min(layerSteps * stepDurSec, bodySec - when), clipMap);
        }
        return;
      }
      const list = ly.events || [];
      if (!list.length) return;
      for (let r = 0; r < repeats; r++) {
        for (const ev of list) {
          const stepPos = r * layerSteps + DATA.placedStep(ev, ly.snap || 0, layerSteps);
          const when = stepPos * stepDurSec;
          if (when >= bodySec - 0.0005) continue;
          const holdSec = ev.d ? ev.d * stepDurSec : null;
          scheduleClipOrBuiltIn(offCtx, buses[j].inp, doc, ly, ev.b ?? 0, ev.k, when, ev.v ?? 1, clipMap, holdSec, ev.sy || null);
        }
      }
    });

    const rendered = await offCtx.startRendering();
    return { blob: encodeWav16(rendered), audioBuffer: rendered, durationSec: rendered.duration };
  }

  async function renderPerformanceWav({ doc, perfTake, sampleRate = 44100, rangeStart = 0, rangeEnd = null }) {
    if (!perfTake || !Number.isFinite(perfTake.durationSec) || perfTake.durationSec <= 0.05) {
      throw new Error('Kaydedilmiş bir performans bulunamadı.');
    }
    const stepDurSec = 15 / Math.max(50, Math.min(200, doc.bpm));
    const winStart = Math.max(0, Math.min(perfTake.durationSec, Number(rangeStart) || 0));
    const winEnd = rangeEnd != null ? Math.max(winStart + 0.05, Math.min(perfTake.durationSec, Number(rangeEnd))) : perfTake.durationSec;
    const bodySec = Math.max(0.1, winEnd - winStart);
    const tailSec = 1.2;
    const totalFrames = Math.ceil((bodySec + tailSec) * sampleRate);

    const OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    const offCtx = new OAC(2, totalFrames, sampleRate);
    const clipMap = await decodeDocClipsOffline(offCtx, doc);

    const curSceneIdx = perfTake.initial?.sceneIndex ?? doc.currentScene;
    const initScene = doc.scenes[curSceneIdx] || doc.scenes[0];
    const muted = initScene.layers.map((ly, i) => !!(perfTake.initial?.muted?.[i] ?? ly.muted));
    const vol = initScene.layers.map((ly, i) => perfTake.initial?.vol?.[i] ?? ly.vol ?? 76);
    const clonedLayers = initScene.layers.map((ly, i) => ({ ...ly, muted: muted[i], vol: vol[i] }));
    const buses = setupOfflineGraph(offCtx, doc, { ...initScene, layers: clonedLayers });

    const timeline = (perfTake.events || []).slice().sort((a, b) => a.atSec - b.atSec);
    timeline.forEach((ev) => {
      const li = ev.layerIndex ?? ev.bank ?? 0;
      const bus = buses[li];
      const ly = initScene.layers[li];
      if (!bus || !ly) return;
      if (ev.atSec < winStart) {
        if (ev.type === 'mute') { muted[li] = !!ev.muted; bus.out.gain.setValueAtTime(muted[li] ? 0 : (vol[li] / 120), 0); }
        else if (ev.type === 'vol') { vol[li] = ev.value; if (!muted[li]) bus.out.gain.setValueAtTime(vol[li] / 120, 0); }
        return;
      }
      if (ev.atSec > winEnd) return;
      const t = Math.max(0, ev.atSec - winStart);
      if (ev.type === 'mute') {
        muted[li] = !!ev.muted;
        bus.out.gain.setValueAtTime(muted[li] ? 0 : (vol[li] / 120), t);
      } else if (ev.type === 'vol') {
        vol[li] = ev.value;
        if (!muted[li]) bus.out.gain.setValueAtTime(vol[li] / 120, t);
      } else if (ev.type === 'hit') {
        scheduleClipOrBuiltIn(offCtx, bus.inp, doc, ly, ev.soundBank ?? ev.bank ?? 0, ev.pad, t, ev.velocity ?? 1, clipMap, null, ev.sy || null);
      }
    });

    const segments = [];
    let segStart = winStart;
    let segScene = curSceneIdx;
    for (const ev of timeline) {
      if (ev.type === 'scene' && ev.atSec <= winStart) segScene = ev.sceneIndex;
      else if (ev.type === 'scene' && ev.atSec > segStart && ev.atSec < winEnd) {
        segments.push({ start: segStart, end: ev.atSec, sceneIndex: segScene });
        segStart = ev.atSec;
        segScene = ev.sceneIndex;
      }
    }
    segments.push({ start: segStart, end: winEnd, sceneIndex: segScene });

    for (const seg of segments) {
      const sc = doc.scenes[seg.sceneIndex] || doc.scenes[0];
      sc.layers.forEach((ly, j) => {
        if (!buses[j]) return;
        const layerSteps = (ly.beats || sc.beats) * 4;
        const startStep = seg.start / stepDurSec;
        const endStep = seg.end / stepDurSec;
        const firstLoop = Math.floor(startStep / layerSteps);
        const lastLoop = Math.ceil(endStep / layerSteps);
        if (ly.kind === 'audio' && ly.audioClip?.blobId) {
          for (let r = firstLoop; r <= lastLoop; r++) {
            const absWhen = r * layerSteps * stepDurSec;
            if (absWhen >= seg.start - 0.001 && absWhen < seg.end - 0.005) {
              scheduleAudioClipOffline(offCtx, buses[j].inp, ly, absWhen - winStart, Math.min(layerSteps * stepDurSec, seg.end - absWhen), clipMap);
            }
          }
          return;
        }
        const list = ly.events || [];
        if (!list.length) return;
        for (let r = firstLoop; r <= lastLoop; r++) {
          for (const ev of list) {
            const absWhen = (r * layerSteps + DATA.placedStep(ev, ly.snap || 0, layerSteps)) * stepDurSec;
            if (absWhen >= seg.start - 0.0001 && absWhen < seg.end - 0.0005) {
              const holdSec = ev.d ? ev.d * stepDurSec : null;
              scheduleClipOrBuiltIn(offCtx, buses[j].inp, doc, ly, ev.b ?? 0, ev.k, absWhen - winStart, ev.v ?? 1, clipMap, holdSec, ev.sy || null);
            }
          }
        }
      });
    }

    const rendered = await offCtx.startRendering();
    return { blob: encodeWav16(rendered), audioBuffer: rendered, durationSec: rendered.duration };
  }

  async function renderArrangementWav({ doc, sampleRate = 44100 }) {
    const arr = Array.isArray(doc.arrangement) && doc.arrangement.length ? doc.arrangement : [doc.currentScene];
    const stepDurSec = 15 / Math.max(50, Math.min(200, doc.bpm));
    let bodySec = 0;
    const segments = [];
    for (const rawIdx of arr) {
      const idx = Math.max(0, Math.min(doc.scenes.length - 1, rawIdx | 0));
      const sc = doc.scenes[idx];
      const dur = sc.beats * 4 * stepDurSec;
      segments.push({ start: bodySec, end: bodySec + dur, sc });
      bodySec += dur;
    }
    const tailSec = 1.5;
    const totalFrames = Math.ceil((bodySec + tailSec) * sampleRate);
    const OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    const offCtx = new OAC(2, totalFrames, sampleRate);
    const clipMap = await decodeDocClipsOffline(offCtx, doc);

    const masterIn = offCtx.createGain();
    const masterOut = offCtx.createGain();
    const limiter = offCtx.createDynamicsCompressor();
    limiter.threshold.value = -2;
    limiter.knee.value = 3;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.1;
    EFFECTS.buildChain(offCtx, masterIn, masterOut, doc.masterRack, !!doc.masterBypass, doc.bpm, false);
    masterOut.connect(limiter);
    limiter.connect(offCtx.destination);

    const sceneBuses = new Map();
    for (const seg of segments) {
      if (sceneBuses.has(seg.sc.id)) continue;
      const list = seg.sc.layers.map((ly) => {
        const inp = offCtx.createGain();
        const out = offCtx.createGain();
        const pan = makePanner(offCtx, ly.pan || 0);
        out.gain.value = ly.muted ? 0 : ((ly.vol ?? 76) / 120);
        EFFECTS.buildChain(offCtx, inp, out, ly.rack || [], !!ly.bypass, doc.bpm, false);
        out.connect(pan);
        pan.connect(masterIn);
        return inp;
      });
      sceneBuses.set(seg.sc.id, list);
    }

    for (const seg of segments) {
      const sc = seg.sc;
      const buses = sceneBuses.get(sc.id);
      const segSteps = sc.beats * 4;
      sc.layers.forEach((ly, j) => {
        const layerSteps = (ly.beats || sc.beats) * 4;
        const repeats = Math.ceil(segSteps / layerSteps);
        if (ly.kind === 'audio' && ly.audioClip?.blobId) {
          for (let r = 0; r < repeats; r++) {
            const when = seg.start + r * layerSteps * stepDurSec;
            if (when >= seg.end - 0.005) continue;
            scheduleAudioClipOffline(offCtx, buses[j], ly, when, Math.min(layerSteps * stepDurSec, seg.end - when), clipMap);
          }
          return;
        }
        const list = ly.events || [];
        if (!list.length) return;
        for (let r = 0; r < repeats; r++) {
          for (const ev of list) {
            const rel = (r * layerSteps + DATA.placedStep(ev, ly.snap || 0, layerSteps)) * stepDurSec;
            const when = seg.start + rel;
            if (when >= seg.end - 0.0005) continue;
            const holdSec = ev.d ? ev.d * stepDurSec : null;
            scheduleClipOrBuiltIn(offCtx, buses[j], doc, ly, ev.b ?? 0, ev.k, when, ev.v ?? 1, clipMap, holdSec, ev.sy || null);
          }
        }
      });
    }

    const rendered = await offCtx.startRendering();
    return { blob: encodeWav16(rendered), audioBuffer: rendered, durationSec: rendered.duration };
  }

  return { encodeWav16, renderLoopWav, renderPerformanceWav, renderArrangementWav };
})();
