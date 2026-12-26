/* Native <dialog> detailed step editor (toggle hits, micro-shift ms, velocity, audition) */
const STEP_EDITOR = (() => {
  let dlg = null;
  let getCtx = null;
  let onMutate = null;
  let onAudition = null;
  let bank = 0;
  let showAll = false;
  let selectedHit = null; // { bank, idx } (index in scene.events[bank])

  function init(ctxGetter, mutateCb, auditionCb) {
    getCtx = ctxGetter;
    onMutate = mutateCb;
    onAudition = auditionCb;
    dlg = document.getElementById('dlg-step-editor');

    document.getElementById('step-editor-close').onclick = () => dlg.close();
    document.getElementById('step-bank-select').onchange = (e) => {
      bank = Number(e.target.value) | 0;
      selectedHit = null;
      render();
    };
    document.getElementById('step-show-all').onclick = (e) => {
      showAll = !showAll;
      e.currentTarget.setAttribute('aria-pressed', String(showAll));
      render();
    };
    document.getElementById('step-clear-layer').onclick = () => {
      const { doc, scene, pushUndo } = getCtx();
      pushUndo(bank);
      scene.events[bank] = [];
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
      const ms = Number(offSlider.value) || 0;
      const stepDurMs = 15000 / doc.bpm;
      const maxSteps = scene.layerBeats[bank] * 4;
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
      onAudition(bank, hit.k, hit.v ?? 1, holdSec);
    };
    document.getElementById('step-delete').onclick = () => {
      if (!selectedHit) return;
      const { doc, scene, pushUndo } = getCtx();
      pushUndo(bank);
      scene.events[bank].splice(selectedHit.idx, 1);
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
    const list = scene.events[selectedHit.bank];
    return list?.[selectedHit.idx] || null;
  }

  function open(activeBank) {
    bank = activeBank;
    selectedHit = null;
    document.getElementById('step-bank-select').value = String(bank);
    render();
    dlg.showModal();
  }

  function render() {
    if (!dlg) return;
    const { doc, scene } = getCtx();
    const maxSteps = scene.layerBeats[bank] * 4;
    const list = scene.events[bank] || [];
    const names = DATA.bankNames(bank);

    document.getElementById('step-editor-meta').textContent =
      `${scene.name} · ${DATA.BANKS[bank]} · ${scene.layerBeats[bank]} vuruş (${maxSteps} adım) · ${doc.bpm} BPM`;

    const usedPads = new Set(list.map((e) => e.k));
    let padsToShow = [];
    if (showAll) {
      padsToShow = Array.from({ length: 16 }, (_, i) => i);
    } else {
      const defaults = bank === 0 ? [12, 13, 14, 8, 9, 4, 5, 6] : [0, 1, 2, 3, 4, 5, 6, 7];
      const set = new Set([...defaults, ...usedPads]);
      padsToShow = [...set].sort((a, b) => a - b);
    }

    const container = document.getElementById('step-grid-container');
    const table = document.createElement('div');
    table.className = 'step-table';

    // Header ruler row
    const hdrRow = document.createElement('div');
    hdrRow.className = 'step-row';
    const spacer = document.createElement('div');
    spacer.className = 'step-row-hdr';
    spacer.textContent = 'Tuş / Adım';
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
      const clip = doc.clips?.[DATA.slotKey(bank, pad)];
      label.textContent = `${DATA.KEYS[pad]} · ${clip ? clip.name : names[pad]}`;
      row.append(label);

      for (let s = 0; s < maxSteps; s++) {
        const hitIdx = list.findIndex((e) => e.k === pad && (Math.round(e.t) % maxSteps) === s);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'step-cell' + (s % 4 === 0 ? ' bar-start' : '') + (hitIdx >= 0 ? ' on' : '');
        if (selectedHit && selectedHit.bank === bank && selectedHit.idx === hitIdx && hitIdx >= 0) {
          btn.classList.add('selected');
        }
        btn.setAttribute('aria-label', `${DATA.KEYS[pad]} ${s + 1}. adım ${hitIdx >= 0 ? 'dolu' : 'boş'}`);
        if (hitIdx >= 0) {
          const pct = Math.round((list[hitIdx].v ?? 1) * 100);
          btn.textContent = pct < 100 ? String(Math.round(pct / 10)) : '●';
        }
        btn.onclick = () => {
          const { doc: d, scene: sc, pushUndo } = getCtx();
          pushUndo(bank);
          const curIdx = sc.events[bank].findIndex((e) => e.k === pad && (Math.round(e.t) % maxSteps) === s);
          if (curIdx >= 0) {
            if (selectedHit && selectedHit.idx === curIdx) {
              sc.events[bank].splice(curIdx, 1);
              selectedHit = null;
              onMutate('Vuruş kaldırıldı.', d);
            } else {
              selectedHit = { bank, idx: curIdx };
              onAudition(bank, pad, sc.events[bank][curIdx].v ?? 1);
              updateInspector();
            }
          } else {
            sc.events[bank].push({ t: s, k: pad, v: 1 });
            selectedHit = { bank, idx: sc.events[bank].length - 1 };
            onAudition(bank, pad, 1);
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
    const maxSteps = scene.layerBeats[bank] * 4;
    const { d, nearest } = DATA.eventOffsetSteps(hit, maxSteps);
    const ms = Math.max(-40, Math.min(40, Math.round(d * (15000 / doc.bpm))));
    const pct = Math.round((hit.v ?? 1) * 100);
    const dur = hit.d != null ? hit.d : 1;
    title.textContent = `${DATA.KEYS[hit.k]} · Adım ${nearest + 1}`;
    offSlider.disabled = velSlider.disabled = audBtn.disabled = delBtn.disabled = false;
    if (durSlider) { durSlider.disabled = false; durSlider.value = String(dur); durOut.textContent = `${dur.toFixed(2)} adım`; }
    offSlider.value = String(ms);
    offOut.textContent = `${ms > 0 ? '+' : ''}${ms} ms`;
    velSlider.value = String(pct);
    velOut.textContent = `%${pct}`;
  }

  return { init, open, render };
})();
