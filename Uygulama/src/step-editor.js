/* Native <dialog> detailed step editor (toggle hits, micro-shift ms, velocity, audition) */
const STEP_EDITOR = (() => {
  let dlg = null;
  let getCtx = null;
  let onMutate = null;
  let onAudition = null;
  let layerIdx = 0;
  let soundBrush = 0;
  let showAll = false;
  let selectedHit = null; // { layerIdx, idx } (index in scene.layers[layerIdx].events)

  function init(ctxGetter, mutateCb, auditionCb) {
    getCtx = ctxGetter;
    onMutate = mutateCb;
    onAudition = auditionCb;
    dlg = document.getElementById('dlg-step-editor');

    document.getElementById('step-editor-close').onclick = () => dlg.close();
    document.getElementById('step-bank-select').onchange = (e) => {
      layerIdx = Number(e.target.value) | 0;
      selectedHit = null;
      render();
    };
    const sbSel = document.getElementById('step-sound-select');
    if (sbSel) {
      sbSel.replaceChildren();
      DATA.BANKS.forEach((bName, idx) => sbSel.add(new Option(bName, String(idx))));
      sbSel.onchange = () => {
        soundBrush = Number(sbSel.value) | 0;
        render();
      };
    }
    document.getElementById('step-show-all').onclick = (e) => {
      showAll = !showAll;
      e.currentTarget.setAttribute('aria-pressed', String(showAll));
      render();
    };
    document.getElementById('step-clear-layer').onclick = () => {
      const { doc, scene, pushUndo } = getCtx();
      const ly = scene.layers[layerIdx];
      if (!ly) return;
      pushUndo(layerIdx);
      ly.events = [];
      selectedHit = null;
      onMutate('Katman temizlendi.', doc);
      render();
    };

    const offSlider = document.getElementById('step-offset-ms');
    const offOut = document.getElementById('step-offset-out');
    const velSlider = document.getElementById('step-velocity');
    const velOut = document.getElementById('step-velocity-out');
    const durSlider = document.getElementById('step-duration');
    const durOut = document.getElementById('step-duration-out');

    offSlider.oninput = () => {
      const hit = getSelectedEvent();
      if (!hit) return;
      const { doc, scene } = getCtx();
      const ly = scene.layers[layerIdx];
      const ms = Number(offSlider.value) || 0;
      const stepDurMs = 15000 / doc.bpm;
      const maxSteps = (ly?.beats || scene.beats) * 4;
      const baseStep = Math.round(hit.t) % maxSteps;
      hit.t = DATA.quantizePhase(((baseStep + ms / stepDurMs) % maxSteps + maxSteps) % maxSteps);
      offOut.textContent = `${ms > 0 ? '+' : ''}${ms} ms`;
    };
    offSlider.onchange = () => {
      const { doc } = getCtx();
      onMutate('Vuruş zamanlaması güncellendi.', doc);
      render();
    };

    velSlider.oninput = () => {
      const hit = getSelectedEvent();
      if (!hit) return;
      const pct = Math.max(10, Math.min(100, Number(velSlider.value) || 100));
      hit.v = pct / 100;
      velOut.textContent = `%${pct}`;
    };
    velSlider.onchange = () => {
      const { doc } = getCtx();
      onMutate('Vuruş şiddeti güncellendi.', doc);
      render();
    };

    if (durSlider) {
      durSlider.oninput = () => {
        const hit = getSelectedEvent();
        if (!hit) return;
        const dVal = Math.max(0.25, Math.min(8, Number(durSlider.value) || 1));
        hit.d = Math.round(dVal * 4) / 4;
        durOut.textContent = `${hit.d.toFixed(2)} adım`;
      };
      durSlider.onchange = () => {
        const { doc } = getCtx();
        onMutate('Vuruş süresi güncellendi.', doc);
        render();
      };
    }

    document.getElementById('step-audition').onclick = () => {
      const hit = getSelectedEvent();
      if (!hit) return;
      const { doc } = getCtx();
      const holdSec = hit.d ? (hit.d * (15 / Math.max(50, doc.bpm))) : null;
      onAudition(layerIdx, hit.b ?? soundBrush, hit.k, hit.v ?? 1, holdSec, hit.sy || null);
    };
    document.getElementById('step-delete').onclick = () => {
      if (!selectedHit) return;
      const { doc, scene, pushUndo } = getCtx();
      const ly = scene.layers[selectedHit.layerIdx];
      if (!ly) return;
      pushUndo(selectedHit.layerIdx);
      ly.events.splice(selectedHit.idx, 1);
      selectedHit = null;
      onMutate('Vuruş silindi.', doc);
      render();
    };

    dlg.addEventListener('close', () => {
      dlg.returnValue = '';
    });
  }

  function getSelectedEvent() {
    if (!selectedHit) return null;
    const { scene } = getCtx();
    const list = scene.layers[selectedHit.layerIdx]?.events;
    return list?.[selectedHit.idx] || null;
  }

  function open(activeLayer, activeSoundBank = 0) {
    const { scene } = getCtx();
    layerIdx = Math.max(0, Math.min(scene.layers.length - 1, activeLayer | 0));
    soundBrush = Math.max(0, Math.min(DATA.BANKS.length - 1, activeSoundBank | 0));
    selectedHit = null;
    const sbSel = document.getElementById('step-sound-select');
    if (sbSel) sbSel.value = String(soundBrush);
    render();
    dlg.showModal();
  }

  function render() {
    if (!dlg) return;
    const { doc, scene } = getCtx();
    if (layerIdx >= scene.layers.length) layerIdx = Math.max(0, scene.layers.length - 1);
    const lySel = document.getElementById('step-bank-select');
    lySel.replaceChildren();
    scene.layers.forEach((l, i) => lySel.add(new Option(l.name, String(i))));
    lySel.value = String(layerIdx);

    const ly = scene.layers[layerIdx];
    const maxSteps = (ly?.beats || scene.beats) * 4;
    const list = ly?.events || [];
    const names = DATA.bankNames(soundBrush);
    const isPitchedBank = soundBrush === 1 || soundBrush === 2 || soundBrush === 4 || soundBrush === 5 || soundBrush === 6;
    const effScale = ly?.scale !== null && ly?.scale !== undefined ? ly.scale : (doc.scale || 0);
    const effOct = ly?.octave !== null && ly?.octave !== undefined ? ly.octave : (doc.octave || 0);

    document.getElementById('step-editor-meta').textContent =
      `${scene.name} · ${ly?.name || 'Katman'} · ${ly?.beats || scene.beats} vuruş (${maxSteps} adım) · ${doc.bpm} BPM`;

    const usedPads = new Set(list.filter((e) => (e.b ?? 0) === soundBrush).map((e) => e.k));
    let padsToShow = [];
    if (showAll) {
      padsToShow = Array.from({ length: 16 }, (_, i) => i);
    } else {
      const defaults = soundBrush === 0 ? [12, 13, 14, 8, 9, 4, 5, 6] : [0, 1, 2, 3, 4, 5, 6, 7];
      const set = new Set([...defaults, ...usedPads]);
      padsToShow = [...set].sort((a, b) => a - b);
    }

    const container = document.getElementById('step-grid-container');
    if (ly?.kind === 'audio') {
      const msg = document.createElement('div');
      msg.className = 'a-micro';
      msg.style.padding = '12px';
      msg.textContent = 'Bu bir ses/vokal katmanıdır. Ses seviyesini, pan ve efektlerini sağdaki katman panelinden ayarlayabilirsin.';
      container.replaceChildren(msg);
      updateInspector();
      return;
    }

    const table = document.createElement('div');
    table.className = 'step-table';

    // Header ruler row
    const hdrRow = document.createElement('div');
    hdrRow.className = 'step-row';
    const spacer = document.createElement('div');
    spacer.className = 'step-row-hdr';
    spacer.textContent = `${DATA.BANKS[soundBrush]} / Adım`;
    hdrRow.append(spacer);
    for (let s = 0; s < maxSteps; s++) {
      const c = document.createElement('span');
      c.style.width = '24px';
      c.style.minWidth = '24px';
      c.style.textAlign = 'center';
      c.style.fontSize = '10px';
      c.style.color = s % 4 === 0 ? 'var(--textmark)' : 'var(--sub)';
      c.textContent = s % 4 === 0 ? String(s / 4 + 1) : '·';
      hdrRow.append(c);
    }
    table.append(hdrRow);

    padsToShow.forEach((pad) => {
      const row = document.createElement('div');
      row.className = 'step-row';
      const label = document.createElement('div');
      label.className = 'step-row-hdr';
      const clip = doc.clips?.[DATA.slotKey(soundBrush, pad)];
      const padTitle = clip ? clip.name : (isPitchedBank ? SCALES.getPadLabel(effScale, soundBrush, pad, effOct) : names[pad]);
      label.textContent = `${DATA.KEYS[pad]} · ${padTitle}`;
      row.append(label);

      for (let s = 0; s < maxSteps; s++) {
        const hitIdx = list.findIndex((e) => (e.b ?? 0) === soundBrush && e.k === pad && (Math.round(e.t) % maxSteps) === s);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'step-cell' + (s % 4 === 0 ? ' bar-start' : '') + (hitIdx >= 0 ? ' on' : '');
        if (selectedHit && selectedHit.layerIdx === layerIdx && selectedHit.idx === hitIdx && hitIdx >= 0) {
          btn.classList.add('selected');
        }
        btn.setAttribute('aria-label', `${DATA.KEYS[pad]} ${s + 1}. adım ${hitIdx >= 0 ? 'dolu' : 'boş'}`);
        if (hitIdx >= 0) {
          const pct = Math.round((list[hitIdx].v ?? 1) * 100);
          btn.textContent = pct < 100 ? String(Math.round(pct / 10)) : '●';
        }
        btn.onclick = () => {
          const { doc: d, scene: sc, pushUndo } = getCtx();
          const targetLy = sc.layers[layerIdx];
          if (!targetLy) return;
          pushUndo(layerIdx);
          const curIdx = targetLy.events.findIndex((e) => (e.b ?? 0) === soundBrush && e.k === pad && (Math.round(e.t) % maxSteps) === s);
          if (curIdx >= 0) {
            if (selectedHit && selectedHit.layerIdx === layerIdx && selectedHit.idx === curIdx) {
              targetLy.events.splice(curIdx, 1);
              selectedHit = null;
              onMutate('Vuruş kaldırıldı.', d);
            } else {
              selectedHit = { layerIdx, idx: curIdx };
              onAudition(layerIdx, soundBrush, pad, targetLy.events[curIdx].v ?? 1, null, targetLy.events[curIdx].sy || null);
              updateInspector();
            }
          } else {
            const newEv = { t: s, k: pad, b: soundBrush, v: 1 };
            if (soundBrush === 6 && d.activeSynthId) newEv.sy = d.activeSynthId;
            targetLy.events.push(newEv);
            selectedHit = { layerIdx, idx: targetLy.events.length - 1 };
            onAudition(layerIdx, soundBrush, pad, 1, null, newEv.sy || null);
            onMutate('Vuruş eklendi.', d);
          }
          render();
        };
        row.append(btn);
      }
      table.append(row);
    });

    container.replaceChildren(table);
    updateInspector();
  }

  function updateInspector() {
    const hit = getSelectedEvent();
    const title = document.getElementById('step-sel-title');
    const offSlider = document.getElementById('step-offset-ms');
    const offOut = document.getElementById('step-offset-out');
    const velSlider = document.getElementById('step-velocity');
    const velOut = document.getElementById('step-velocity-out');
    const durSlider = document.getElementById('step-duration');
    const durOut = document.getElementById('step-duration-out');
    const audBtn = document.getElementById('step-audition');
    const delBtn = document.getElementById('step-delete');

    if (!hit) {
      title.textContent = 'Vuruş seçilmedi';
      offSlider.disabled = velSlider.disabled = audBtn.disabled = delBtn.disabled = true;
      if (durSlider) { durSlider.disabled = true; durSlider.value = '1'; durOut.textContent = '1.00 adım'; }
      offSlider.value = '0'; offOut.textContent = '0 ms';
      velSlider.value = '100'; velOut.textContent = '%100';
      return;
    }
    const { doc, scene } = getCtx();
    const maxSteps = (scene.layers[layerIdx]?.beats || scene.beats) * 4;
    const { d, nearest } = DATA.eventOffsetSteps(hit, maxSteps);
    const ms = Math.max(-40, Math.min(40, Math.round(d * (15000 / doc.bpm))));
    const pct = Math.round((hit.v ?? 1) * 100);
    const dur = hit.d != null ? hit.d : 1;
    title.textContent = `${DATA.BANKS[hit.b ?? 0]} · ${DATA.KEYS[hit.k]} · Adım ${nearest + 1}`;
    offSlider.disabled = velSlider.disabled = audBtn.disabled = delBtn.disabled = false;
    if (durSlider) { durSlider.disabled = false; durSlider.value = String(dur); durOut.textContent = `${dur.toFixed(2)} adım`; }
    offSlider.value = String(ms);
    offOut.textContent = `${ms > 0 ? '+' : ''}${ms} ms`;
    velSlider.value = String(pct);
    velOut.textContent = `%${pct}`;
  }

  return { init, open, render };
})();
