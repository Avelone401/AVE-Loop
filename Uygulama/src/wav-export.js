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
    const entries = Object.entries(doc.clips || {});
    for (const [, clip] of entries) {
      if (!clip?.blobId || map.has(clip.blobId)) continue;
      const rec = await STORAGE.getBlob(clip.blobId);
      if (!rec) continue;
      const raw = rec.bytes instanceof Uint8Array ? rec.bytes.slice().buffer : rec.bytes.slice(0);
      try {
        map.set(clip.blobId, await offCtx.decodeAudioData(raw));
      } catch {
        // Ignore undecodable blob during export
      }
    }
    return map;
  }

  function scheduleClipOrBuiltIn(offCtx, dest, doc, scene, bank, pad, when, velocity, clipMap, holdSec = null) {
    const clipMeta = doc.clips?.[DATA.slotKey(bank, pad)];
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
    const lk = scene?.layerKit?.[bank];
    const kit = (lk !== null && lk !== undefined) ? lk : (doc.kit || 0);
    KITS.triggerBuiltIn(offCtx, dest, kit, bank, pad, when, velocity, doc.bpm, doc.scale || 0, !!doc.chordMode, holdSec);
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

    const busInputs = [];
    for (let i = 0; i < 4; i++) {
      const inp = offCtx.createGain();
      const out = offCtx.createGain();
      out.gain.value = scene.muted[i] ? 0 : (scene.settings[i][0] / 120);
      EFFECTS.buildChain(offCtx, inp, out, scene.rack[i], !!scene.bypass[i], doc.bpm, false);
      out.connect(masterIn);
      busInputs.push({ inp, out });
    }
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

    for (let j = 0; j < 4; j++) {
      const layerSteps = sc.layerBeats[j] * 4;
      const list = sc.events[j] || [];
      if (!list.length) continue;
      const repeats = Math.ceil((sceneSteps * cycles) / layerSteps);
      for (let r = 0; r < repeats; r++) {
        for (const ev of list) {
          const stepPos = r * layerSteps + DATA.placedStep(ev, sc.snap[j], layerSteps);
          const when = stepPos * stepDurSec;
          if (when >= bodySec - 0.0005) continue;
          const holdSec = ev.d ? ev.d * stepDurSec : null;
          scheduleClipOrBuiltIn(offCtx, buses[j].inp, doc, sc, j, ev.k, when, ev.v ?? 1, clipMap, holdSec);
        }
      }
    }

    const rendered = await offCtx.startRendering();
    return { blob: encodeWav16(rendered), audioBuffer: rendered, durationSec: rendered.duration };
  }

  async function renderPerformanceWav({ doc, perfTake, sampleRate = 44100 }) {
    if (!perfTake || !Number.isFinite(perfTake.durationSec) || perfTake.durationSec <= 0.05) {
      throw new Error('Kaydedilmiş bir performans bulunamadı.');
    }
    const stepDurSec = 15 / Math.max(50, Math.min(200, doc.bpm));
    const bodySec = perfTake.durationSec;
    const tailSec = 1.5;
    const totalFrames = Math.ceil((bodySec + tailSec) * sampleRate);

    const OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    const offCtx = new OAC(2, totalFrames, sampleRate);
    const clipMap = await decodeDocClipsOffline(offCtx, doc);

    // Clone initial scene snapshot
    let curSceneIdx = perfTake.initial?.sceneIndex ?? doc.currentScene;
    const muted = (perfTake.initial?.muted || [false, false, false, false]).slice();
    const vol = (perfTake.initial?.vol || [80, 74, 66, 62]).slice();
    const initScene = doc.scenes[curSceneIdx] || doc.scenes[0];
    const buses = setupOfflineGraph(offCtx, doc, {
      ...initScene,
      muted,
      settings: initScene.settings.map((r, i) => [vol[i], r[1], r[2]])
    });

    const timeline = (perfTake.events || []).slice().sort((a, b) => a.atSec - b.atSec);
    // Apply mute/vol automation ramps along timeline
    timeline.forEach((ev) => {
      const t = Math.max(0, Math.min(bodySec, ev.atSec));
      if (ev.type === 'mute') {
        muted[ev.bank] = !!ev.muted;
        buses[ev.bank].out.gain.setValueAtTime(muted[ev.bank] ? 0 : (vol[ev.bank] / 120), t);
      } else if (ev.type === 'vol') {
        vol[ev.bank] = ev.value;
        if (!muted[ev.bank]) buses[ev.bank].out.gain.setValueAtTime(vol[ev.bank] / 120, t);
      } else if (ev.type === 'hit') {
        scheduleClipOrBuiltIn(offCtx, buses[ev.bank].inp, doc, initScene, ev.bank, ev.pad, t, ev.velocity ?? 1, clipMap, null);
      }
    });

    // Slice timeline by scene transitions and schedule loop events within each segment
    const segments = [];
    let segStart = 0;
    let segScene = curSceneIdx;
    for (const ev of timeline) {
      if (ev.type === 'scene' && ev.atSec > segStart && ev.atSec < bodySec) {
        segments.push({ start: segStart, end: ev.atSec, sceneIndex: segScene });
        segStart = ev.atSec;
        segScene = ev.sceneIndex;
      }
    }
    segments.push({ start: segStart, end: bodySec, sceneIndex: segScene });

    for (const seg of segments) {
      const sc = doc.scenes[seg.sceneIndex] || doc.scenes[0];
      for (let j = 0; j < 4; j++) {
        const layerSteps = sc.layerBeats[j] * 4;
        const list = sc.events[j] || [];
        if (!list.length) continue;
        const startStep = seg.start / stepDurSec;
        const endStep = seg.end / stepDurSec;
        const firstLoop = Math.floor(startStep / layerSteps);
        const lastLoop = Math.ceil(endStep / layerSteps);
        for (let r = firstLoop; r <= lastLoop; r++) {
          for (const ev of list) {
            const when = (r * layerSteps + DATA.placedStep(ev, sc.snap[j], layerSteps)) * stepDurSec;
            if (when >= seg.start - 0.0001 && when < seg.end - 0.0005) {
              const holdSec = ev.d ? ev.d * stepDurSec : null;
              scheduleClipOrBuiltIn(offCtx, buses[j].inp, doc, sc, j, ev.k, when, ev.v ?? 1, clipMap, holdSec);
            }
          }
        }
      }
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

    // One independent bus graph per unique scene index in arrangement
    const sceneBuses = new Map();
    for (const seg of segments) {
      if (sceneBuses.has(seg.sc.id)) continue;
      const list = [];
      for (let i = 0; i < 4; i++) {
        const inp = offCtx.createGain();
        const out = offCtx.createGain();
        out.gain.value = seg.sc.muted[i] ? 0 : (seg.sc.settings[i][0] / 120);
        EFFECTS.buildChain(offCtx, inp, out, seg.sc.rack[i], !!seg.sc.bypass[i], doc.bpm, false);
        out.connect(masterIn);
        list.push(inp);
      }
      sceneBuses.set(seg.sc.id, list);
    }

    for (const seg of segments) {
      const sc = seg.sc;
      const buses = sceneBuses.get(sc.id);
      const segSteps = sc.beats * 4;
      for (let j = 0; j < 4; j++) {
        const list = sc.events[j] || [];
        if (!list.length) continue;
        const layerSteps = sc.layerBeats[j] * 4;
        const repeats = Math.ceil(segSteps / layerSteps);
        for (let r = 0; r < repeats; r++) {
          for (const ev of list) {
            const rel = (r * layerSteps + DATA.placedStep(ev, sc.snap[j], layerSteps)) * stepDurSec;
            const when = seg.start + rel;
            if (when >= seg.end - 0.0005) continue;
            const holdSec = ev.d ? ev.d * stepDurSec : null;
            scheduleClipOrBuiltIn(offCtx, buses[j], doc, sc, j, ev.k, when, ev.v ?? 1, clipMap, holdSec);
          }
        }
      }
    }

    const rendered = await offCtx.startRendering();
    return { blob: encodeWav16(rendered), audioBuffer: rendered, durationSec: rendered.duration };
  }

  return { encodeWav16, renderLoopWav, renderPerformanceWav, renderArrangementWav };
})();
