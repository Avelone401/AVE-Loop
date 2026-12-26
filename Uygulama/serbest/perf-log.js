/* Free-time Performance Log canvas & segment slicer UI for AVE Loop Serbest */
const PERF_LOG_UI = (() => {
  const LABEL_W = 92;
  const RULER_H = 24;
  const LANE_H = 26;

  let api = null;
  let canvas = null;
  let ctx2d = null;
  let wrapEl = null;
  let logSel = null;
  let logSaveBtn = null;
  let logDelBtn = null;
  let toolBtns = [];
  let snapSel = null;
  let zoomInput = null;
  let fitBtn = null;
  let evBar = null;
  let evLabel = null;
  let evAt = null;
  let evDur = null;
  let evDelBtn = null;
  let startInput = null;
  let endInput = null;
  let selAllBtn = null;
  let playSelBtn = null;
  let toMixerBtn = null;
  let toKeyBtn = null;
  let toStudioBtn = null;
  let trimBtn = null;
  let wavSelBtn = null;
  let wavDl = null;
  let infoEl = null;

  let tool = 'select'; // 'select' | 'edit'
  let pxPerSec = 110;
  let snapSec = 0;
  let selStart = 0;
  let selEnd = 0;
  let playheadSec = null;
  let playingSel = false;
  let selectedEv = null; // { takeIdx, evIdx }
  let hitItems = []; // cached draw boxes for hit-testing
  let dragState = null;

  const snapVal = (sec) => {
    const v = Math.max(0, sec);
    if (snapSec <= 0) return Number(v.toFixed(3));
    return Number((Math.round(v / snapSec) * snapSec).toFixed(3));
  };

  const clampRange = (s, e) => {
    const maxDur = Math.max(0, api ? api.getTotalDuration() : 0);
    if (maxDur <= 0.01) return [0, 0];
    let a = Math.max(0, Math.min(maxDur, Number(s) || 0));
    let b = Math.max(0, Math.min(maxDur, e == null ? maxDur : Number(e)));
    if (b < a) { const t = a; a = b; b = t; }
    if (b - a < 0.05) {
      if (a + 0.05 <= maxDur) b = a + 0.05;
      else a = Math.max(0, b - 0.05);
    }
    return [Number(a.toFixed(2)), Number(b.toFixed(2))];
  };

  function syncRangeInputs() {
    if (!startInput || !endInput) return;
    startInput.value = selStart.toFixed(2);
    endInput.value = selEnd.toFixed(2);
    const maxDur = api ? api.getTotalDuration() : 0;
    const hasData = maxDur > 0.05;
    for (const el of [startInput, endInput, selAllBtn, playSelBtn, toMixerBtn, toKeyBtn, toStudioBtn, trimBtn, wavSelBtn]) {
      if (el) el.disabled = !hasData;
    }
    if (infoEl) {
      infoEl.textContent = hasData
        ? `Seçim: ${selStart.toFixed(2)} – ${selEnd.toFixed(2)} sn (${(selEnd - selStart).toFixed(2)} sn)`
        : 'Kayıt yapınca veya ses ekleyince serbest zaman ızgarası burada görünür.';
    }
  }

  function syncEvBar() {
    if (!evBar) return;
    const takes = api ? api.getTakes() : [];
    if (!selectedEv || !takes[selectedEv.takeIdx] || !takes[selectedEv.takeIdx].events[selectedEv.evIdx]) {
      selectedEv = null;
      evBar.hidden = true;
      return;
    }
    const ev = takes[selectedEv.takeIdx].events[selectedEv.evIdx];
    const lbl = api.getKeyLabel ? api.getKeyLabel(ev) : `Tuş #${(ev.idx | 0) + 1}`;
    evLabel.textContent = `K${selectedEv.takeIdx + 1} · ${lbl}`;
    evAt.value = Number(ev.atSec || 0).toFixed(2);
    evDur.value = Number(ev.durSec || 0.25).toFixed(2);
    evBar.hidden = false;
  }

  function getColors() {
    const el = api?.getRootEl?.() || document.getElementById('ave-serbest') || document.documentElement;
    const cs = getComputedStyle(el);
    return {
      screen: cs.getPropertyValue('--screen').trim() || '#e4e4e7',
      panel: cs.getPropertyValue('--panel').trim() || '#dbdbdb',
      edge: cs.getPropertyValue('--edge').trim() || '#27292a',
      low: cs.getPropertyValue('--low').trim() || '#8f8f96',
      sub: cs.getPropertyValue('--sub').trim() || '#47474e',
      ink: cs.getPropertyValue('--ink').trim() || '#111113',
      mark: cs.getPropertyValue('--mark').trim() || '#ba3b52',
      textmark: cs.getPropertyValue('--textmark').trim() || '#8a1c34',
      tint: cs.getPropertyValue('--tint').trim() || '#f3d9df',
      onCustom: cs.getPropertyValue('--on-custom').trim() || '#fff'
    };
  }

  function buildLanes() {
    const takes = api ? api.getTakes() : [];
    const audios = api ? api.getAudioTracks() : [];
    const lanes = [];
    const noteLaneMap = new Map();

    takes.forEach((tk, takeIdx) => {
      (tk.events || []).forEach((ev, evIdx) => {
        const key = `${takeIdx}_${ev.idx}`;
        if (!noteLaneMap.has(key)) {
          const lbl = api.getKeyLabel ? api.getKeyLabel(ev) : `Tuş ${(ev.idx | 0) + 1}`;
          const lane = { kind: 'note', takeIdx, keyIdx: ev.idx, label: `K${takeIdx + 1}·${lbl}`, items: [] };
          noteLaneMap.set(key, lane);
          lanes.push(lane);
        }
        noteLaneMap.get(key).items.push({ takeIdx, evIdx, ev });
      });
    });

    audios.forEach((ch, audioIdx) => {
      lanes.push({
        kind: 'audio',
        audioIdx,
        ch,
        label: `${ch.kind || 'Ses'}·${ch.name}`.slice(0, 14)
      });
    });
    return lanes;
  }

  function draw() {
    if (!canvas || !ctx2d || !api) return;
    const lanes = buildLanes();
    const totalDur = Math.max(2, api.getTotalDuration() + 0.5);
    const wrapW = wrapEl ? Math.max(260, wrapEl.clientWidth - 2) : 880;
    const w = Math.max(wrapW, Math.ceil(totalDur * pxPerSec) + LABEL_W);
    const h = RULER_H + Math.max(3, lanes.length) * LANE_H;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;

    const c = getColors();
    hitItems = [];

    // Background
    ctx2d.fillStyle = c.screen;
    ctx2d.fillRect(0, 0, w, h);

    // Ruler bar
    ctx2d.fillStyle = c.panel;
    ctx2d.fillRect(0, 0, w, RULER_H);
    ctx2d.fillStyle = c.edge;
    ctx2d.fillRect(0, RULER_H - 1, w, 1);

    // Grid lines (ruler & snap)
    const gridStep = snapSec > 0 ? snapSec : 0.5;
    const labelStep = pxPerSec * 0.5 >= 48 ? 0.5 : 1.0;
    ctx2d.font = '10px Verdana, sans-serif';
    for (let t = 0; t <= totalDur + 0.001; t += gridStep) {
      const x = Math.round(LABEL_W + t * pxPerSec);
      if (x > w) break;
      const isMajor = Math.abs(t / labelStep - Math.round(t / labelStep)) < 0.01;
      ctx2d.strokeStyle = isMajor ? c.low : c.panel;
      ctx2d.lineWidth = 1;
      ctx2d.beginPath();
      ctx2d.moveTo(x + 0.5, RULER_H);
      ctx2d.lineTo(x + 0.5, h);
      ctx2d.stroke();
      if (isMajor) {
        ctx2d.fillStyle = c.edge;
        ctx2d.fillRect(x, RULER_H - 6, 1, 6);
        ctx2d.fillStyle = c.sub;
        ctx2d.fillText(`${t.toFixed(labelStep < 1 ? 1 : 0)}s`, x + 3, 15);
      }
    }

    // Selection tint behind items
    if (selEnd > selStart + 0.01) {
      const sx = LABEL_W + selStart * pxPerSec;
      const ex = LABEL_W + selEnd * pxPerSec;
      ctx2d.fillStyle = c.mark;
      ctx2d.globalAlpha = 0.14;
      ctx2d.fillRect(sx, RULER_H, Math.max(2, ex - sx), h - RULER_H);
      ctx2d.globalAlpha = 1;
    }

    const clips = api.getClipBuffers();
    lanes.forEach((lane, li) => {
      const y = RULER_H + li * LANE_H;
      // Lane separator
      ctx2d.strokeStyle = c.low;
      ctx2d.globalAlpha = 0.45;
      ctx2d.beginPath();
      ctx2d.moveTo(0, y + LANE_H - 0.5);
      ctx2d.lineTo(w, y + LANE_H - 0.5);
      ctx2d.stroke();
      ctx2d.globalAlpha = 1;

      if (lane.kind === 'note') {
        lane.items.forEach(({ takeIdx, evIdx, ev }) => {
          const x = LABEL_W + Math.max(0, ev.atSec) * pxPerSec;
          const bw = Math.max(8, Math.max(0.05, ev.durSec || 0.25) * pxPerSec);
          const by = y + 3;
          const bh = LANE_H - 6;
          const isSel = selectedEv && selectedEv.takeIdx === takeIdx && selectedEv.evIdx === evIdx;

          ctx2d.fillStyle = isSel ? c.textmark : c.mark;
          ctx2d.fillRect(x, by, bw, bh);
          ctx2d.strokeStyle = isSel ? c.ink : c.edge;
          ctx2d.lineWidth = isSel ? 2 : 1;
          ctx2d.strokeRect(x + 0.5, by + 0.5, bw - 1, bh - 1);

          // Resize grip on right edge
          if (tool === 'edit') {
            ctx2d.fillStyle = c.onCustom;
            ctx2d.fillRect(x + bw - 4, by + 4, 2, bh - 8);
          }

          if (bw > 24) {
            ctx2d.fillStyle = c.onCustom;
            ctx2d.font = 'bold 10px Verdana, sans-serif';
            ctx2d.save();
            ctx2d.beginPath();
            ctx2d.rect(x + 3, by, bw - 8, bh);
            ctx2d.clip();
            const lbl = api.getKeyLabel ? api.getKeyLabel(ev) : `#${ev.idx + 1}`;
            ctx2d.fillText(lbl, x + 4, by + 13);
            ctx2d.restore();
          }

          hitItems.push({ type: 'note', takeIdx, evIdx, x, y: by, w: bw, h: bh, ev });
        });
      } else {
        const ch = lane.ch;
        const clip = clips.get(ch.blobId);
        const buf = clip?.buffer || clip;
        if (buf && buf.duration) {
          const chDur = SERBEST_AUDIO.channelTimelineDuration(ch, buf);
          const x = LABEL_W + Math.max(0, Number(ch.offsetSec) || 0) * pxPerSec;
          const bw = Math.max(10, chDur * pxPerSec);
          const by = y + 3;
          const bh = LANE_H - 6;

          ctx2d.fillStyle = c.tint;
          ctx2d.fillRect(x, by, bw, bh);
          ctx2d.strokeStyle = c.textmark;
          ctx2d.lineWidth = 1;
          ctx2d.strokeRect(x + 0.5, by + 0.5, bw - 1, bh - 1);

          // Waveform peaks respecting trimStartSec/trimEndSec
          const data = buf.getChannelData(0);
          const sr = buf.sampleRate;
          const rate = Math.max(0.5, Math.min(2.0, Number(ch.rate) || 1));
          const ts = Math.max(0, Math.min(buf.duration, Number(ch.trimStartSec) || 0));
          const te = ch.trimEndSec != null ? Math.max(ts, Math.min(buf.duration, Number(ch.trimEndSec))) : buf.duration;
          const startSample = Math.floor(ts * sr);
          const spanSamples = Math.max(1, Math.floor((te - ts) * sr));
          const drawCols = Math.max(1, Math.floor(bw - 2));
          const mid = by + bh / 2;
          ctx2d.fillStyle = c.textmark;
          for (let px = 0; px < drawCols; px++) {
            const sIdx = startSample + Math.floor((px / drawCols) * spanSamples);
            const eIdx = Math.min(data.length, sIdx + Math.max(1, Math.floor(spanSamples / drawCols)));
            let peak = 0;
            const stride = Math.max(1, Math.floor((eIdx - sIdx) / 6));
            for (let i = sIdx; i < eIdx; i += stride) {
              const a = Math.abs(data[i] || 0);
              if (a > peak) peak = a;
            }
            const amp = Math.max(1, peak * (bh * 0.44));
            ctx2d.fillRect(x + 1 + px, mid - amp, 1, amp * 2);
          }

          void rate;
          hitItems.push({ type: 'audio', audioIdx: lane.audioIdx, x, y: by, w: bw, h: bh, ch });
        }
      }
    });

    // Empty hint
    if (!lanes.length) {
      ctx2d.fillStyle = c.sub;
      ctx2d.font = '12px Verdana, sans-serif';
      ctx2d.fillText('Henüz kayıt yok — Performans Kaydet veya Vokal Kaydet ile başla.', LABEL_W + 14, RULER_H + 42);
    }

    // Left sticky-look lane labels background drawn last over overflow edges
    ctx2d.fillStyle = c.panel;
    ctx2d.fillRect(0, RULER_H, LABEL_W, h - RULER_H);
    ctx2d.fillStyle = c.edge;
    ctx2d.fillRect(LABEL_W - 1, 0, 1, h);
    ctx2d.fillStyle = c.sub;
    ctx2d.font = 'bold 10px Verdana, sans-serif';
    ctx2d.fillText('KANAL / TUŞ', 6, 15);
    lanes.forEach((lane, li) => {
      const y = RULER_H + li * LANE_H;
      ctx2d.fillStyle = c.ink;
      ctx2d.font = 'bold 11px Verdana, sans-serif';
      ctx2d.fillText(lane.label, 6, y + 17);
      ctx2d.strokeStyle = c.low;
      ctx2d.globalAlpha = 0.45;
      ctx2d.beginPath();
      ctx2d.moveTo(0, y + LANE_H - 0.5);
      ctx2d.lineTo(LABEL_W, y + LANE_H - 0.5);
      ctx2d.stroke();
      ctx2d.globalAlpha = 1;
    });

    // Selection handles on top
    if (selEnd > selStart + 0.01) {
      const sx = LABEL_W + selStart * pxPerSec;
      const ex = LABEL_W + selEnd * pxPerSec;
      ctx2d.fillStyle = c.textmark;
      ctx2d.fillRect(sx - 1, 0, 2, h);
      ctx2d.fillRect(ex - 1, 0, 2, h);
      ctx2d.fillRect(sx - 4, 0, 8, 8);
      ctx2d.fillRect(ex - 4, 0, 8, 8);
    }

    // Live playhead
    if (playheadSec != null && playheadSec >= 0) {
      const px = LABEL_W + playheadSec * pxPerSec;
      ctx2d.fillStyle = c.ink;
      ctx2d.fillRect(px - 1, 0, 2, h);
    }
  }

  function pointerPos(e) {
    const r = canvas.getBoundingClientRect();
    const sx = canvas.width / Math.max(1, r.width);
    const sy = canvas.height / Math.max(1, r.height);
    const x = (e.clientX - r.left) * sx;
    const y = (e.clientY - r.top) * sy;
    return { x, y, sec: Math.max(0, (x - LABEL_W) / pxPerSec) };
  }

  function hitTest(x, y) {
    for (let i = hitItems.length - 1; i >= 0; i--) {
      const it = hitItems[i];
      if (x >= it.x && x <= it.x + it.w && y >= it.y && y <= it.y + it.h) {
        return { ...it, isRightEdge: it.type === 'note' && x >= it.x + it.w - 10 };
      }
    }
    return null;
  }

  function bindCanvasEvents() {
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      const { x, y, sec } = pointerPos(e);
      if (x < LABEL_W) return;
      canvas.setPointerCapture?.(e.pointerId);

      const sx = LABEL_W + selStart * pxPerSec;
      const ex = LABEL_W + selEnd * pxPerSec;
      const nearLeft = selEnd > selStart && Math.abs(x - sx) <= 8;
      const nearRight = selEnd > selStart && Math.abs(x - ex) <= 8;
      const hit = hitTest(x, y);

      if (tool === 'edit' && hit) {
        if (hit.type === 'note') {
          selectedEv = { takeIdx: hit.takeIdx, evIdx: hit.evIdx };
          syncEvBar();
          dragState = {
            mode: hit.isRightEdge ? 'resize-note' : 'move-note',
            startX: x,
            startSec: sec,
            origAt: hit.ev.atSec,
            origDur: hit.ev.durSec,
            ev: hit.ev
          };
          draw();
          return;
        }
        if (hit.type === 'audio') {
          dragState = {
            mode: 'move-audio',
            startSec: sec,
            origOffset: Number(hit.ch.offsetSec) || 0,
            ch: hit.ch
          };
          return;
        }
      }

      if (tool === 'select' && (nearLeft || nearRight)) {
        dragState = { mode: nearLeft ? 'sel-left' : 'sel-right', startX: x, moved: false };
        return;
      }

      dragState = { mode: 'sel-new', anchorSec: sec, startX: x, hit, moved: false };
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!dragState) return;
      const { x, sec } = pointerPos(e);
      if (Math.abs(x - (dragState.startX || x)) > 3) dragState.moved = true;

      if (dragState.mode === 'move-note') {
        dragState.ev.atSec = snapVal(Math.max(0, dragState.origAt + (sec - dragState.startSec)));
        syncEvBar(); draw();
      } else if (dragState.mode === 'resize-note') {
        const nextDur = dragState.origDur + (sec - dragState.startSec);
        dragState.ev.durSec = Math.max(0.06, Math.min(12, snapSec > 0 ? snapVal(nextDur) : Number(nextDur.toFixed(3))));
        syncEvBar(); draw();
      } else if (dragState.mode === 'move-audio') {
        dragState.ch.offsetSec = snapVal(Math.max(0, dragState.origOffset + (sec - dragState.startSec)));
        draw();
      } else if (dragState.mode === 'sel-left') {
        [selStart, selEnd] = clampRange(snapVal(sec), selEnd);
        syncRangeInputs(); draw();
      } else if (dragState.mode === 'sel-right') {
        [selStart, selEnd] = clampRange(selStart, snapVal(sec));
        syncRangeInputs(); draw();
      } else if (dragState.mode === 'sel-new' && dragState.moved) {
        const a = Math.min(dragState.anchorSec, sec);
        const b = Math.max(dragState.anchorSec, sec);
        [selStart, selEnd] = clampRange(snapVal(a), snapVal(b));
        syncRangeInputs(); draw();
      }
    });

    const endDrag = () => {
      if (!dragState) return;
      const st = dragState;
      dragState = null;
      if (st.mode === 'move-note' || st.mode === 'resize-note' || st.mode === 'move-audio') {
        api.onMutated?.();
      } else if (st.mode === 'sel-new' && !st.moved) {
        if (st.hit && st.hit.type === 'note') {
          selectedEv = { takeIdx: st.hit.takeIdx, evIdx: st.hit.evIdx };
          syncEvBar();
          draw();
        } else {
          selectedEv = null;
          syncEvBar();
          draw();
        }
      }
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener('contextmenu', (e) => {
      const { x, y } = pointerPos(e);
      const hit = hitTest(x, y);
      if (hit && hit.type === 'note') {
        e.preventDefault();
        const tk = api.getTakes()[hit.takeIdx];
        if (tk && tk.events) {
          tk.events.splice(hit.evIdx, 1);
          selectedEv = null;
          syncEvBar();
          api.onMutated?.();
          draw();
        }
      }
    });
  }

  function init(config) {
    api = config;
    canvas = document.getElementById('s-log-canvas');
    if (!canvas) return;
    ctx2d = canvas.getContext('2d');
    wrapEl = canvas.parentElement;
    logSel = document.getElementById('s-log-select');
    logSaveBtn = document.getElementById('s-log-save');
    logDelBtn = document.getElementById('s-log-del');
    toolBtns = [...document.querySelectorAll('#s-log-tool button')];
    snapSel = document.getElementById('s-log-snap');
    zoomInput = document.getElementById('s-log-zoom');
    fitBtn = document.getElementById('s-log-fit');
    evBar = document.getElementById('s-log-ev-bar');
    evLabel = document.getElementById('s-log-ev-label');
    evAt = document.getElementById('s-log-ev-at');
    evDur = document.getElementById('s-log-ev-dur');
    evDelBtn = document.getElementById('s-log-ev-del');
    startInput = document.getElementById('s-log-start');
    endInput = document.getElementById('s-log-end');
    selAllBtn = document.getElementById('s-log-sel-all');
    playSelBtn = document.getElementById('s-log-play-sel');
    toMixerBtn = document.getElementById('s-log-to-mixer');
    toKeyBtn = document.getElementById('s-log-to-key');
    toStudioBtn = document.getElementById('s-log-to-studio');
    trimBtn = document.getElementById('s-log-trim');
    wavSelBtn = document.getElementById('s-log-wav-sel');
    wavDl = document.getElementById('s-log-wav-dl');
    infoEl = document.getElementById('s-log-info');

    bindCanvasEvents();

    logSel.onchange = () => {
      logDelBtn.disabled = !logSel.value;
      if (logSel.value) api.onSelectArchive?.(logSel.value);
    };
    logSaveBtn.onclick = () => api.onSaveArchive?.();
    logDelBtn.onclick = () => { if (logSel.value) api.onDeleteArchive?.(logSel.value); };

    toolBtns.forEach((b) => {
      b.onclick = () => {
        tool = b.dataset.ltool;
        toolBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        canvas.style.cursor = tool === 'edit' ? 'grab' : 'crosshair';
        draw();
      };
    });

    snapSel.onchange = () => { snapSec = Number(snapSel.value) || 0; draw(); };
    zoomInput.oninput = () => {
      pxPerSec = Math.max(40, Math.min(280, Number(zoomInput.value) || 110));
      zoomInput.style.setProperty('--f', `${Math.round(((pxPerSec - 40) / 240) * 100)}%`);
      draw();
    };
    zoomInput.style.setProperty('--f', `${Math.round(((pxPerSec - 40) / 240) * 100)}%`);
    fitBtn.onclick = () => {
      const dur = Math.max(1, api.getTotalDuration() + 0.3);
      const avail = Math.max(160, (wrapEl?.clientWidth || 720) - LABEL_W - 16);
      pxPerSec = Math.max(40, Math.min(280, Math.round(avail / dur)));
      zoomInput.value = String(pxPerSec);
      zoomInput.style.setProperty('--f', `${Math.round(((pxPerSec - 40) / 240) * 100)}%`);
      draw();
    };

    const bindNum = (el, isStart) => {
      const apply = () => {
        const s = isStart ? Number(el.value) : selStart;
        const e = isStart ? selEnd : Number(el.value);
        [selStart, selEnd] = clampRange(s, e);
        syncRangeInputs(); draw();
      };
      el.onchange = apply;
      el.addEventListener('wheel', (e) => {
        if (el.disabled) return;
        e.preventDefault();
        const step = e.shiftKey ? 0.25 : 0.05;
        el.value = String(Math.max(0, Number(el.value || 0) + (e.deltaY < 0 ? step : -step)).toFixed(2));
        apply();
      }, { passive: false });
    };
    bindNum(startInput, true);
    bindNum(endInput, false);

    selAllBtn.onclick = () => { setRange(0, api.getTotalDuration()); };
    playSelBtn.onclick = () => {
      if (playingSel) api.onStopPlay?.();
      else api.onPlayRange?.(selStart, selEnd);
    };
    toMixerBtn.onclick = () => api.onExtractToMixer?.(selStart, selEnd);
    toKeyBtn.onclick = () => api.onExtractToKey?.(selStart, selEnd);
    if (toStudioBtn) toStudioBtn.onclick = () => api.onSendRangeToStudio?.(selStart, selEnd);
    trimBtn.onclick = () => api.onTrimKeep?.(selStart, selEnd);
    wavSelBtn.onclick = () => api.onExportRangeWav?.(selStart, selEnd);

    evAt.onchange = () => {
      if (!selectedEv) return;
      const ev = api.getTakes()[selectedEv.takeIdx]?.events[selectedEv.evIdx];
      if (!ev) return;
      ev.atSec = Math.max(0, Number(Number(evAt.value || 0).toFixed(3)));
      api.onMutated?.(); draw();
    };
    evDur.onchange = () => {
      if (!selectedEv) return;
      const ev = api.getTakes()[selectedEv.takeIdx]?.events[selectedEv.evIdx];
      if (!ev) return;
      ev.durSec = Math.max(0.06, Math.min(12, Number(Number(evDur.value || 0.25).toFixed(3))));
      api.onMutated?.(); draw();
    };
    evDelBtn.onclick = () => {
      if (!selectedEv) return;
      const tk = api.getTakes()[selectedEv.takeIdx];
      if (tk && tk.events) tk.events.splice(selectedEv.evIdx, 1);
      selectedEv = null;
      syncEvBar(); api.onMutated?.(); draw();
    };

    refresh(true);
  }

  function refresh(resetRangeIfEmpty = false) {
    if (!api) return;
    const dur = api.getTotalDuration();
    if (dur <= 0.05) {
      selStart = 0; selEnd = 0; selectedEv = null;
    } else if (resetRangeIfEmpty || selEnd <= 0.05 || selEnd > dur + 0.01) {
      [selStart, selEnd] = clampRange(resetRangeIfEmpty ? 0 : selStart, dur);
    }
    syncRangeInputs();
    syncEvBar();
    draw();
  }

  function setRange(s, e) {
    [selStart, selEnd] = clampRange(s, e);
    syncRangeInputs();
    draw();
  }

  function setPlayhead(secOrNull) {
    playheadSec = secOrNull;
    draw();
  }

  function setArchiveList(logs, activeId) {
    if (!logSel) return;
    logSel.replaceChildren(new Option('Kayıtlı performanslar…', ''));
    (logs || []).forEach((l) => logSel.add(new Option(l.name || 'Performans', l.id)));
    logSel.value = activeId && (logs || []).some((l) => l.id === activeId) ? activeId : '';
    logDelBtn.disabled = !logSel.value;
  }

  function setPlayingSelection(on) {
    playingSel = !!on;
    if (!playSelBtn) return;
    playSelBtn.setAttribute('aria-pressed', String(playingSel));
    playSelBtn.textContent = playingSel ? '■ Durdur' : '▶ Parçayı Dinle';
  }

  function setRangeWavReady(url, sizeBytes) {
    if (!wavDl) return;
    wavDl.href = url;
    wavDl.hidden = false;
    if (infoEl) infoEl.textContent = `Parça WAV hazır (${(sizeBytes / 1024).toFixed(0)} KB).`;
  }

  function setInfo(text) {
    if (infoEl) infoEl.textContent = text;
  }

  return {
    init,
    refresh,
    draw,
    setRange,
    getRange: () => [selStart, selEnd],
    setPlayhead,
    setArchiveList,
    setPlayingSelection,
    setRangeWavReady,
    setInfo
  };
})();
