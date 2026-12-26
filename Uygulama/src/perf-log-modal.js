/* Native <dialog> adjustable Performance Log viewer & free-time grid slicer for AVE Loop Studio */
const PERF_LOG_MODAL = (() => {
  let dlg = null;
  let api = null;
  let canvas = null;
  let ctx2d = null;
  let wrapEl = null;
  let selEl = null;
  let snapSel = null;
  let startIn = null;
  let endIn = null;
  let playBtn = null;
  let toLayerBtn = null;
  let toPadBtn = null;
  let wavBtn = null;
  let wavDl = null;
  let infoEl = null;

  let activeTake = null;
  let selStart = 0;
  let selEnd = 0;
  let snapSec = 0;
  let lastUrl = null;
  let dragMode = null; // 'new' | 'left' | 'right'
  let anchorSec = 0;
  let playTimer = 0;

  const LABEL_W = 80;
  const RULER_H = 22;
  const LANE_H = 24;

  const snap = (v) => {
    const x = Math.max(0, v);
    return snapSec > 0 ? Number((Math.round(x / snapSec) * snapSec).toFixed(3)) : Number(x.toFixed(2));
  };

  function clampRange(s, e) {
    const dur = Math.max(0, activeTake?.durationSec || 0);
    if (dur <= 0.05) return [0, 0];
    let a = Math.max(0, Math.min(dur, Number(s) || 0));
    let b = Math.max(0, Math.min(dur, e == null ? dur : Number(e)));
    if (b < a) { const t = a; a = b; b = t; }
    if (b - a < 0.05) {
      if (a + 0.05 <= dur) b = a + 0.05;
      else a = Math.max(0, b - 0.05);
    }
    return [Number(a.toFixed(2)), Number(b.toFixed(2))];
  }

  function syncInputs() {
    if (!startIn || !endIn) return;
    startIn.value = selStart.toFixed(2);
    endIn.value = selEnd.toFixed(2);
    const has = !!(activeTake && activeTake.durationSec > 0.05);
    for (const el of [startIn, endIn, playBtn, toLayerBtn, toPadBtn, wavBtn]) {
      if (el) el.disabled = !has;
    }
    if (infoEl) {
      infoEl.textContent = has
        ? `Seçim: ${selStart.toFixed(2)} – ${selEnd.toFixed(2)} sn (${(selEnd - selStart).toFixed(2)} sn)`
        : 'Önce Perf. Kaydet ile bir performans kaydet.';
    }
  }

  function draw() {
    if (!canvas || !ctx2d) return;
    const dur = Math.max(2, activeTake?.durationSec || 2);
    const wrapW = wrapEl ? Math.max(280, wrapEl.clientWidth - 2) : 640;
    const pxPerSec = Math.max(60, Math.min(180, Math.round((wrapW - LABEL_W - 12) / dur)));
    const w = Math.max(wrapW, Math.ceil((dur + 0.3) * pxPerSec) + LABEL_W);

    const events = activeTake?.events || [];
    const { doc } = api.getCtx();
    const lanes = [];
    const laneMap = new Map();
    const addLane = (key, label) => {
      if (!laneMap.has(key)) { laneMap.set(key, lanes.length); lanes.push({ key, label, evs: [] }); }
      return laneMap.get(key);
    };
    addLane('scene', 'Bölüm');
    events.forEach((ev) => {
      if (ev.type === 'scene') lanes[addLane('scene', 'Bölüm')].evs.push(ev);
      else if (ev.type === 'hit') {
        const li = ev.layerIndex ?? ev.bank ?? 0;
        const sc = doc.scenes[doc.currentScene] || doc.scenes[0];
        const nm = sc.layers[li]?.name || `K${li + 1}`;
        lanes[addLane(`hit_${li}`, nm)].evs.push(ev);
      } else if (ev.type === 'mute' || ev.type === 'vol') {
        const li = ev.layerIndex ?? ev.bank ?? 0;
        lanes[addLane(`mix_${li}`, `Ses K${li + 1}`)].evs.push(ev);
      }
    });

    const h = RULER_H + Math.max(3, lanes.length) * LANE_H;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;

    const cs = getComputedStyle(document.getElementById('ave-loop-desk'));
    const screen = cs.getPropertyValue('--screen').trim() || '#e4e4e7';
    const panel = cs.getPropertyValue('--panel').trim() || '#dbdbdb';
    const edge = cs.getPropertyValue('--edge').trim() || '#27292a';
    const low = cs.getPropertyValue('--low').trim() || '#8f8f96';
    const sub = cs.getPropertyValue('--sub').trim() || '#47474e';
    const ink = cs.getPropertyValue('--ink').trim() || '#111113';
    const mark = cs.getPropertyValue('--mark').trim() || '#ba3b52';
    const textmark = cs.getPropertyValue('--textmark').trim() || '#8a1c34';
    const onCustom = cs.getPropertyValue('--on-custom').trim() || '#fff';

    ctx2d.fillStyle = screen;
    ctx2d.fillRect(0, 0, w, h);
    ctx2d.fillStyle = panel;
    ctx2d.fillRect(0, 0, w, RULER_H);
    ctx2d.fillStyle = edge;
    ctx2d.fillRect(0, RULER_H - 1, w, 1);

    const gridStep = snapSec > 0 ? snapSec : 0.5;
    ctx2d.font = '10px Verdana, sans-serif';
    for (let t = 0; t <= dur + 0.01; t += gridStep) {
      const x = Math.round(LABEL_W + t * pxPerSec);
      if (x > w) break;
      const major = Math.abs(t / 0.5 - Math.round(t / 0.5)) < 0.02;
      ctx2d.strokeStyle = major ? low : panel;
      ctx2d.beginPath(); ctx2d.moveTo(x + 0.5, RULER_H); ctx2d.lineTo(x + 0.5, h); ctx2d.stroke();
      if (major) { ctx2d.fillStyle = sub; ctx2d.fillText(`${t.toFixed(1)}s`, x + 3, 14); }
    }

    if (selEnd > selStart + 0.01) {
      const sx = LABEL_W + selStart * pxPerSec;
      const ex = LABEL_W + selEnd * pxPerSec;
      ctx2d.fillStyle = mark; ctx2d.globalAlpha = 0.16;
      ctx2d.fillRect(sx, RULER_H, Math.max(2, ex - sx), h - RULER_H);
      ctx2d.globalAlpha = 1;
    }

    lanes.forEach((lane, li) => {
      const y = RULER_H + li * LANE_H;
      ctx2d.strokeStyle = low; ctx2d.globalAlpha = 0.4;
      ctx2d.beginPath(); ctx2d.moveTo(0, y + LANE_H - 0.5); ctx2d.lineTo(w, y + LANE_H - 0.5); ctx2d.stroke();
      ctx2d.globalAlpha = 1;
      lane.evs.forEach((ev) => {
        const x = LABEL_W + Math.max(0, ev.atSec) * pxPerSec;
        const bw = ev.type === 'scene' ? 36 : 12;
        ctx2d.fillStyle = mark;
        ctx2d.fillRect(x, y + 4, bw, LANE_H - 8);
        ctx2d.strokeStyle = edge;
        ctx2d.strokeRect(x + 0.5, y + 4.5, bw - 1, LANE_H - 9);
        if (ev.type === 'scene') {
          ctx2d.fillStyle = onCustom; ctx2d.font = 'bold 10px Verdana, sans-serif';
          const sname = doc.scenes[ev.sceneIndex]?.name || String(ev.sceneIndex + 1);
          ctx2d.fillText(sname, x + 4, y + 15);
        }
      });
    });

    ctx2d.fillStyle = panel; ctx2d.fillRect(0, RULER_H, LABEL_W, h - RULER_H);
    ctx2d.fillStyle = edge; ctx2d.fillRect(LABEL_W - 1, 0, 1, h);
    ctx2d.fillStyle = sub; ctx2d.font = 'bold 10px Verdana, sans-serif';
    ctx2d.fillText('KAYIT', 6, 14);
    lanes.forEach((lane, li) => {
      ctx2d.fillStyle = ink; ctx2d.font = 'bold 10px Verdana, sans-serif';
      ctx2d.fillText(lane.label.slice(0, 11), 6, RULER_H + li * LANE_H + 15);
    });

    if (selEnd > selStart + 0.01) {
      const sx = LABEL_W + selStart * pxPerSec;
      const ex = LABEL_W + selEnd * pxPerSec;
      ctx2d.fillStyle = textmark;
      ctx2d.fillRect(sx - 1, 0, 2, h);
      ctx2d.fillRect(ex - 1, 0, 2, h);
      ctx2d.fillRect(sx - 4, 0, 8, 7);
      ctx2d.fillRect(ex - 4, 0, 8, 7);
    }

    canvas._pxPerSec = pxPerSec;
  }

  function pointerSec(e) {
    const r = canvas.getBoundingClientRect();
    const sx = canvas.width / Math.max(1, r.width);
    const x = (e.clientX - r.left) * sx;
    const pps = canvas._pxPerSec || 100;
    return { x, sec: Math.max(0, (x - LABEL_W) / pps), pps };
  }

  function populateSelect() {
    const { doc } = api.getCtx();
    const list = [];
    if (doc.perfTake) list.push({ id: doc.perfTake.id || 'current', label: `Son performans (${doc.perfTake.durationSec.toFixed(1)} sn)`, take: doc.perfTake });
    (doc.perfArchive || []).forEach((p, idx) => {
      if (doc.perfTake && p.id === doc.perfTake.id) return;
      list.push({ id: p.id || `arch_${idx}`, label: p.name || `Performans ${idx + 1} (${(p.durationSec || 0).toFixed(1)} sn)`, take: p });
    });
    selEl.replaceChildren();
    if (!list.length) selEl.add(new Option('Kayıt yok', ''));
    list.forEach((it) => selEl.add(new Option(it.label, it.id)));
    activeTake = list[0]?.take || null;
    selEl._items = list;
    [selStart, selEnd] = clampRange(0, activeTake?.durationSec || 0);
  }

  async function renderSelectedBlob() {
    const { doc } = api.getCtx();
    if (!activeTake) return null;
    const res = await WAV_EXPORT.renderPerformanceWav({
      doc, perfTake: activeTake, sampleRate: 44100, rangeStart: selStart, rangeEnd: selEnd
    });
    return res.blob;
  }

  function init(config) {
    api = config;
    dlg = document.getElementById('dlg-perf-log');
    if (!dlg) return;
    canvas = document.getElementById('ave-perf-canvas');
    ctx2d = canvas.getContext('2d');
    wrapEl = canvas.parentElement;
    selEl = document.getElementById('ave-perf-select');
    snapSel = document.getElementById('ave-perf-snap');
    startIn = document.getElementById('ave-perf-start');
    endIn = document.getElementById('ave-perf-end');
    playBtn = document.getElementById('ave-perf-play-sel');
    toLayerBtn = document.getElementById('ave-perf-to-layer');
    toPadBtn = document.getElementById('ave-perf-to-pad');
    wavBtn = document.getElementById('ave-perf-wav-sel');
    wavDl = document.getElementById('ave-perf-wav-dl');
    infoEl = document.getElementById('ave-perf-log-info');

    document.getElementById('ave-perf-log-close').onclick = () => {
      clearTimeout(playTimer);
      AUDIO.stopAllSounds();
      dlg.close();
    };
    selEl.onchange = () => {
      const found = (selEl._items || []).find((x) => x.id === selEl.value);
      activeTake = found?.take || null;
      [selStart, selEnd] = clampRange(0, activeTake?.durationSec || 0);
      syncInputs(); draw();
    };
    snapSel.onchange = () => { snapSec = Number(snapSel.value) || 0; draw(); };

    const bindNum = (el, isStart) => {
      const apply = () => {
        [selStart, selEnd] = clampRange(isStart ? Number(el.value) : selStart, isStart ? selEnd : Number(el.value));
        syncInputs(); draw();
      };
      el.onchange = apply;
      el.addEventListener('wheel', (e) => {
        if (el.disabled) return;
        e.preventDefault();
        el.value = String(Math.max(0, Number(el.value || 0) + (e.deltaY < 0 ? 0.05 : -0.05)).toFixed(2));
        apply();
      }, { passive: false });
    };
    bindNum(startIn, true);
    bindNum(endIn, false);

    canvas.addEventListener('pointerdown', (e) => {
      if (!activeTake) return;
      const { x, sec, pps } = pointerSec(e);
      if (x < LABEL_W) return;
      canvas.setPointerCapture?.(e.pointerId);
      const sx = LABEL_W + selStart * pps;
      const ex = LABEL_W + selEnd * pps;
      if (Math.abs(x - sx) <= 8) dragMode = 'left';
      else if (Math.abs(x - ex) <= 8) dragMode = 'right';
      else { dragMode = 'new'; anchorSec = sec; }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragMode || !activeTake) return;
      const { sec } = pointerSec(e);
      if (dragMode === 'left') [selStart, selEnd] = clampRange(snap(sec), selEnd);
      else if (dragMode === 'right') [selStart, selEnd] = clampRange(selStart, snap(sec));
      else [selStart, selEnd] = clampRange(snap(Math.min(anchorSec, sec)), snap(Math.max(anchorSec, sec)));
      syncInputs(); draw();
    });
    const endDrag = () => { dragMode = null; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    playBtn.onclick = async () => {
      if (!activeTake) return;
      infoEl.textContent = 'Seçili parça hazırlanıyor…';
      try {
        const blob = await renderSelectedBlob();
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const ac = AUDIO.ensureContext();
        const buf = await ac.decodeAudioData(bytes.slice().buffer);
        AUDIO.stopAllSounds();
        const src = ac.createBufferSource();
        src.buffer = buf;
        src.connect(ac.destination);
        src.start(0, 0, Math.max(0.05, selEnd - selStart));
        clearTimeout(playTimer);
        infoEl.textContent = `Çalınıyor: ${selStart.toFixed(2)} – ${selEnd.toFixed(2)} sn`;
      } catch {
        infoEl.textContent = 'Parça çalınamadı.';
      }
    };

    toLayerBtn.onclick = async () => {
      if (!activeTake) return;
      infoEl.textContent = 'Parça katman olarak ekleniyor…';
      try {
        const blob = await renderSelectedBlob();
        const bytes = new Uint8Array(await blob.arrayBuffer());
        await api.onAddAudioLayer(bytes, `Perf ${selStart.toFixed(1)}-${selEnd.toFixed(1)}s`, 'audio/wav');
        infoEl.textContent = `Parça (${selStart.toFixed(1)}–${selEnd.toFixed(1)} sn) yeni katman olarak eklendi.`;
      } catch {
        infoEl.textContent = 'Katman oluşturulamadı.';
      }
    };

    toPadBtn.onclick = async () => {
      if (!activeTake) return;
      infoEl.textContent = 'Parça tuşa atanıyor…';
      try {
        const blob = await renderSelectedBlob();
        const bytes = new Uint8Array(await blob.arrayBuffer());
        await api.onAssignPadClip(bytes, `Perf ${selStart.toFixed(1)}-${selEnd.toFixed(1)}s`, 'audio/wav');
        infoEl.textContent = `Parça seçili tuşa atandı.`;
      } catch {
        infoEl.textContent = 'Tuşa atanamadı.';
      }
    };

    wavBtn.onclick = async () => {
      if (!activeTake) return;
      infoEl.textContent = 'WAV oluşturuluyor…';
      try {
        const blob = await renderSelectedBlob();
        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(blob);
        wavDl.href = lastUrl;
        wavDl.hidden = false;
        infoEl.textContent = `Parça WAV hazır (${(blob.size / 1024).toFixed(0)} KB).`;
      } catch {
        infoEl.textContent = 'Parça WAV oluşturulamadı.';
      }
    };
  }

  function open() {
    if (!dlg) return;
    populateSelect();
    wavDl.hidden = true;
    dlg.showModal();
    syncInputs();
    requestAnimationFrame(draw);
  }

  return { init, open, draw };
})();
