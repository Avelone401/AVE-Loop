/* AVE Loop Serbest V2 — Custom grid, left-click modes, saved layouts, multi-layer per-key FX & multi-channel mixer */
(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  const root = $('#ave-serbest');
  const isEmbedded = root.dataset.embedded === 'true' && typeof AVE_BRIDGE !== 'undefined';
  const themeSel = $('#s-look');
  const toneInput = $('#s-tone');
  const defaultTone = toneInput.defaultValue;
  const kitSel = $('#s-kit');
  const scaleSel = $('#s-scale');
  const octOut = $('#s-oct-out');
  const surfaceEl = $('#s-surface');
  const scopeCanvas = $('#s-scope');
  const scopeCtx = scopeCanvas.getContext('2d');
  const nowNoteEl = $('#s-now-note');
  const recInfoEl = $('#s-rec-info');

  const chordBtn = $('#s-chord');
  const sustainBtn = $('#s-sustain');
  const latchBtn = $('#s-latch');
  const modeWideBtn = $('#s-mode-wide');
  const modePadBtn = $('#s-mode-pad');
  const micBtn = $('#s-mic-btn');
  const sampleFile = $('#s-sample-file');
  const sampleClearBtn = $('#s-sample-clear');

  const colsSel = $('#s-grid-cols');
  const rowsSel = $('#s-grid-rows');
  const layoutSel = $('#s-layout-select');
  const layoutNameInput = $('#s-layout-name');
  const layoutDelBtn = $('#s-layout-del');
  const editKeyBtn = $('#s-edit-key-btn');
  const keyPanel = $('#s-key-panel');
  const skTitle = $('#sk-title');
  const skLabel = $('#sk-label');
  const skColor = $('#sk-color');
  const skRemapBtn = $('#sk-remap-btn');
  const skPasteBtn = $('#sk-paste');
  const skLayersList = $('#sk-layers-list');

  const volSlider = $('#s-vol');
  const revSlider = $('#s-reverb');
  const filtSlider = $('#s-filter');
  const delSlider = $('#s-delay');
  const tapeBtn = $('#s-tape');
  const driveBtn = $('#s-drive');

  const recBtn = $('#s-rec');
  const overdubBtn = $('#s-overdub');
  const playBtn = $('#s-play');
  const loopRecBtn = $('#s-loop-rec');
  const undoBtn = $('#s-undo');
  const clearBtn = $('#s-clear');
  const wavBtn = $('#s-wav');
  const wavDl = $('#s-wav-dl');
  const wavSaveBtn = $('#s-wav-save');

  const addTrackFile = $('#s-add-track-file');
  const addMicTrackBtn = $('#s-add-mic-track');
  const mixToStudioBtn = $('#s-mix-to-studio');
  const logToStudioBtn = $('#s-log-to-studio');
  const mixerListEl = $('#s-mixer-list');
  const mixerCountEl = $('#s-mixer-count');
  if (isEmbedded) {
    if (mixToStudioBtn) mixToStudioBtn.hidden = false;
    if (logToStudioBtn) logToStudioBtn.hidden = false;
  }

  const vocalRecBtn = $('#s-vocal-rec');
  const vocalBackingChk = $('#s-vocal-backing');
  const vocalCountInChk = $('#s-vocal-countin');
  const vocalPresetSel = $('#s-vocal-preset');
  const vocalMonitorBtn = $('#s-vocal-monitor');
  const vocalMeter = $('#s-vocal-meter');
  const vocalMeterFill = $('#s-vocal-meter-fill');
  const vocalStatusEl = $('#s-vocal-status');

  const VOCAL_PRESETS = {
    clean: [[11, 40, 1], [4, 25, 1]],
    studio: [[11, 45, 1], [6, 32, 1], [4, 25, 1]],
    lofi: [[9, 42, 1], [0, 22, 1]],
    radio: [[5, 58, 1], [8, 25, 1]],
    space: [[6, 55, 1], [7, 32, 1], [10, 28, 1]],
    raw: []
  };

  const DEFAULT_HOTKEYS = [...'1234567890QWERTYUIOPASDFGHJKLZXCVBNM'];
  const WIDE_HOTKEYS = [...'1234567QWERTYUASDFGHJZXCVBNM'];
  const PAD_HOTKEYS = [...'1234QWERASDFZXCV'];
  const KIT_NAMES = ['Akustik', 'Elektronik', '808', 'Lo-fi', 'Synthwave', 'Orkestra', '8-Bit', 'Anadolu'];
  const DRUM_NAMES = [
    'Çan', 'Marakas', 'Tef', 'Gong', 'İnce tom', 'Orta tom', 'Pes tom', 'Bongo',
    'Kapalı zil', 'Açık zil', 'Büyük zil', 'Baget', 'Kick', 'Trampet', 'Alkış', 'Djembe'
  ];
  const LOOP_NAMES = [
    'Yağmur', 'Dalga', 'Plak', 'Sokak', 'Koro', 'Nefes', 'Islık', 'Uğultu',
    'Gitar', 'Piyano', 'Yaylı', 'Org', 'Davul', 'Ziller', 'Bas', 'Tef'
  ];
  const NOTE_TR = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];

  const clone = (x) => JSON.parse(JSON.stringify(x));
  const mark = (el, on) => el.setAttribute('aria-pressed', String(!!on));
  const setSlider = (el, v) => {
    el.value = String(v);
    el.style.setProperty('--f', `${v}%`);
    if (el.nextElementSibling && el.nextElementSibling.tagName === 'OUTPUT') {
      el.nextElementSibling.textContent = `%${v}`;
    }
  };

  // Global state
  let bank = 2; // Melodi
  let kit = 0;
  let scale = 0;
  let octave = 0;
  let chordMode = false;
  let sustainMode = false;
  let latchMode = false;
  let tapeOn = false;
  let driveOn = false;

  // Grid & Left-click mode & Key configs
  let cols = 7;
  let rows = 4;
  let clickMode = 'play'; // 'play' | 'edit' | 'delete' | 'swap'
  let swapSourceIdx = null;
  let selectedKeyIdx = 0;
  let remapListening = false;
  let copiedKeyCfg = null;
  let keyConfigs = [];
  let savedLayouts = [];

  function initKeyConfigs(hotkeyPool = WIDE_HOTKEYS) {
    keyConfigs = Array.from({ length: 50 }, (_, i) =>
      SERBEST_AUDIO.defaultKeyConfig(i, hotkeyPool[i] || DEFAULT_HOTKEYS[i] || '')
    );
  }
  initKeyConfigs(WIDE_HOTKEYS);

  // Clips / custom sample / audio mixer channels
  const clipBuffers = new Map(); // id -> { id, name, buffer, baseMidi }
  let customSample = null; // global pitch-spread sample
  let noteTakes = []; // [{ id, name, vol, pan, muted, solo, sendMasterFx, fxChain, events: [...] }]
  let audioTracks = []; // [{ id, name, kind:'Ses'|'Mikrofon', blobId, vol, pan, muted, solo, rate, offsetSec, sendMasterFx, fxChain }]

  // Live audio engine
  let ac = null;
  let dryMasterIn = null;
  let wetMasterIn = null;
  let masterOut = null;
  let masterFxChain = null;
  let limiter = null;
  let analyser = null;
  let timeBuf = null;
  let scopeRaf = 0;
  const activeVoices = new Map(); // token -> { el, keyIdx, startMs, release, recEvent }
  const latchedVoices = new Map(); // keyIdx -> { release, el }
  let activeAudioHandles = [];
  let reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // Free-time recording
  let recActive = false;
  let recOverdub = false;
  let recStartMs = 0;
  let curTake = null;
  let playing = false;
  let loopRec = false;
  let playTimers = [];
  let lastWavBlob = null;
  let lastWavUrl = null;
  let lastSelWavUrl = null;
  let persistTimer = 0;
  let savedPerfLogs = [];
  let activePerfLogId = '';
  let playheadRaf = 0;
  let playRangeStart = 0;
  let playRangeEnd = 0;
  let playClockStartMs = 0;
  let playingRangeOnly = false;

  // Mic state
  let micTarget = null; // 'sample' | 'track'
  let mediaRec = null;
  let micStream = null;
  let micChunks = [];

  // Vocal recording state
  let vocalRec = null;
  let vocalStream = null;
  let vocalChunks = [];
  let vocalSrcNode = null;
  let vocalAnalyser = null;
  let vocalMonitorChain = null;
  let vocalMonitorGain = null;
  let vocalMonitorOn = false;
  let vocalMeterRaf = 0;
  let vocalCounting = false;
  let vocalCancelCount = false;

  function globalStateObj() {
    return { bank, kit, scale, octave, chordMode, sustainMode, customSample };
  }

  function lum(rgb) {
    return rgb.reduce((s, x, i) => {
      const n = x / 255;
      return s + [0.2126, 0.7152, 0.0722][i] * (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
    }, 0);
  }

  function paintTone() {
    const hex = /^#[\da-f]{6}$/i.test(toneInput.value) ? toneInput.value : defaultTone;
    const rgb = hex.slice(1).match(/../g).map((x) => parseInt(x, 16));
    let bright = rgb.slice();
    let g = 0;
    while (lum(bright) < 0.42 && g++ < 40) bright = bright.map((x) => Math.ceil(x + (255 - x) * 0.08));
    root.style.setProperty('--custom', hex);
    root.style.setProperty('--bright', `rgb(${bright.join(',')})`);
    root.style.setProperty('--on-custom', lum(rgb) > 0.179 ? '#000' : '#fff');
    drawScope();
    if (typeof PERF_LOG_UI !== 'undefined') PERF_LOG_UI.draw();
  }

  function persistSoon() {
    clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      STORAGE_SERBEST.saveState({
        theme: themeSel.value,
        tone: toneInput.value,
        cols,
        rows,
        bank,
        kit,
        scale,
        octave,
        chordMode,
        sustainMode,
        keyConfigs
      }).catch(() => {});
    }, 180);
  }

  function syncTheme() {
    root.dataset.look = themeSel.value;
    if (!isEmbedded) document.body.style.background = themeSel.value === 'dark' ? '#1c1c1c' : '#60609e';
    if (typeof PERF_LOG_UI !== 'undefined') PERF_LOG_UI.draw();
    persistSoon();
    drawScope();
  }

  function getMasterChainItems() {
    const items = [];
    const rev = Number(revSlider.value) || 0;
    const filt = Number(filtSlider.value) || 0;
    const del = Number(delSlider.value) || 0;
    if (rev > 0) items.push([0, rev, 1]);
    if (filt > 0) items.push([1, filt, 1]);
    if (del > 0) items.push([2, del, 1]);
    if (tapeOn) items.push([9, 45, 1]);
    if (driveOn) items.push([8, 40, 1]);
    return items;
  }

  function ensureAudio() {
    if (!ac) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      ac = new AC();
      dryMasterIn = ac.createGain();
      wetMasterIn = ac.createGain();
      masterOut = ac.createGain();
      limiter = ac.createDynamicsCompressor();
      limiter.threshold.value = -2;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.1;

      analyser = ac.createAnalyser();
      analyser.fftSize = 1024;
      timeBuf = new Uint8Array(analyser.fftSize);

      dryMasterIn.connect(masterOut);
      masterOut.connect(limiter);
      limiter.connect(analyser);
      analyser.connect(ac.destination);
      rebuildMasterFX();
      startScope();
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }

  function rebuildMasterFX() {
    if (!ac || !wetMasterIn || !masterOut) return;
    wetMasterIn.disconnect();
    if (masterFxChain) masterFxChain.dispose();
    masterFxChain = EFFECTS.buildChain(ac, wetMasterIn, masterOut, getMasterChainItems(), false, 100, true);
    masterOut.gain.setTargetAtTime((Number(volSlider.value) || 0) / 100, ac.currentTime, 0.01);
  }

  function drawScope() {
    const w = scopeCanvas.width;
    const h = scopeCanvas.height;
    const style = getComputedStyle(root);
    const bg = style.getPropertyValue('--screen').trim() || '#e4e4e7';
    const line = style.getPropertyValue('--textmark').trim() || '#8a1c34';
    const grid = style.getPropertyValue('--low').trim() || '#888';

    scopeCtx.fillStyle = bg;
    scopeCtx.fillRect(0, 0, w, h);
    scopeCtx.strokeStyle = grid;
    scopeCtx.globalAlpha = 0.45;
    scopeCtx.lineWidth = 1;
    scopeCtx.beginPath();
    scopeCtx.moveTo(0, h / 2); scopeCtx.lineTo(w, h / 2);
    scopeCtx.stroke();
    scopeCtx.globalAlpha = 1;

    scopeCtx.strokeStyle = line;
    scopeCtx.lineWidth = 2;
    scopeCtx.beginPath();
    if (analyser && timeBuf) {
      analyser.getByteTimeDomainData(timeBuf);
      const step = w / timeBuf.length;
      for (let i = 0; i < timeBuf.length; i++) {
        const v = (timeBuf[i] - 128) / 128;
        const y = h / 2 + v * (h * 0.44);
        if (i === 0) scopeCtx.moveTo(0, y);
        else scopeCtx.lineTo(i * step, y);
      }
    } else {
      scopeCtx.moveTo(0, h / 2); scopeCtx.lineTo(w, h / 2);
    }
    scopeCtx.stroke();
  }

  function startScope() {
    if (scopeRaf) return;
    const tick = () => {
      drawScope();
      scopeRaf = reducedMotion.matches ? 0 : requestAnimationFrame(tick);
    };
    tick();
  }

  function defaultNoteLabel(idx, bk = bank, scIdx = scale, octShift = octave) {
    if (bk === 0) return { label: DRUM_NAMES[idx % 16], isRoot: false };
    if (bk === 3) return { label: LOOP_NAMES[idx % 16], isRoot: false };
    const midi = Math.max(18, Math.min(96, SCALES.midiForDegree(scIdx, bk === 1 ? 1 : 2, idx) + octShift * 12));
    const pc = midi % 12;
    return { label: `${NOTE_TR[pc]}${Math.floor(midi / 12) - 1}${pc === 0 ? ' ★' : ''}`, isRoot: pc === 0 };
  }

  function keyDisplayInfo(idx) {
    const cfg = keyConfigs[idx] || SERBEST_AUDIO.defaultKeyConfig(idx);
    const layers = cfg.layers || [];
    const activeLayers = layers.filter((l) => l.on !== false);
    const hasCustomFX = layers.some((l) => l.sendMasterFx === false || (l.fxChain || []).some((f) => f && f[2]));
    const first = layers[0];

    let label = cfg.label;
    let isRoot = false;
    if (!label) {
      if (first && first.type !== 'inherit') {
        if (first.type === 'drum') label = DRUM_NAMES[(first.sub | 0) % 16];
        else if (first.type === 'loop') label = LOOP_NAMES[(first.sub | 0) % 16];
        else if (first.type === 'clip') label = clipBuffers.get(first.clipId)?.name || 'Özel ses';
        else {
          const bk = first.type === 'bass' ? 1 : 2;
          const d = defaultNoteLabel(first.sub | 0, bk, scale, octave);
          label = d.label;
          isRoot = d.isRoot;
        }
      } else {
        const d = defaultNoteLabel(idx);
        label = d.label;
        isRoot = d.isRoot;
      }
    }
    return { cfg, label, isRoot, layerCount: activeLayers.length, hasCustomFX };
  }

  function renderSurface() {
    const total = Math.max(2, Math.min(50, cols * rows));
    surfaceEl.style.setProperty('--cols', String(cols));
    surfaceEl.dataset.cmode = clickMode;
    surfaceEl.className = `s-surface ${cols === 4 && rows === 4 ? 'pads' : 'wide'}`;
    colsSel.value = String(cols);
    rowsSel.value = String(rows);
    mark(modeWideBtn, cols === 7 && rows === 4);
    mark(modePadBtn, cols === 4 && rows === 4);

    surfaceEl.replaceChildren();
    for (let idx = 0; idx < total; idx++) {
      const { cfg, label, isRoot, layerCount, hasCustomFX } = keyDisplayInfo(idx);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 's-key';
      if (isRoot && !cfg.empty) btn.classList.add('root');
      if (cfg.empty) btn.classList.add('empty-slot');
      if (!keyPanel.hidden && idx === selectedKeyIdx) btn.classList.add('selected-edit');
      if (clickMode === 'swap' && swapSourceIdx === idx) btn.classList.add('swap-src');
      if (latchedVoices.has(idx) && bank === 3) btn.classList.add('latched');
      if (cfg.color) btn.dataset.color = cfg.color;
      btn.dataset.idx = String(idx);

      const badges = [];
      if (layerCount > 1) badges.push(`<span class="k-badge">${layerCount}K</span>`);
      if (hasCustomFX) badges.push('<span class="k-badge">FX</span>');
      btn.innerHTML = `<span class="k-cap">${cfg.hotkey || ''}</span>${badges.length ? `<span class="k-badges">${badges.join('')}</span>` : ''}<span class="k-note">${cfg.empty ? 'Boş' : label}</span>`;

      btn.oncontextmenu = (e) => {
        e.preventDefault();
        openKeyEditor(idx);
      };
      btn.onpointerdown = (e) => {
        if (e.button !== 0) return;
        if (clickMode !== 'play') return;
        if (cfg.empty) return;
        btn.setPointerCapture?.(e.pointerId);
        pressKey(idx, `ptr_${e.pointerId}`, btn);
      };
      const up = (e) => { if (clickMode === 'play') releaseKey(`ptr_${e.pointerId}`); };
      btn.onpointerup = up;
      btn.onpointercancel = up;
      btn.onclick = (e) => {
        if (clickMode === 'edit') { openKeyEditor(idx); return; }
        if (clickMode === 'delete') {
          cfg.empty = !cfg.empty;
          renderSurface();
          persistSoon();
          nowNoteEl.textContent = cfg.empty ? `Tuş ${idx + 1} boşaltıldı` : `Tuş ${idx + 1} geri getirildi`;
          return;
        }
        if (clickMode === 'swap') {
          if (swapSourceIdx === null) {
            swapSourceIdx = idx;
            nowNoteEl.textContent = `Yer değiştir: ${idx + 1}. tuş seçildi — hedef tuşa tıkla`;
            renderSurface();
          } else if (swapSourceIdx === idx) {
            swapSourceIdx = null;
            renderSurface();
          } else {
            const tmp = keyConfigs[swapSourceIdx];
            keyConfigs[swapSourceIdx] = keyConfigs[idx];
            keyConfigs[idx] = tmp;
            nowNoteEl.textContent = `Tuş ${swapSourceIdx + 1} ↔ Tuş ${idx + 1} yer değiştirdi`;
            swapSourceIdx = null;
            renderSurface();
            if (!keyPanel.hidden) renderKeyEditor();
            persistSoon();
          }
          return;
        }
        if (!e.detail && !cfg.empty) {
          pressKey(idx, `btn_${idx}`, btn);
          setTimeout(() => releaseKey(`btn_${idx}`), 100);
        }
      };
      surfaceEl.append(btn);
    }
  }

  // === Per-Key Multi-Layer Editor ===
  function openKeyEditor(idx) {
    selectedKeyIdx = idx;
    keyPanel.hidden = false;
    mark(editKeyBtn, true);
    renderKeyEditor();
    renderSurface();
  }

  function renderKeyEditor() {
    const cfg = keyConfigs[selectedKeyIdx] || (keyConfigs[selectedKeyIdx] = SERBEST_AUDIO.defaultKeyConfig(selectedKeyIdx));
    skTitle.textContent = `Tuş Ayarı · #${selectedKeyIdx + 1} (${cfg.hotkey || 'harfsiz'})`;
    skLabel.value = cfg.label || '';
    skColor.value = cfg.color || '';
    skPasteBtn.disabled = !copiedKeyCfg;

    skLayersList.replaceChildren();
    cfg.layers.forEach((ly, li) => {
      const card = document.createElement('div');
      card.className = 'sk-layer-card' + (ly.on === false ? ' off' : '');

      const topRow = document.createElement('div');
      topRow.className = 'sk-layer-row';
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.textContent = ly.on === false ? 'Kapalı' : 'Açık';
      mark(toggle, ly.on !== false);
      toggle.onclick = () => { ly.on = ly.on === false; renderKeyEditor(); renderSurface(); persistSoon(); };

      const title = document.createElement('b');
      title.textContent = `Katman ${li + 1}`;

      const audBtn = document.createElement('button');
      audBtn.type = 'button';
      audBtn.textContent = 'Dinle';
      audBtn.onclick = () => {
        const ctx = ensureAudio();
        SERBEST_AUDIO.playKeyConfig(ctx, dryMasterIn, wetMasterIn, { ...cfg, layers: [ly] }, selectedKeyIdx, globalStateObj(), ctx.currentTime, null, clipBuffers, true);
      };

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.textContent = '×';
      delBtn.disabled = cfg.layers.length <= 1;
      delBtn.setAttribute('aria-label', 'Katmanı kaldır');
      delBtn.onclick = () => { cfg.layers.splice(li, 1); renderKeyEditor(); renderSurface(); persistSoon(); };

      topRow.append(toggle, title, audBtn);

      // Source type
      const typeSel = document.createElement('select');
      [['inherit', 'Genel ayarı izle'], ['melody', 'Melodi'], ['bass', 'Bas'], ['drum', 'Davul'], ['loop', 'Loop'], ['clip', 'Özel ses']]
        .forEach(([v, t]) => typeSel.add(new Option(t, v)));
      typeSel.value = ly.type;
      typeSel.onchange = () => { ly.type = typeSel.value; renderKeyEditor(); renderSurface(); persistSoon(); };

      // Sub sound picker
      const subSel = document.createElement('select');
      if (ly.type === 'drum') DRUM_NAMES.forEach((n, i) => subSel.add(new Option(n, String(i))));
      else if (ly.type === 'loop') LOOP_NAMES.forEach((n, i) => subSel.add(new Option(n, String(i))));
      else if (ly.type === 'clip') {
        if (!clipBuffers.size) subSel.add(new Option('Önce ses yükle', ''));
        else clipBuffers.forEach((c, id) => subSel.add(new Option(c.name, id)));
        subSel.value = ly.clipId || (clipBuffers.keys().next().value || '');
        ly.clipId = subSel.value;
      } else if (ly.type === 'melody' || ly.type === 'bass') {
        for (let d = 0; d < 28; d++) subSel.add(new Option(defaultNoteLabel(d, ly.type === 'bass' ? 1 : 2, scale, octave).label, String(d)));
      }
      if (ly.type === 'inherit') subSel.hidden = true;
      else if (ly.type !== 'clip') subSel.value = String(ly.sub || 0);
      subSel.onchange = () => {
        if (ly.type === 'clip') ly.clipId = subSel.value;
        else ly.sub = Number(subSel.value) | 0;
        renderSurface();
        persistSoon();
      };

      // Per-layer Kit
      const kSel = document.createElement('select');
      kSel.add(new Option('Genel set', ''));
      KIT_NAMES.forEach((n, i) => kSel.add(new Option(n, String(i))));
      kSel.value = ly.kit === null || ly.kit === undefined ? '' : String(ly.kit);
      kSel.onchange = () => { ly.kit = kSel.value === '' ? null : (Number(kSel.value) | 0); persistSoon(); };

      const sp = document.createElement('span');
      sp.className = 'a-spacer';
      topRow.append(typeSel, subSel, kSel, sp, delBtn);

      // Mix row: vol, pan, pitch, delay, sendMasterFx
      const mixRow = document.createElement('div');
      mixRow.className = 'sk-layer-row';
      const mkRange = (lbl, min, max, val, suffix, onSet) => {
        const l = document.createElement('label');
        l.textContent = lbl;
        const r = document.createElement('input');
        r.type = 'range'; r.min = String(min); r.max = String(max); r.value = String(val);
        const out = document.createElement('span');
        out.textContent = `${val}${suffix}`;
        r.oninput = () => { out.textContent = `${r.value}${suffix}`; onSet(Number(r.value)); };
        r.onchange = persistSoon;
        l.append(r, out);
        return l;
      };
      mixRow.append(
        mkRange('Ses', 0, 150, ly.vol ?? 100, '%', (v) => { ly.vol = v; }),
        mkRange('Pan', -100, 100, ly.pan ?? 0, '', (v) => { ly.pan = v; }),
        mkRange('Perde', -24, 24, ly.pitch ?? 0, ' st', (v) => { ly.pitch = v; }),
        mkRange('Gecikme', 0, 300, ly.delayMs ?? 0, ' ms', (v) => { ly.delayMs = v; })
      );

      const sendLbl = document.createElement('label');
      const sendChk = document.createElement('input');
      sendChk.type = 'checkbox';
      sendChk.checked = ly.sendMasterFx !== false;
      sendChk.onchange = () => { ly.sendMasterFx = sendChk.checked; renderSurface(); persistSoon(); };
      sendLbl.append(sendChk, document.createTextNode('Genel efektlere gönder'));
      mixRow.append(sendLbl);

      // Per-layer FX chain
      const fxBox = document.createElement('div');
      fxBox.className = 'sk-fx-list';
      const fxHead = document.createElement('div');
      fxHead.className = 'sk-fx-item';
      const fxAdd = document.createElement('select');
      fxAdd.add(new Option('+ Katmana efekt ekle', ''));
      SERBEST_FX.forEach((f) => {
        if (!(ly.fxChain || []).some((it) => it[0] === f.id)) fxAdd.add(new Option(f.name, String(f.id)));
      });
      fxAdd.onchange = () => {
        if (!fxAdd.value) return;
        const fid = Number(fxAdd.value) | 0;
        const def = SERBEST_FX.find((f) => f.id === fid)?.def || 35;
        (ly.fxChain ||= []).push([fid, def, 1]);
        renderKeyEditor();
        renderSurface();
        persistSoon();
      };
      fxHead.append(document.createTextNode('Katman efektleri:'), fxAdd);
      fxBox.append(fxHead);

      (ly.fxChain || []).forEach((it, fi) => {
        const meta = SERBEST_FX.find((f) => f.id === it[0]);
        if (!meta) return;
        const row = document.createElement('div');
        row.className = 'sk-fx-item';
        const pwr = document.createElement('button');
        pwr.type = 'button'; pwr.textContent = it[2] ? 'Açık' : 'Kapalı';
        mark(pwr, !!it[2]);
        pwr.onclick = () => { it[2] = it[2] ? 0 : 1; renderKeyEditor(); renderSurface(); persistSoon(); };
        const rng = document.createElement('input');
        rng.type = 'range'; rng.min = '0'; rng.max = '100'; rng.value = String(it[1]);
        const ov = document.createElement('span'); ov.textContent = `%${it[1]}`;
        rng.oninput = () => { it[1] = Number(rng.value) | 0; ov.textContent = `%${it[1]}`; };
        rng.onchange = persistSoon;
        const rm = document.createElement('button');
        rm.type = 'button'; rm.textContent = '×';
        rm.onclick = () => { ly.fxChain.splice(fi, 1); renderKeyEditor(); renderSurface(); persistSoon(); };
        row.append(pwr, document.createTextNode(meta.name), rng, ov, rm);
        fxBox.append(row);
      });

      card.append(topRow, mixRow, fxBox);
      skLayersList.append(card);
    });
  }

  // === Multi-Channel Mixer (Note Takes + Imported/Mic Audio Channels) ===
  function renderMixer() {
    const total = noteTakes.length + audioTracks.length;
    mixerCountEl.textContent = `${total} kanal`;
    mixerListEl.replaceChildren();
    if (!total) {
      mixerListEl.innerHTML = '<div class="a-micro">Henüz kanal yok. Kayıt yaptığında veya ses dosyası / mikrofon eklediğinde burada kendi ses, pan ve efekt ayarlarıyla görünür.</div>';
      return;
    }

    const renderFXStrip = (ch, parent) => {
      const fxRow = document.createElement('div');
      fxRow.className = 's-ch-row';
      const addSel = document.createElement('select');
      addSel.add(new Option('+ Kanal efekti', ''));
      SERBEST_FX.forEach((f) => {
        if (!(ch.fxChain || []).some((it) => it[0] === f.id)) addSel.add(new Option(f.name, String(f.id)));
      });
      addSel.onchange = () => {
        if (!addSel.value) return;
        const fid = Number(addSel.value) | 0;
        const def = SERBEST_FX.find((f) => f.id === fid)?.def || 35;
        (ch.fxChain ||= []).push([fid, def, 1]);
        renderMixer();
      };
      fxRow.append(addSel);
      (ch.fxChain || []).forEach((it, fi) => {
        const meta = SERBEST_FX.find((f) => f.id === it[0]);
        if (!meta) return;
        const chip = document.createElement('span');
        chip.className = 'sk-fx-item';
        const pwr = document.createElement('button');
        pwr.type = 'button'; pwr.className = 's-ch-btn'; pwr.textContent = it[2] ? meta.name : `${meta.name} (off)`;
        mark(pwr, !!it[2]);
        pwr.onclick = () => { it[2] = it[2] ? 0 : 1; renderMixer(); };
        const rng = document.createElement('input');
        rng.type = 'range'; rng.min = '0'; rng.max = '100'; rng.value = String(it[1]); rng.style.width = '64px';
        rng.oninput = () => { it[1] = Number(rng.value) | 0; };
        const rm = document.createElement('button');
        rm.type = 'button'; rm.className = 's-ch-btn'; rm.textContent = '×';
        rm.onclick = () => { ch.fxChain.splice(fi, 1); renderMixer(); };
        chip.append(pwr, rng, rm);
        fxRow.append(chip);
      });
      parent.append(fxRow);
    };

    const makeChannelCard = (ch, tag, isAudio, onDelete) => {
      const card = document.createElement('div');
      card.className = 's-ch' + (ch.muted ? ' muted' : '');
      const row = document.createElement('div');
      row.className = 's-ch-row';
      const badge = document.createElement('span'); badge.className = 's-ch-tag'; badge.textContent = tag;
      const nameEl = document.createElement('b'); nameEl.textContent = ch.name;
      const mBtn = document.createElement('button'); mBtn.type = 'button'; mBtn.className = 's-ch-btn'; mBtn.textContent = 'M';
      mark(mBtn, !!ch.muted);
      mBtn.onclick = () => { ch.muted = !ch.muted; renderMixer(); };
      const sBtn = document.createElement('button'); sBtn.type = 'button'; sBtn.className = 's-ch-btn'; sBtn.textContent = 'S';
      mark(sBtn, !!ch.solo);
      sBtn.onclick = () => { ch.solo = !ch.solo; renderMixer(); };

      const volL = document.createElement('label'); volL.textContent = 'Ses';
      const volR = document.createElement('input'); volR.type = 'range'; volR.min = '0'; volR.max = '150'; volR.value = String(ch.vol ?? 100);
      volR.oninput = () => { ch.vol = Number(volR.value); };
      volL.append(volR);

      const panL = document.createElement('label'); panL.textContent = 'Pan';
      const panR = document.createElement('input'); panR.type = 'range'; panR.min = '-100'; panR.max = '100'; panR.value = String(ch.pan ?? 0);
      panR.oninput = () => { ch.pan = Number(panR.value); };
      panL.append(panR);

      const sendL = document.createElement('label');
      const sendC = document.createElement('input'); sendC.type = 'checkbox'; sendC.checked = ch.sendMasterFx !== false;
      sendC.onchange = () => { ch.sendMasterFx = sendC.checked; };
      sendL.append(sendC, document.createTextNode('Genel FX'));

      row.append(badge, nameEl, mBtn, sBtn, volL, panL, sendL);

      if (isAudio) {
        const rateL = document.createElement('label'); rateL.textContent = 'Hız';
        const rateN = document.createElement('input'); rateN.type = 'number'; rateN.min = '0.5'; rateN.max = '2'; rateN.step = '0.1'; rateN.value = String(ch.rate || 1);
        rateN.onchange = () => { ch.rate = Math.max(0.5, Math.min(2, Number(rateN.value) || 1)); };
        rateL.append(rateN);

        const offL = document.createElement('label'); offL.textContent = 'Kaydır(sn)';
        const offN = document.createElement('input'); offN.type = 'number'; offN.min = '0'; offN.max = '60'; offN.step = '0.1'; offN.value = String(ch.offsetSec || 0);
        offN.onchange = () => { ch.offsetSec = Math.max(0, Number(offN.value) || 0); };
        offL.append(offN);

        const assignBtn = document.createElement('button');
        assignBtn.type = 'button'; assignBtn.className = 's-ch-btn'; assignBtn.textContent = 'Tuşa ekle';
        assignBtn.onclick = () => {
          const cfg = keyConfigs[selectedKeyIdx];
          cfg.layers.push(SERBEST_AUDIO.defaultLayer({ type: 'clip', clipId: ch.blobId }));
          openKeyEditor(selectedKeyIdx);
          nowNoteEl.textContent = `${ch.name} seçili tuşa (#${selectedKeyIdx + 1}) katman olarak eklendi`;
          persistSoon();
        };
        row.append(rateL, offL, assignBtn);
        if (isEmbedded) {
          const sendBtn = document.createElement('button');
          sendBtn.type = 'button'; sendBtn.className = 's-ch-btn s-ch-to-studio'; sendBtn.textContent = '← Stüdyo';
          sendBtn.onclick = async () => {
            try {
              const blob = await SERBEST_AUDIO.renderFullMixWav({
                noteTakes: [],
                audioTracks: [{ ...ch, muted: false, solo: false, offsetSec: 0 }],
                clipBuffers, globalState: globalStateObj(),
                masterChainItems: getMasterChainItems(), masterVol: (Number(volSlider.value) || 0) / 100
              });
              if (!blob) return;
              const bytes = new Uint8Array(await blob.arrayBuffer());
              await AVE_BRIDGE.getStudio()?.importAudioToClip({
                bytes, name: ch.name || 'Serbest Kanal', mime: 'audio/wav', openTrimmer: true, autoAssignPad: true
              });
              nowNoteEl.textContent = `${ch.name} Stüdyoya gönderildi.`;
            } catch {
              nowNoteEl.textContent = 'Kanal Stüdyoya gönderilemedi.';
            }
          };
          row.append(sendBtn);
        }
      }

      const sp = document.createElement('span'); sp.className = 'a-spacer';
      const del = document.createElement('button'); del.type = 'button'; del.className = 's-ch-btn'; del.textContent = '×';
      del.onclick = onDelete;
      row.append(sp, del);
      card.append(row);
      renderFXStrip(ch, card);
      mixerListEl.append(card);
    };

    noteTakes.forEach((tk, idx) => {
      makeChannelCard(tk, 'Kayıt', false, () => {
        noteTakes.splice(idx, 1);
        updateRecUI();
      });
    });
    audioTracks.forEach((ch, idx) => {
      makeChannelCard(ch, ch.kind || 'Ses', true, () => {
        audioTracks.splice(idx, 1);
        updateRecUI();
      });
    });
  }

  // === Press / Release / Playback / Recording ===
  function pressKey(idx, token, el) {
    if (activeVoices.has(token)) return;
    const cfg = keyConfigs[idx];
    if (!cfg || cfg.empty) return;
    const ctx = ensureAudio();
    const { label } = keyDisplayInfo(idx);
    const keyEl = el || surfaceEl.querySelector(`.s-key[data-idx="${idx}"]`);

    if (latchMode && bank === 3) {
      if (latchedVoices.has(idx)) {
        latchedVoices.get(idx).release();
        latchedVoices.delete(idx);
        keyEl?.classList.remove('latched');
        nowNoteEl.textContent = `${label} · loop durduruldu`;
        return;
      }
      const handle = KITS.startSustainedVoice(ctx, wetMasterIn, kit, 3, idx % 16, ctx.currentTime, 0.9, 100, scale, chordMode, null);
      latchedVoices.set(idx, { release: () => handle.release(), el: keyEl });
      keyEl?.classList.add('latched');
      nowNoteEl.textContent = `${label} · loop kilitli`;
      return;
    }

    const handle = SERBEST_AUDIO.playKeyConfig(ctx, dryMasterIn, wetMasterIn, cfg, idx, globalStateObj(), ctx.currentTime, null, clipBuffers, true);
    keyEl?.classList.add('holding');
    nowNoteEl.textContent = `${cfg.hotkey || ''} · ${label}${cfg.layers.length > 1 ? ` (${cfg.layers.length} katman)` : ''}`;
    if (reducedMotion.matches) drawScope();

    let recEvent = null;
    if (recActive && curTake) {
      recEvent = {
        atSec: Math.max(0, (performance.now() - recStartMs) / 1000),
        durSec: 0.35,
        bank, idx, kit, scale, octave, chord: chordMode,
        keyCfg: clone(cfg)
      };
      curTake.events.push(recEvent);
      updateRecUI();
    }
    activeVoices.set(token, { el: keyEl, keyIdx: idx, startMs: performance.now(), release: handle.release, recEvent });
  }

  function releaseKey(token) {
    const v = activeVoices.get(token);
    if (!v) return;
    activeVoices.delete(token);
    const heldSec = Math.max(0.12, (performance.now() - v.startMs) / 1000);
    v.el?.classList.remove('holding');
    if (sustainMode) v.release();
    if (v.recEvent) v.recEvent.durSec = sustainMode ? Math.min(8, Number(heldSec.toFixed(3))) : 0.4;
  }

  function stopPlayback() {
    playing = false;
    playingRangeOnly = false;
    cancelAnimationFrame(playheadRaf);
    playheadRaf = 0;
    playTimers.forEach((id) => clearTimeout(id));
    playTimers = [];
    activeAudioHandles.forEach((h) => { try { h?.stop?.(); } catch {} });
    activeAudioHandles = [];
    if (typeof PERF_LOG_UI !== 'undefined') {
      PERF_LOG_UI.setPlayhead(null);
      PERF_LOG_UI.setPlayingSelection(false);
    }
    updateRecUI();
  }

  function panicStop() {
    for (const v of activeVoices.values()) { try { v.release(); } catch {} v.el?.classList.remove('holding'); }
    activeVoices.clear();
    for (const lv of latchedVoices.values()) { try { lv.release(); } catch {} lv.el?.classList.remove('latched'); }
    latchedVoices.clear();
    stopPlayback();
    nowNoteEl.textContent = 'Susturuldu';
  }

  function totalMixDuration() {
    let max = 0;
    noteTakes.forEach((t) => t.events.forEach((e) => { if (e.atSec + e.durSec > max) max = e.atSec + e.durSec; }));
    audioTracks.forEach((a) => {
      const clip = clipBuffers.get(a.blobId);
      const buf = clip?.buffer || clip;
      if (!buf || !buf.duration) return;
      const end = Math.max(0, Number(a.offsetSec) || 0) + SERBEST_AUDIO.channelTimelineDuration(a, buf);
      if (end > max) max = end;
    });
    return max;
  }

  function updateRecUI() {
    const hasTakes = noteTakes.some((t) => t.events.length > 0);
    const hasAny = hasTakes || audioTracks.length > 0;
    const count = noteTakes.reduce((s, t) => s + t.events.length, 0);
    mark(recBtn, recActive && !recOverdub);
    recBtn.textContent = recActive && !recOverdub ? '■ Bitir' : '● Performans Kaydet';
    mark(overdubBtn, recActive && recOverdub);
    overdubBtn.textContent = recActive && recOverdub ? '■ Bitir' : '+ Üstüne çal';
    overdubBtn.disabled = !hasAny && !(recActive && recOverdub);
    playBtn.disabled = !hasAny || recActive;
    undoBtn.disabled = !noteTakes.length || recActive;
    clearBtn.disabled = !hasAny && !recActive;
    wavBtn.disabled = !hasAny || recActive;
    wavSaveBtn.disabled = !hasAny || recActive;
    if (mixToStudioBtn) mixToStudioBtn.disabled = !hasAny || recActive;
    mark(playBtn, playing && !playingRangeOnly);
    playBtn.textContent = playing && !playingRangeOnly ? '■ Durdur' : '▶ Dinle';
    recInfoEl.textContent = recActive
      ? `Kaydediliyor… (${curTake?.events.length || 0} not)`
      : hasAny
        ? `${noteTakes.length} kayıt + ${audioTracks.length} ses · ${count} not · ${totalMixDuration().toFixed(1)} sn`
        : '';
    renderMixer();
    if (typeof PERF_LOG_UI !== 'undefined') PERF_LOG_UI.refresh(false);
  }

  function startRecord(overdub) {
    ensureAudio();
    if (overdub) playMix(true);
    recActive = true;
    recOverdub = overdub;
    recStartMs = performance.now();
    curTake = {
      id: SERBEST_AUDIO.uid('tk'),
      name: `Kayıt #${noteTakes.length + 1}`,
      vol: 100, pan: 0, muted: false, solo: false, sendMasterFx: true, fxChain: [],
      events: []
    };
    updateRecUI();
  }

  async function autoArchivePerformance(prefix = 'Performans') {
    const dur = totalMixDuration();
    if (dur <= 0.05 && !noteTakes.some((t) => t.events.length) && !audioTracks.length) return;
    const num = savedPerfLogs.length + 1;
    const log = {
      id: SERBEST_AUDIO.uid('plog'),
      name: `${prefix} #${num} (${dur.toFixed(1)} sn)`,
      savedAt: Date.now(),
      durationSec: Number(dur.toFixed(2)),
      noteTakes: clone(noteTakes),
      audioTracks: clone(audioTracks)
    };
    try {
      await STORAGE_SERBEST.savePerfLog(log);
      savedPerfLogs = await STORAGE_SERBEST.listPerfLogs();
      activePerfLogId = log.id;
      PERF_LOG_UI.setArchiveList(savedPerfLogs, activePerfLogId);
    } catch {}
  }

  async function hydrateMissingBlobs(tracks) {
    if (!Array.isArray(tracks) || !tracks.length) return;
    const ctx = ensureAudio();
    for (const tr of tracks) {
      if (!tr || !tr.blobId || clipBuffers.has(tr.blobId)) continue;
      try {
        const rec = await STORAGE_SERBEST.getBlob(tr.blobId);
        if (!rec || !rec.bytes) continue;
        const buf = await ctx.decodeAudioData(rec.bytes.slice().buffer);
        clipBuffers.set(tr.blobId, { id: rec.id, name: rec.name || tr.name || 'Ses', buffer: buf, baseMidi: 60 });
      } catch {}
    }
  }

  async function loadPerfLog(logId) {
    const found = savedPerfLogs.find((l) => l.id === logId);
    if (!found) return;
    stopPlayback();
    await hydrateMissingBlobs(found.audioTracks || []);
    noteTakes = clone(found.noteTakes || []);
    audioTracks = clone(found.audioTracks || []);
    activePerfLogId = found.id;
    PERF_LOG_UI.setArchiveList(savedPerfLogs, activePerfLogId);
    updateRecUI();
    PERF_LOG_UI.setRange(0, totalMixDuration());
    PERF_LOG_UI.setInfo(`Yüklendi: ${found.name}`);
    nowNoteEl.textContent = `Performans yüklendi: ${found.name}`;
  }

  function stopRecord() {
    if (!recActive) return;
    recActive = false;
    stopPlayback();
    const hadEvents = !!(curTake && curTake.events.length);
    if (hadEvents) noteTakes.push(curTake);
    curTake = null;
    recOverdub = false;
    updateRecUI();
    if (hadEvents) {
      PERF_LOG_UI.setRange(0, totalMixDuration());
      autoArchivePerformance('Performans');
    }
  }

  function playRange(rStart, rEnd, silentOverdub = false, isFullMix = false) {
    const fullDur = totalMixDuration();
    if (fullDur <= 0.05) return;
    const winStart = Math.max(0, Math.min(fullDur, Number(rStart) || 0));
    const winEnd = rEnd != null ? Math.max(winStart + 0.05, Math.min(fullDur, Number(rEnd))) : fullDur;
    const span = Math.max(0.05, winEnd - winStart);
    ensureAudio();
    stopPlayback();
    playing = !silentOverdub;
    playingRangeOnly = !isFullMix && !silentOverdub;
    playRangeStart = winStart;
    playRangeEnd = winEnd;
    playClockStartMs = performance.now();
    if (!silentOverdub && playingRangeOnly) PERF_LOG_UI.setPlayingSelection(true);

    const { takes, audios } = SERBEST_AUDIO.activeChannels(noteTakes, audioTracks);

    takes.forEach((tk) => {
      const tIn = ac.createGain();
      const tVol = ac.createGain();
      tVol.gain.value = Math.max(0, Math.min(1.5, (tk.vol == null ? 100 : tk.vol) / 100));
      const tPan = SERBEST_AUDIO.makePanner(ac, tk.pan || 0);
      const tFx = (tk.fxChain || []).filter((it) => it && it[2]);
      let chHandle = null;
      if (tFx.length) chHandle = EFFECTS.buildChain(ac, tIn, tVol, tFx, false, 100, true);
      else tIn.connect(tVol);
      tVol.connect(tPan);
      tPan.connect(tk.sendMasterFx === false ? dryMasterIn : wetMasterIn);

      tk.events.forEach((ev) => {
        if (ev.atSec + ev.durSec <= winStart || ev.atSec >= winEnd) return;
        const relStart = Math.max(0, ev.atSec - winStart);
        const effDur = Math.max(0.06, Math.min(winEnd, ev.atSec + ev.durSec) - Math.max(winStart, ev.atSec));
        const id = setTimeout(() => {
          if (!playing && !recOverdub) return;
          const gs = { ...globalStateObj(), kit: ev.kit, scale: ev.scale, octave: ev.octave, chordMode: ev.chord, bank: ev.bank };
          SERBEST_AUDIO.playKeyConfig(ac, tIn, tIn, ev.keyCfg || SERBEST_AUDIO.defaultKeyConfig(ev.idx), ev.idx, gs, ac.currentTime, effDur, clipBuffers, true);
        }, Math.max(0, relStart * 1000));
        playTimers.push(id);
      });
      playTimers.push(setTimeout(() => { try { chHandle?.dispose(); tIn.disconnect(); tVol.disconnect(); tPan.disconnect(); } catch {} }, Math.ceil((span + 1.5) * 1000)));
    });

    audios.forEach((ch) => {
      const clip = clipBuffers.get(ch.blobId);
      const buf = clip?.buffer || clip;
      if (buf && buf.duration) {
        const h = SERBEST_AUDIO.scheduleAudioChannel(ac, dryMasterIn, wetMasterIn, ch, buf, ac.currentTime, true, winStart, winEnd);
        if (h) activeAudioHandles.push(h);
      }
    });

    const tickHead = () => {
      if (!playing && !recOverdub) return;
      const cur = playRangeStart + (performance.now() - playClockStartMs) / 1000;
      if (cur <= playRangeEnd + 0.05) {
        PERF_LOG_UI.setPlayhead(Math.min(playRangeEnd, cur));
        playheadRaf = requestAnimationFrame(tickHead);
      }
    };
    if (!reducedMotion.matches) playheadRaf = requestAnimationFrame(tickHead);

    playTimers.push(setTimeout(() => {
      if (loopRec && isFullMix && playing) playMix(false);
      else if (!silentOverdub) stopPlayback();
    }, Math.ceil((span + 0.25) * 1000)));
    updateRecUI();
  }

  function playMix(silentOverdub = false) {
    const dur = totalMixDuration();
    if (dur <= 0) return;
    playRange(0, dur, silentOverdub, true);
  }

  // === Layouts ===
  function refreshLayoutDropdown() {
    const prev = layoutSel.value;
    layoutSel.replaceChildren(new Option('Kayıtlı düzenler…', ''));
    savedLayouts.forEach((l) => layoutSel.add(new Option(l.name, l.id)));
    if (savedLayouts.some((l) => l.id === prev)) layoutSel.value = prev;
    layoutDelBtn.disabled = !layoutSel.value;
  }

  // === Audio file / Mic / Vocal importer ===
  async function loadAudioBytesAsClip(bytes, name, mime, mode, opts = {}) {
    const ctx = ensureAudio();
    const id = SERBEST_AUDIO.uid('bl');
    const cleanName = String(name || 'Ses').replace(/\.[^.]+$/, '').slice(0, 28);
    await STORAGE_SERBEST.putBlob(id, bytes, cleanName, mime || 'audio/wav');
    const buf = await ctx.decodeAudioData(bytes.slice().buffer);
    const clip = { id, name: cleanName, buffer: buf, baseMidi: 60 };
    clipBuffers.set(id, clip);

    if (mode === 'sample') {
      customSample = clip;
      sampleClearBtn.hidden = false;
      nowNoteEl.textContent = `Örnek yüklendi: ${cleanName} (tüm tuşlara yayıldı)`;
    } else {
      audioTracks.push({
        id: SERBEST_AUDIO.uid('tr'),
        name: cleanName,
        kind: opts.kind || (mode === 'mic_track' ? 'Mikrofon' : 'Ses'),
        blobId: id,
        vol: 100, pan: 0, muted: false, solo: false, rate: 1, offsetSec: 0,
        sendMasterFx: true,
        fxChain: Array.isArray(opts.fxChain) ? clone(opts.fxChain) : []
      });
      nowNoteEl.textContent = `Mikse eklendi: ${cleanName}`;
      updateRecUI();
    }
    if (!keyPanel.hidden) renderKeyEditor();
  }

  function disconnectVocalMonitor() {
    try { vocalMonitorChain?.dispose?.(); } catch {}
    vocalMonitorChain = null;
    try { vocalSrcNode && vocalMonitorGain && vocalSrcNode.disconnect(vocalMonitorGain); } catch {}
    try { vocalMonitorGain?.disconnect(); } catch {}
    vocalMonitorGain = null;
  }

  function rebuildVocalMonitor() {
    disconnectVocalMonitor();
    if (!vocalMonitorOn || !vocalSrcNode || !ac) return;
    const presetFx = (VOCAL_PRESETS[vocalPresetSel.value] || []).filter((it) => it && it[2]);
    vocalMonitorGain = ac.createGain();
    vocalMonitorGain.gain.value = 0.85;
    if (presetFx.length) {
      vocalMonitorChain = EFFECTS.buildChain(ac, vocalSrcNode, vocalMonitorGain, presetFx, false, 100, true);
    } else {
      vocalSrcNode.connect(vocalMonitorGain);
    }
    vocalMonitorGain.connect(ac.destination);
  }

  function cleanupVocalLive() {
    cancelAnimationFrame(vocalMeterRaf);
    vocalMeterRaf = 0;
    disconnectVocalMonitor();
    try { vocalSrcNode?.disconnect(); } catch {}
    try { vocalAnalyser?.disconnect(); } catch {}
    vocalSrcNode = null;
    vocalAnalyser = null;
    vocalStream?.getTracks?.().forEach((t) => t.stop());
    vocalStream = null;
    vocalMeterFill.style.width = '0%';
    vocalMeter.setAttribute('aria-valuenow', '0');
  }

  function startVocalMeter() {
    if (!vocalAnalyser) return;
    const buf = new Uint8Array(vocalAnalyser.fftSize);
    const tick = () => {
      if (!vocalAnalyser) return;
      vocalAnalyser.getByteTimeDomainData(buf);
      let peak = 0;
      for (let i = 0; i < buf.length; i++) {
        const d = Math.abs(buf[i] - 128) / 128;
        if (d > peak) peak = d;
      }
      const pct = Math.min(100, Math.round(peak * 155));
      vocalMeterFill.style.width = `${pct}%`;
      vocalMeter.setAttribute('aria-valuenow', String(pct));
      vocalMeterRaf = requestAnimationFrame(tick);
    };
    tick();
  }

  async function toggleVocalRec() {
    if (vocalCounting) {
      vocalCancelCount = true;
      return;
    }
    if (vocalRec && vocalRec.state === 'recording') {
      vocalRec.stop();
      stopPlayback();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      vocalStatusEl.textContent = 'Bu tarayıcıda vokal/mikrofon kaydı desteklenmiyor.';
      nowNoteEl.textContent = 'Mikrofon kaydı desteklenmiyor.';
      return;
    }
    const ctx = ensureAudio();
    const chosenPreset = vocalPresetSel.value;
    const withBacking = !!vocalBackingChk.checked;
    try {
      vocalStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
    } catch {
      vocalStatusEl.textContent = 'Mikrofona erişilemedi. Tarayıcı izinlerini kontrol et.';
      nowNoteEl.textContent = 'Mikrofona erişilemedi.';
      return;
    }

    try {
      vocalSrcNode = ctx.createMediaStreamSource(vocalStream);
      vocalAnalyser = ctx.createAnalyser();
      vocalAnalyser.fftSize = 512;
      vocalSrcNode.connect(vocalAnalyser);
      startVocalMeter();
      rebuildVocalMonitor();
    } catch {}

    if (vocalCountInChk.checked) {
      vocalCounting = true;
      vocalCancelCount = false;
      mark(vocalRecBtn, true);
      vocalRecBtn.textContent = '■ İptal';
      for (const n of [3, 2, 1]) {
        if (vocalCancelCount) break;
        vocalStatusEl.textContent = `Hazırlan… ${n}`;
        await new Promise((r) => setTimeout(r, 600));
      }
      vocalCounting = false;
      if (vocalCancelCount) {
        vocalCancelCount = false;
        mark(vocalRecBtn, false);
        vocalRecBtn.textContent = '● Vokal Kaydet';
        cleanupVocalLive();
        vocalStatusEl.textContent = 'Geri sayım iptal edildi.';
        return;
      }
    }

    vocalChunks = [];
    const rec = new MediaRecorder(vocalStream);
    vocalRec = rec;
    rec.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) vocalChunks.push(ev.data); };
    rec.onstop = async () => {
      mark(vocalRecBtn, false);
      vocalRecBtn.textContent = '● Vokal Kaydet';
      vocalRec = null;
      const mime = rec.mimeType || vocalChunks[0]?.type || 'audio/webm';
      cleanupVocalLive();
      stopPlayback();
      const vocalNum = audioTracks.filter((t) => t.kind === 'Vokal').length + 1;
      const presetFx = VOCAL_PRESETS[chosenPreset] || [];
      try {
        const bytes = new Uint8Array(await new Blob(vocalChunks, { type: mime }).arrayBuffer());
        await loadAudioBytesAsClip(bytes, `Vokal #${vocalNum}`, mime, 'track', { kind: 'Vokal', fxChain: presetFx });
        vocalStatusEl.textContent = `Vokal #${vocalNum} miksere eklendi (${vocalPresetSel.querySelector(`option[value="${chosenPreset}"]`)?.textContent || chosenPreset}).`;
        autoArchivePerformance('Vokal');
      } catch {
        vocalStatusEl.textContent = 'Vokal kaydı çözülemedi.';
        nowNoteEl.textContent = 'Vokal kaydı çözülemedi.';
      }
    };

    if (withBacking && totalMixDuration() > 0) playMix(true);
    rec.start();
    mark(vocalRecBtn, true);
    vocalRecBtn.textContent = '■ Vokali Bitir';
    vocalStatusEl.textContent = withBacking && totalMixDuration() > 0
      ? 'Vokal kaydediliyor (şarkı çalıyor)… Bitirmek için tekrar tıkla.'
      : 'Vokal kaydediliyor… Bitirmek için tekrar tıkla.';
    nowNoteEl.textContent = 'Vokal kaydediliyor…';
  }

  async function toggleMic(target) {
    if (mediaRec && mediaRec.state === 'recording') {
      mediaRec.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      nowNoteEl.textContent = 'Bu tarayıcıda mikrofon kaydı desteklenmiyor.';
      return;
    }
    micTarget = target;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micChunks = [];
      mediaRec = new MediaRecorder(micStream);
      mediaRec.ondataavailable = (ev) => { if (ev.data.size > 0) micChunks.push(ev.data); };
      mediaRec.onstop = async () => {
        mark(micBtn, false); micBtn.textContent = 'Mikrofon';
        mark(addMicTrackBtn, false); addMicTrackBtn.textContent = '+ Mikrofon kanalı';
        micStream?.getTracks().forEach((t) => t.stop());
        try {
          const bytes = new Uint8Array(await new Blob(micChunks).arrayBuffer());
          await loadAudioBytesAsClip(bytes, 'Mikrofon Kaydı', mediaRec.mimeType || 'audio/webm', micTarget === 'track' ? 'mic_track' : 'sample');
        } catch {
          nowNoteEl.textContent = 'Mikrofon kaydı çözülemedi.';
        }
      };
      mediaRec.start();
      if (target === 'track') { mark(addMicTrackBtn, true); addMicTrackBtn.textContent = '■ Kaydı bitir'; }
      else { mark(micBtn, true); micBtn.textContent = 'Bitir'; }
      nowNoteEl.textContent = 'Mikrofon kaydediliyor… Bitirmek için tekrar tıkla.';
    } catch {
      nowNoteEl.textContent = 'Mikrofona erişilemedi.';
    }
  }

  // === Bind Events ===
  themeSel.onchange = syncTheme;
  toneInput.oninput = paintTone;
  toneInput.onchange = () => { paintTone(); syncTheme(); };
  $('#s-default-tone').onclick = () => { toneInput.value = defaultTone; paintTone(); syncTheme(); };

  $$('.s-bank').forEach((b) => {
    b.onclick = () => {
      bank = Number(b.dataset.bank) | 0;
      $$('.s-bank').forEach((x) => mark(x, x === b));
      renderSurface();
      persistSoon();
    };
  });
  kitSel.onchange = () => { kit = Number(kitSel.value) | 0; persistSoon(); };
  scaleSel.onchange = () => { scale = Number(scaleSel.value) | 0; renderSurface(); persistSoon(); };
  $('#s-oct-down').onclick = () => { octave = Math.max(-3, octave - 1); octOut.textContent = `Okt ${octave > 0 ? '+' : ''}${octave}`; renderSurface(); persistSoon(); };
  $('#s-oct-up').onclick = () => { octave = Math.min(2, octave + 1); octOut.textContent = `Okt ${octave > 0 ? '+' : ''}${octave}`; renderSurface(); persistSoon(); };
  octOut.ondblclick = () => { octave = 0; octOut.textContent = 'Okt 0'; renderSurface(); persistSoon(); };
  const sOctGroup = $('.s-oct');
  if (sOctGroup) {
    sOctGroup.addEventListener('wheel', (e) => {
      e.preventDefault();
      octave = Math.max(-3, Math.min(2, octave + (e.deltaY < 0 ? 1 : -1)));
      octOut.textContent = `Okt ${octave > 0 ? '+' : ''}${octave}`;
      renderSurface();
      persistSoon();
    }, { passive: false });
  }

  modeWideBtn.onclick = () => { cols = 7; rows = 4; renderSurface(); persistSoon(); };
  modePadBtn.onclick = () => { cols = 4; rows = 4; renderSurface(); persistSoon(); };
  colsSel.onchange = () => { cols = Number(colsSel.value) | 0; renderSurface(); persistSoon(); };
  rowsSel.onchange = () => { rows = Number(rowsSel.value) | 0; renderSurface(); persistSoon(); };

  $$('#s-click-mode button').forEach((b) => {
    b.onclick = () => {
      clickMode = b.dataset.cmode;
      swapSourceIdx = null;
      $$('#s-click-mode button').forEach((x) => mark(x, x === b));
      renderSurface();
      const tips = { play: 'Sol tık tuşu çalar.', edit: 'Sol tık tuş düzenleyiciyi açar.', delete: 'Sol tık tuşu boşaltır veya geri getirir.', swap: 'Sol tıkla iki tuşu seçip yer değiştir.' };
      nowNoteEl.textContent = tips[clickMode] || '';
    };
  });

  chordBtn.onclick = () => { chordMode = !chordMode; mark(chordBtn, chordMode); persistSoon(); };
  sustainBtn.onclick = () => { sustainMode = !sustainMode; mark(sustainBtn, sustainMode); persistSoon(); };
  latchBtn.onclick = () => { latchMode = !latchMode; mark(latchBtn, latchMode); };
  $('#s-panic').onclick = panicStop;

  editKeyBtn.onclick = () => {
    if (keyPanel.hidden) openKeyEditor(selectedKeyIdx);
    else { keyPanel.hidden = true; mark(editKeyBtn, false); remapListening = false; mark($('#sk-remap-btn'), false); renderSurface(); }
  };
  $('#sk-close').onclick = () => { keyPanel.hidden = true; mark(editKeyBtn, false); remapListening = false; mark($('#sk-remap-btn'), false); renderSurface(); };
  skLabel.oninput = () => { keyConfigs[selectedKeyIdx].label = skLabel.value; renderSurface(); persistSoon(); };
  skColor.onchange = () => { keyConfigs[selectedKeyIdx].color = skColor.value; renderSurface(); persistSoon(); };
  $('#sk-remap-btn').onclick = () => {
    remapListening = !remapListening;
    mark($('#sk-remap-btn'), remapListening);
    nowNoteEl.textContent = remapListening ? 'Yeni bir klavye tuşuna bas…' : 'Harf değiştirme iptal edildi.';
  };
  $('#sk-copy').onclick = () => { copiedKeyCfg = clone(keyConfigs[selectedKeyIdx]); skPasteBtn.disabled = false; nowNoteEl.textContent = 'Tuş kopyalandı.'; };
  skPasteBtn.onclick = () => {
    if (!copiedKeyCfg) return;
    const oldHotkey = keyConfigs[selectedKeyIdx].hotkey;
    keyConfigs[selectedKeyIdx] = clone(copiedKeyCfg);
    keyConfigs[selectedKeyIdx].hotkey = oldHotkey;
    renderKeyEditor(); renderSurface(); persistSoon();
    nowNoteEl.textContent = 'Tuş ayarları yapıştırıldı.';
  };
  $('#sk-reset').onclick = () => {
    keyConfigs[selectedKeyIdx] = SERBEST_AUDIO.defaultKeyConfig(selectedKeyIdx, WIDE_HOTKEYS[selectedKeyIdx] || DEFAULT_HOTKEYS[selectedKeyIdx] || '');
    renderKeyEditor(); renderSurface(); persistSoon();
  };
  $('#sk-add-layer').onclick = () => {
    keyConfigs[selectedKeyIdx].layers.push(SERBEST_AUDIO.defaultLayer({ type: 'drum', sub: 12 }));
    renderKeyEditor(); renderSurface(); persistSoon();
  };

  // Save/Load/Delete/Reset custom layouts
  $('#s-layout-save').onclick = async () => {
    const name = layoutNameInput.value.trim() || `Düzen ${savedLayouts.length + 1}`;
    const layout = { id: SERBEST_AUDIO.uid('lay'), name, cols, rows, keyConfigs: clone(keyConfigs), savedAt: Date.now() };
    await STORAGE_SERBEST.saveLayout(layout);
    savedLayouts = await STORAGE_SERBEST.listLayouts();
    layoutSel.value = layout.id;
    layoutNameInput.value = '';
    refreshLayoutDropdown();
    nowNoteEl.textContent = `Düzen kaydedildi: ${name}`;
  };
  layoutSel.onchange = () => {
    layoutDelBtn.disabled = !layoutSel.value;
    const found = savedLayouts.find((l) => l.id === layoutSel.value);
    if (!found) return;
    cols = found.cols || 7;
    rows = found.rows || 4;
    keyConfigs = clone(found.keyConfigs);
    renderSurface();
    if (!keyPanel.hidden) renderKeyEditor();
    persistSoon();
    nowNoteEl.textContent = `Düzen yüklendi: ${found.name}`;
  };
  layoutDelBtn.onclick = async () => {
    if (!layoutSel.value) return;
    await STORAGE_SERBEST.deleteLayout(layoutSel.value);
    savedLayouts = await STORAGE_SERBEST.listLayouts();
    layoutSel.value = '';
    refreshLayoutDropdown();
    nowNoteEl.textContent = 'Düzen silindi.';
  };
  $('#s-layout-reset').onclick = () => {
    cols = 7; rows = 4;
    initKeyConfigs(WIDE_HOTKEYS);
    renderSurface();
    if (!keyPanel.hidden) renderKeyEditor();
    persistSoon();
    nowNoteEl.textContent = 'Varsayılan 28 tuş düzenine dönüldü.';
  };

  // Custom samples & Mic channels
  sampleFile.onchange = async () => {
    const f = sampleFile.files?.[0]; sampleFile.value = ''; if (!f) return;
    try { await loadAudioBytesAsClip(new Uint8Array(await f.arrayBuffer()), f.name, f.type, 'sample'); }
    catch { nowNoteEl.textContent = 'Ses açılamadı; WAV veya MP3 dene.'; }
  };
  sampleClearBtn.onclick = () => { customSample = null; sampleClearBtn.hidden = true; nowNoteEl.textContent = 'Yerleşik seslere dönüldü.'; };
  micBtn.onclick = () => toggleMic('sample');

  addTrackFile.onchange = async () => {
    const f = addTrackFile.files?.[0]; addTrackFile.value = ''; if (!f) return;
    try { await loadAudioBytesAsClip(new Uint8Array(await f.arrayBuffer()), f.name, f.type, 'track'); }
    catch { nowNoteEl.textContent = 'Ses dosyası miksere eklenemedi.'; }
  };
  addMicTrackBtn.onclick = () => toggleMic('track');

  // Vocal recorder controls
  vocalRecBtn.onclick = () => toggleVocalRec();
  if (mixToStudioBtn) {
    mixToStudioBtn.onclick = async () => {
      if (!isEmbedded) return;
      nowNoteEl.textContent = 'Miks Stüdyoya gönderiliyor…';
      try {
        const blob = await SERBEST_AUDIO.renderFullMixWav({
          noteTakes, audioTracks, clipBuffers, globalState: globalStateObj(),
          masterChainItems: getMasterChainItems(), masterVol: (Number(volSlider.value) || 0) / 100
        });
        if (!blob) return;
        const bytes = new Uint8Array(await blob.arrayBuffer());
        await AVE_BRIDGE.getStudio()?.importAudioToClip({
          bytes, name: 'Serbest Miks', mime: 'audio/wav', openTrimmer: true, autoAssignPad: true
        });
        nowNoteEl.textContent = 'Serbest miks Stüdyoya gönderildi.';
      } catch {
        nowNoteEl.textContent = 'Miks Stüdyoya gönderilemedi.';
      }
    };
  }
  vocalMonitorBtn.onclick = () => {
    vocalMonitorOn = !vocalMonitorOn;
    mark(vocalMonitorBtn, vocalMonitorOn);
    rebuildVocalMonitor();
    vocalStatusEl.textContent = vocalMonitorOn
      ? 'Canlı dinleme açık (kulaklık önerilir).'
      : 'Canlı dinleme kapalı.';
  };
  vocalPresetSel.onchange = () => { rebuildVocalMonitor(); };

  // Master FX sliders
  [volSlider, revSlider, filtSlider, delSlider].forEach((sl) => {
    sl.oninput = () => { setSlider(sl, Number(sl.value) | 0); rebuildMasterFX(); };
    sl.addEventListener('wheel', (e) => {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 2;
      setSlider(sl, Math.max(0, Math.min(100, Number(sl.value) + (e.deltaY < 0 ? step : -step))));
      rebuildMasterFX();
    }, { passive: false });
    setSlider(sl, Number(sl.value) | 0);
  });
  tapeBtn.onclick = () => { tapeOn = !tapeOn; mark(tapeBtn, tapeOn); rebuildMasterFX(); };
  driveBtn.onclick = () => { driveOn = !driveOn; mark(driveBtn, driveOn); rebuildMasterFX(); };

  // Recorder & WAV export
  recBtn.onclick = () => { if (recActive) stopRecord(); else startRecord(false); };
  overdubBtn.onclick = () => { if (recActive) stopRecord(); else startRecord(true); };
  playBtn.onclick = () => { if (playing) stopPlayback(); else playMix(false); };
  loopRecBtn.onclick = () => { loopRec = !loopRec; mark(loopRecBtn, loopRec); };
  undoBtn.onclick = () => { noteTakes.pop(); updateRecUI(); };
  clearBtn.onclick = () => { stopPlayback(); noteTakes = []; audioTracks = []; curTake = null; recActive = false; updateRecUI(); };

  wavBtn.onclick = async () => {
    wavBtn.disabled = true;
    nowNoteEl.textContent = 'WAV oluşturuluyor…';
    try {
      const blob = await SERBEST_AUDIO.renderFullMixWav({
        noteTakes, audioTracks, clipBuffers, globalState: globalStateObj(),
        masterChainItems: getMasterChainItems(), masterVol: (Number(volSlider.value) || 0) / 100
      });
      if (!blob) return;
      if (lastWavUrl) URL.revokeObjectURL(lastWavUrl);
      lastWavBlob = blob;
      lastWavUrl = URL.createObjectURL(blob);
      wavDl.href = lastWavUrl;
      wavDl.hidden = false;
      nowNoteEl.textContent = `WAV hazır (${(blob.size / 1024).toFixed(0)} KB).`;
    } catch {
      nowNoteEl.textContent = 'WAV oluşturulamadı.';
    } finally {
      updateRecUI();
    }
  };
  wavSaveBtn.onclick = async () => {
    if (!lastWavBlob) {
      lastWavBlob = await SERBEST_AUDIO.renderFullMixWav({
        noteTakes, audioTracks, clipBuffers, globalState: globalStateObj(),
        masterChainItems: getMasterChainItems(), masterVol: (Number(volSlider.value) || 0) / 100
      });
      if (!lastWavBlob) return;
    }
    if (typeof window.showSaveFilePicker === 'function') {
      try {
        const h = await window.showSaveFilePicker({ suggestedName: 'ave-serbest.wav', types: [{ description: 'WAV ses', accept: { 'audio/wav': ['.wav'] } }] });
        const w = await h.createWritable(); await w.write(lastWavBlob); await w.close();
        nowNoteEl.textContent = 'Seçtiğin klasöre kaydedildi.';
        return;
      } catch (e) { if (e?.name === 'AbortError') return; }
    }
    wavDl.href = URL.createObjectURL(lastWavBlob);
    wavDl.click();
  };

  // Keyboard shortcuts + remap listener
  document.addEventListener('keydown', (e) => {
    if (isEmbedded && AVE_BRIDGE.getActivePane() !== 'serbest') return;
    if (remapListening) {
      e.preventDefault();
      if (e.key !== 'Escape') {
        const ch = e.key.length === 1 ? e.key.toUpperCase() : e.key;
        keyConfigs[selectedKeyIdx].hotkey = ch;
        nowNoteEl.textContent = `Tuş #${selectedKeyIdx + 1} kısayolu → ${ch}`;
        persistSoon();
      }
      remapListening = false;
      mark($('#sk-remap-btn'), false);
      renderKeyEditor(); renderSurface();
      return;
    }

    const tag = e.target?.tagName;
    if (tag === 'SELECT' || tag === 'TEXTAREA' || (tag === 'INPUT' && e.target.type !== 'range')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); wavBtn.click(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const total = cols * rows;
    const upper = e.key.toUpperCase();
    const mappedIdx = keyConfigs.findIndex((c, i) => i < total && !c.empty && (c.hotkey || '').toUpperCase() === upper);
    if (mappedIdx >= 0) {
      e.preventDefault();
      if (!e.repeat) pressKey(mappedIdx, `kbd_${mappedIdx}`);
      return;
    }
    if (e.repeat) return;
    if (e.code === 'Space') { e.preventDefault(); if (!playBtn.disabled) playBtn.click(); }
    else if (e.key === 'Enter') { e.preventDefault(); recBtn.click(); }
    else if (e.key === 'Backspace') { e.preventDefault(); undoBtn.click(); }
    else if (e.key === 'Escape') { e.preventDefault(); panicStop(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); $('#s-oct-down').click(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); $('#s-oct-up').click(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); kit = (kit + 1) % 8; kitSel.value = String(kit); persistSoon(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); kit = (kit + 7) % 8; kitSel.value = String(kit); persistSoon(); }
    else if (e.key === '[') { e.preventDefault(); scale = (scale + 5) % 6; scaleSel.value = String(scale); renderSurface(); persistSoon(); }
    else if (e.key === ']') { e.preventDefault(); scale = (scale + 1) % 6; scaleSel.value = String(scale); renderSurface(); persistSoon(); }
  });
  document.addEventListener('keyup', (e) => {
    if (isEmbedded && AVE_BRIDGE.getActivePane() !== 'serbest') return;
    const total = cols * rows;
    const upper = e.key.toUpperCase();
    const mappedIdx = keyConfigs.findIndex((c, i) => i < total && (c.hotkey || '').toUpperCase() === upper);
    if (mappedIdx >= 0) releaseKey(`kbd_${mappedIdx}`);
  });
  window.addEventListener('blur', () => { [...activeVoices.keys()].forEach(releaseKey); });

  // Initialize Free-Time Performance Log & Slicer UI
  PERF_LOG_UI.init({
    getRootEl: () => root,
    getTakes: () => noteTakes,
    getAudioTracks: () => audioTracks,
    getClipBuffers: () => clipBuffers,
    getTotalDuration: () => totalMixDuration(),
    getKeyLabel: (ev) => {
      const cfg = ev.keyCfg;
      if (cfg?.label) return cfg.label;
      return defaultNoteLabel(ev.idx, ev.bank ?? bank, ev.scale ?? scale, ev.octave ?? octave).label.replace(' ★', '');
    },
    onMutated: () => { updateRecUI(); },
    onPlayRange: (s, e) => playRange(s, e, false, false),
    onStopPlay: () => stopPlayback(),
    onSelectArchive: (id) => loadPerfLog(id),
    onSaveArchive: () => {
      autoArchivePerformance('Performans').then(() => {
        PERF_LOG_UI.setInfo('Mevcut performans loglara kaydedildi.');
      });
    },
    onDeleteArchive: async (id) => {
      await STORAGE_SERBEST.deletePerfLog(id);
      savedPerfLogs = await STORAGE_SERBEST.listPerfLogs();
      if (activePerfLogId === id) activePerfLogId = '';
      PERF_LOG_UI.setArchiveList(savedPerfLogs, activePerfLogId);
      PERF_LOG_UI.setInfo('Performans logu silindi.');
    },
    onExtractToMixer: async (s, e) => {
      if (e - s <= 0.05) return;
      PERF_LOG_UI.setInfo('Parça miksere aktarılıyor…');
      try {
        const blob = await SERBEST_AUDIO.renderFullMixWav({
          noteTakes, audioTracks, clipBuffers, globalState: globalStateObj(),
          masterChainItems: getMasterChainItems(), masterVol: (Number(volSlider.value) || 0) / 100,
          rangeStart: s, rangeEnd: e
        });
        if (!blob) return;
        const bytes = new Uint8Array(await blob.arrayBuffer());
        await loadAudioBytesAsClip(bytes, `Parça ${s.toFixed(1)}-${e.toFixed(1)}s`, 'audio/wav', 'track', { kind: 'Parça' });
        PERF_LOG_UI.setInfo(`Parça (${s.toFixed(1)}–${e.toFixed(1)} sn) miksere eklendi.`);
      } catch {
        PERF_LOG_UI.setInfo('Parça oluşturulamadı.');
      }
    },
    onExtractToKey: async (s, e) => {
      if (e - s <= 0.05) return;
      PERF_LOG_UI.setInfo('Parça tuşa atanıyor…');
      try {
        const blob = await SERBEST_AUDIO.renderFullMixWav({
          noteTakes, audioTracks, clipBuffers, globalState: globalStateObj(),
          masterChainItems: getMasterChainItems(), masterVol: (Number(volSlider.value) || 0) / 100,
          rangeStart: s, rangeEnd: e
        });
        if (!blob) return;
        const ctx = ensureAudio();
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const id = SERBEST_AUDIO.uid('bl');
        const clipName = `Parça ${s.toFixed(1)}-${e.toFixed(1)}s`;
        await STORAGE_SERBEST.putBlob(id, bytes, clipName, 'audio/wav');
        const buf = await ctx.decodeAudioData(bytes.slice().buffer);
        clipBuffers.set(id, { id, name: clipName, buffer: buf, baseMidi: 60 });
        keyConfigs[selectedKeyIdx].layers.push(SERBEST_AUDIO.defaultLayer({ type: 'clip', clipId: id }));
        renderSurface();
        if (!keyPanel.hidden) renderKeyEditor();
        persistSoon();
        PERF_LOG_UI.setInfo(`${clipName} seçili tuşa (#${selectedKeyIdx + 1}) atandı.`);
        nowNoteEl.textContent = `${clipName} tuş #${selectedKeyIdx + 1}'e katman olarak eklendi.`;
      } catch {
        PERF_LOG_UI.setInfo('Parça tuşa atanamadı.');
      }
    },
    onTrimKeep: (s, e) => {
      if (e - s <= 0.05) return;
      noteTakes = noteTakes.map((tk) => ({
        ...tk,
        events: tk.events
          .filter((ev) => ev.atSec + ev.durSec > s && ev.atSec < e)
          .map((ev) => {
            const ns = Math.max(0, ev.atSec - s);
            const ne = Math.min(e - s, ev.atSec + ev.durSec - s);
            return { ...ev, atSec: Number(ns.toFixed(3)), durSec: Math.max(0.06, Number((ne - ns).toFixed(3))) };
          })
      })).filter((tk) => tk.events.length > 0);

      audioTracks = audioTracks.map((ch) => {
        const clip = clipBuffers.get(ch.blobId);
        const buf = clip?.buffer || clip;
        if (!buf || !buf.duration) return null;
        const rate = Math.max(0.5, Math.min(2.0, Number(ch.rate) || 1));
        const ts = Math.max(0, Number(ch.trimStartSec) || 0);
        const te = ch.trimEndSec != null ? Math.min(buf.duration, Number(ch.trimEndSec)) : buf.duration;
        const chStart = Math.max(0, Number(ch.offsetSec) || 0);
        const chEnd = chStart + Math.max(0.02, te - ts) / rate;
        const ovStart = Math.max(s, chStart);
        const ovEnd = Math.min(e, chEnd);
        if (ovEnd <= ovStart + 0.03) return null;
        return {
          ...ch,
          offsetSec: Number((ovStart - s).toFixed(3)),
          trimStartSec: Number((ts + (ovStart - chStart) * rate).toFixed(3)),
          trimEndSec: Number(Math.min(buf.duration, ts + (ovEnd - chStart) * rate).toFixed(3))
        };
      }).filter(Boolean);

      updateRecUI();
      PERF_LOG_UI.setRange(0, totalMixDuration());
      PERF_LOG_UI.setInfo(`Kırpıldı (${(e - s).toFixed(2)} sn). Özgün halini üstteki listeden geri çağırabilirsin.`);
    },
    onExportRangeWav: async (s, e) => {
      if (e - s <= 0.05) return;
      PERF_LOG_UI.setInfo('Parça WAV hazırlanıyor…');
      try {
        const blob = await SERBEST_AUDIO.renderFullMixWav({
          noteTakes, audioTracks, clipBuffers, globalState: globalStateObj(),
          masterChainItems: getMasterChainItems(), masterVol: (Number(volSlider.value) || 0) / 100,
          rangeStart: s, rangeEnd: e
        });
        if (!blob) return;
        if (lastSelWavUrl) URL.revokeObjectURL(lastSelWavUrl);
        lastSelWavUrl = URL.createObjectURL(blob);
        PERF_LOG_UI.setRangeWavReady(lastSelWavUrl, blob.size);
      } catch {
        PERF_LOG_UI.setInfo('Parça WAV oluşturulamadı.');
      }
    },
    onSendRangeToStudio: async (s, e) => {
      if (!isEmbedded || e - s <= 0.05) return;
      PERF_LOG_UI.setInfo('Seçili parça Stüdyoya gönderiliyor…');
      try {
        const blob = await SERBEST_AUDIO.renderFullMixWav({
          noteTakes, audioTracks, clipBuffers, globalState: globalStateObj(),
          masterChainItems: getMasterChainItems(), masterVol: (Number(volSlider.value) || 0) / 100,
          rangeStart: s, rangeEnd: e
        });
        if (!blob) return;
        const bytes = new Uint8Array(await blob.arrayBuffer());
        await AVE_BRIDGE.getStudio()?.importAudioToClip({
          bytes, name: `Serbest ${s.toFixed(1)}-${e.toFixed(1)}s`, mime: 'audio/wav', openTrimmer: true, autoAssignPad: true
        });
        PERF_LOG_UI.setInfo(`Parça (${s.toFixed(1)}–${e.toFixed(1)} sn) Stüdyoya gönderildi.`);
      } catch {
        PERF_LOG_UI.setInfo('Parça Stüdyoya gönderilemedi.');
      }
    }
  });

  if (isEmbedded) {
    AVE_BRIDGE.registerSerbest({
      setTheme: (look, toneHex) => {
        if (look === 'dark' || look === 'tetos') {
          themeSel.value = look;
          root.dataset.look = look;
        }
        if (/^#[\da-f]{6}$/i.test(toneHex || '')) toneInput.value = toneHex;
        paintTone();
        drawScope();
        PERF_LOG_UI.draw();
      },
      syncMusical: ({ kit: k, scale: sc, octave: oct, chordMode: ch, sustainMode: su }) => {
        if (k != null && k >= 0 && k <= 7) { kit = k | 0; kitSel.value = String(kit); }
        if (sc != null && sc >= 0 && sc <= 5) { scale = sc | 0; scaleSel.value = String(scale); }
        if (Number.isInteger(oct)) { octave = Math.max(-3, Math.min(2, oct)); octOut.textContent = `Okt ${octave > 0 ? '+' : ''}${octave}`; }
        if (typeof ch === 'boolean') { chordMode = ch; mark(chordBtn, chordMode); }
        if (typeof su === 'boolean') { sustainMode = su; mark(sustainBtn, sustainMode); }
        renderSurface();
        nowNoteEl.textContent = `Stüdyodan eşitlendi: ${KIT_NAMES[kit]} · ${scaleSel.options[scale]?.text || ''} · Okt ${octave > 0 ? '+' : ''}${octave}`;
      },
      importAudioTrack: async ({ bytes, name, mime, kind }) => {
        await loadAudioBytesAsClip(bytes, name, mime || 'audio/wav', 'track', { kind: kind || 'Stüdyo' });
        PERF_LOG_UI.setRange(0, totalMixDuration());
        await autoArchivePerformance('Stüdyo');
      },
      refreshLayout: () => {
        drawScope();
        PERF_LOG_UI.refresh(false);
      },
      stopAll: () => panicStop()
    });
  }

  // Restore saved state, layouts & performance logs from IndexedDB
  (async () => {
    try {
      const st = await STORAGE_SERBEST.loadState();
      if (st) {
        if (!isEmbedded) {
          if (st.theme === 'dark' || st.theme === 'tetos') themeSel.value = st.theme;
          if (/^#[\da-f]{6}$/i.test(st.tone || '')) toneInput.value = st.tone;
        }
        if (st.cols >= 2 && st.cols <= 10) cols = st.cols;
        if (st.rows >= 1 && st.rows <= 5) rows = st.rows;
        if (st.bank >= 0 && st.bank <= 3) bank = st.bank;
        if (st.kit >= 0 && st.kit <= 7) kit = st.kit;
        if (st.scale >= 0 && st.scale <= 5) scale = st.scale;
        if (Number.isInteger(st.octave)) octave = Math.max(-3, Math.min(2, st.octave));
        chordMode = !!st.chordMode;
        sustainMode = !!st.sustainMode;
        if (Array.isArray(st.keyConfigs) && st.keyConfigs.length >= 28) keyConfigs = st.keyConfigs;
      }
      savedLayouts = await STORAGE_SERBEST.listLayouts();
      savedPerfLogs = await STORAGE_SERBEST.listPerfLogs();
    } catch {}
    kitSel.value = String(kit);
    scaleSel.value = String(scale);
    octOut.textContent = `Okt ${octave > 0 ? '+' : ''}${octave}`;
    $$('.s-bank').forEach((x) => mark(x, Number(x.dataset.bank) === bank));
    mark(chordBtn, chordMode);
    mark(sustainBtn, sustainMode);
    paintTone();
    root.dataset.look = themeSel.value;
    if (!isEmbedded) document.body.style.background = themeSel.value === 'dark' ? '#1c1c1c' : '#60609e';
    refreshLayoutDropdown();
    PERF_LOG_UI.setArchiveList(savedPerfLogs, activePerfLogId);
    renderSurface();
    updateRecUI();
    PERF_LOG_UI.refresh(true);
    drawScope();
  })();
})();
