/* AVE Loop V1 — Main Studio Controller */
const APP = (() => {
  const DEMO_LIMIT = 24;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  const root = $('#ave-loop-desk');
  const themeSel = $('#ave-look');
  const toneInput = $('#ave-tone');
  const defaultTone = toneInput.defaultValue;
  const statusEl = $('#ave-status');
  const warningEl = $('.a-warning');
  const tabsEl = $('.a-tabs');
  const closedSel = $('#ave-closed');
  const editorEl = $('.a-editor');
  const titleInput = $('#ave-title');
  const playBtn = $('#ave-play');
  const recBtn = $('#ave-rec');
  const undoBtn = $('#ave-undo');
  const cutBtn = $('#ave-cut');
  const kitSel = $('#ave-kit');
  const beatsSel = $('#ave-beats');
  const bpmOut = $('#ave-bpm');
  const scenesEl = $('#ave-scenes');
  const sceneStatusEl = $('#ave-scene-status');
  const perfRecBtn = $('#ave-perf-rec');
  const perfPlayBtn = $('#ave-perf-play');
  const perfInfoEl = $('#ave-perf-info');
  const gridBtn = $('#ave-grid');
  const waveBtn = $('#ave-wave');
  const layerBeatsSel = $('#ave-layer-beats');
  const progressBar = $('.a-progress div');
  const quartersEl = $('#ave-quarters');
  const keynameEl = $('#ave-keyname');
  const otherEl = $('#ave-other');
  const phaseEl = $('#ave-phase');
  const volSlider = $('#ave-vol-slider');
  const fxAddSel = $('#ave-add');
  const fxBypassBtn = $('#ave-bypass');
  const chainEl = $('#ave-chain');
  const hintEl = $('#ave-hint');
  const footK = $('#ave-foot-k');
  const footV = $('#ave-foot-v');
  const msOut = $('#ave-ms');
  const rawDot = $('#ave-raw');
  const placedDot = $('#ave-adjusted');
  const modeBtns = $$('.a-modes button');

  // Clip importer controls
  const importBtn = $('#ave-import');
  const clipBox = $('#ave-clip');
  const clipTitle = $('#ave-cliptitle');
  const fileInput = $('#ave-file');
  const beginInput = $('#ave-in');
  const finishInput = $('#ave-out');
  const listenBtn = $('#ave-listen');
  const takeBtn = $('#ave-take');
  const unlinkBtn = $('#ave-unlink');
  const fileMsg = $('#ave-filemsg');

  // Dialogs
  const fxDlg = $('#dlg-fx-studio');
  const exportDlg = $('#dlg-export');

  // App state
  let docs = [DATA.createDoc('İlk denemem', true)];
  let current = 0;
  let grid = true;
  let fxFavorites = new Set();
  let fxRecents = [];
  let fxPresets = [];
  let wamFavorites = new Set();
  let blocked = false;
  let saveTimer = 0;
  let saveChain = Promise.resolve();
  let saveSeq = 0;

  // Transport state
  let clock = null;
  let originMs = 0;
  let queuedStep = 0;
  let curStep = 0;
  let lastGlobalLoop = 0;
  let armed = false;
  let recEndStep = 0;
  let pendingScene = null;
  const idlePlayHtml = playBtn.innerHTML;

  // Clip importer draft
  let clipDraft = null; // { blobId, name, mime, bytes, buffer, start, end, duration }
  let clipBank = 0;
  let clipPad = 12;
  let clipReqId = 0;

  // Effect Studio state
  let fxTab = 'builtin';
  let fxTarget = 0; // 0..3 | 'master'
  let fxPreview = null; // { target, fxId, item: [id, amt, 1], enabled: true }

  // Export preview state
  let wavBlobUrl = null;
  let lastWavBlob = null;
  let lastWavName = 'ave-loop.wav';
  let wavAudioEl = null;

  // V2 helper / beginner / arrangement / XY state
  let metronomeOn = false;
  let countInOn = false;
  let countInTimer = 0;
  let lastMetronomeBeat = -1;
  let arrPlaying = false;
  let arrPos = 0;
  let guideDone = new Set();
  let lastHitPad = 12;
  const scaleSel = $('#ave-scale');
  const chordBtn = $('#ave-chord');
  const sliceBtns = [$('#ave-slice-4'), $('#ave-slice-8'), $('#ave-slice-16')];
  const micBtn = $('#ave-mic-rec');

  // V3 sustained press/release, loop latch, and per-layer kit
  let loopLatchOn = false;
  const latchedLoops = new Map(); // slotKey -> { bank, pad, handle }
  const activeHolds = new Map(); // token -> { pad, bank, startMs, handle, evRef, recentEntry }
  const layerKitSel = $('#ave-layer-kit');
  const sustainBtn = $('#ave-sustain');
  const loopLatchBtn = $('#ave-loop-latch');
  const octDownBtn = $('#ave-oct-down');
  const octUpBtn = $('#ave-oct-up');
  const octOut = $('#ave-oct-out');

  function fmtOctave(v) {
    const n = Math.max(-3, Math.min(2, Number(v) | 0));
    return `Okt ${n > 0 ? '+' : ''}${n}`;
  }

  function setOctave(next) {
    const v = Math.max(-3, Math.min(2, Number(next) | 0));
    doc().octave = v;
    if (octOut) octOut.textContent = fmtOctave(v);
    updateBankUI();
    saveSoon();
    say('Oktav', `${fmtOctave(v)} — sesler ${v < 0 ? 'kalınlaştırıldı' : v > 0 ? 'inceltildi' : 'varsayılan tona döndü'}.`);
  }

  function syncThemeBody() {
    document.body.style.background = themeSel.value === 'dark' ? '#1c1c1c' : '#60609e';
  }

  function clearLatchedLoops() {
    for (const entry of latchedLoops.values()) {
      try { entry.handle?.release?.(0); } catch {}
    }
    latchedLoops.clear();
    pads.forEach((p) => p.classList.remove('latched'));
  }

  const doc = () => docs[current] || docs[0];
  const scene = () => {
    const d = doc();
    return d.scenes[d.currentScene] || d.scenes[0];
  };
  const stepDurMs = () => 15000 / Math.max(50, Math.min(200, doc().bpm));

  const mk = (cls, html, fn) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = cls;
    el.innerHTML = html;
    el.onclick = fn;
    return el;
  };
  const mark = (el, on) => el.setAttribute('aria-pressed', String(!!on));
  const say = (k, v) => {
    footK.textContent = k;
    footV.textContent = v;
  };
  const setStatus = (mode, text) => {
    statusEl.dataset.state = mode;
    statusEl.textContent = text;
  };
  const setWarn = (text) => {
    warningEl.textContent = text || '';
    warningEl.hidden = !text;
  };

  function setSlider(el, v) {
    el.value = String(v);
    el.style.setProperty('--f', `${v}%`);
    if (el.nextElementSibling && el.nextElementSibling.tagName === 'OUTPUT') {
      el.nextElementSibling.textContent = `%${v}`;
    }
  }

  function luminance(rgb) {
    return rgb.reduce((sum, x, i) => {
      const n = x / 255;
      return sum + [0.2126, 0.7152, 0.0722][i] * (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
    }, 0);
  }

  function paintTone() {
    const hex = /^#[\da-f]{6}$/i.test(toneInput.value) ? toneInput.value : defaultTone;
    const rgb = hex.slice(1).match(/../g).map((x) => parseInt(x, 16));
    let bright = rgb.slice();
    let guard = 0;
    while (luminance(bright) < 0.42 && guard++ < 40) {
      bright = bright.map((x) => Math.ceil(x + (255 - x) * 0.08));
    }
    root.style.setProperty('--custom', hex);
    root.style.setProperty('--bright', `rgb(${bright.join(',')})`);
    root.style.setProperty('--on-custom', luminance(rgb) > 0.179 ? '#000' : '#fff');
    LIVE_FX.drawXY();
    MIC_SLICE.drawWaveform();
    if (typeof PERF_LOG_MODAL !== 'undefined') PERF_LOG_MODAL.draw();
    if (typeof SYNTH_MAKER !== 'undefined') SYNTH_MAKER.drawWave();
  }

  // Sync kit selects dynamically from DATA.KITS (14 profiles)
  function syncKitSelects() {
    kitSel.replaceChildren();
    DATA.KITS.forEach((k, i) => kitSel.add(new Option(k.name, String(i))));
    if (layerKitSel) {
      layerKitSel.replaceChildren();
      layerKitSel.add(new Option('Proje seti', ''));
      DATA.KITS.forEach((k, i) => layerKitSel.add(new Option(k.name, String(i))));
    }
  }
  syncKitSelects();

  // Build left sound palette buttons (decoupled from right Layers list!)
  DATA.BANKS.forEach((name, i) => {
    const bBtn = mk('a-lit', name, () => chooseSoundBank(i));
    $('.a-banks').append(bBtn);
  });

  // Dynamic unlimited layer rows
  let tracks = [];
  let vocalRec = null;
  let vocalStream = null;
  let vocalChunks = [];
  let vocalAnalyser = null;
  let vocalSrcNode = null;
  let vocalMeterRaf = 0;

  const VOCAL_PRESETS = {
    clean: [[11, 40, 1], [4, 25, 1]],
    studio: [[11, 45, 1], [6, 32, 1], [4, 25, 1]],
    lofi: [[9, 42, 1], [0, 22, 1]],
    radio: [[5, 58, 1], [8, 25, 1]],
    space: [[6, 55, 1], [7, 32, 1], [10, 28, 1]],
    raw: []
  };

  function fmtPan(p) {
    const v = Math.round(Number(p) || 0);
    if (v === 0) return 'Orta';
    return v < 0 ? `Sol %${-v}` : `Sağ %${v}`;
  }

  function syncTrackRows() {
    const sc = scene();
    const layers = sc.layers || [];
    const loopEl = $('.a-loop');
    if (tracks.length === layers.length && tracks.every((tr, i) => tr.layerId === layers[i].id)) return;
    loopEl.replaceChildren();
    tracks = layers.map((ly, i) => {
      const t = document.createElement('div');
      t.className = 'a-track';
      const nameBtn = mk('a-name', `<span class="a-nm-txt">${ly.name}</span><span class="a-lenbadge">${ly.beats}v</span>`, () => chooseLayer(i));
      nameBtn.title = 'Bu katmanı seç (sol ses grubundan bağımsız)';
      const lane = document.createElement('div');
      lane.className = 'a-lane a-in';
      lane.onclick = () => chooseLayer(i);

      const volIn = document.createElement('input');
      volIn.type = 'range';
      volIn.className = 'a-track-vol';
      volIn.min = '0';
      volIn.max = '100';
      volIn.value = String(ly.vol ?? 76);
      volIn.style.setProperty('--f', `${ly.vol ?? 76}%`);
      volIn.setAttribute('aria-label', `${ly.name} ses seviyesi`);
      volIn.title = `${ly.name} sesi: %${ly.vol ?? 76}`;
      volIn.oninput = () => {
        const v = Number(volIn.value) | 0;
        ly.vol = v;
        volIn.style.setProperty('--f', `${v}%`);
        volIn.title = `${ly.name} sesi: %${v}`;
        if (i === doc().active) setSlider(volSlider, v);
        AUDIO.updateLayerLevel(i, sc);
        saveSoon();
      };
      volIn.onchange = () => {
        PERF.recordEvent({ type: 'vol', layerIndex: i, bank: i, value: Number(volIn.value) | 0 });
        saveNow();
      };
      volIn.addEventListener('wheel', (e) => {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const next = Math.max(0, Math.min(100, Number(volIn.value) + (e.deltaY < 0 ? step : -step)));
        volIn.value = String(next);
        volIn.dispatchEvent(new Event('input', { bubbles: true }));
        volIn.dispatchEvent(new Event('change', { bubbles: true }));
      }, { passive: false });

      const muteBtn = mk('a-mute', '', () => toggleMute(i));
      const delBtn = mk('a-track-del', '×', () => deleteLayer(i));
      delBtn.setAttribute('aria-label', `${ly.name} katmanını sil`);
      delBtn.title = 'Katmanı sil';
      delBtn.disabled = layers.length <= 1;

      t.append(nameBtn, lane, volIn, muteBtn, delBtn);
      loopEl.append(t);
      return {
        layerId: ly.id, t, nameBtn,
        nmTxt: nameBtn.querySelector('.a-nm-txt'),
        lenBadge: nameBtn.querySelector('.a-lenbadge'),
        lane, volIn, muteBtn, delBtn, cells: null, head: null
      };
    });
  }

  function addNewLayer(opts = {}) {
    const d = doc();
    const sc = scene();
    if (sc.layers.length >= 24) {
      say('Katman sınırı', 'Bir bölümde en fazla 24 katman açılabilir.');
      return -1;
    }
    const idx = sc.layers.length;
    const ly = DATA.createLayer(idx, opts);
    sc.layers.push(ly);
    d.active = idx;
    AUDIO.rebuildAll(d);
    renderAll();
    say(ly.name, opts.kind === 'audio' ? 'Yeni ses/vokal katmanı eklendi.' : 'Yeni serbest katman eklendi; soldan istediğin sesi çalabilirsin.');
    saveNow();
    return idx;
  }

  function deleteLayer(i) {
    const d = doc();
    const sc = scene();
    if (sc.layers.length <= 1) return;
    const removed = sc.layers.splice(i, 1)[0];
    if (d.active >= sc.layers.length) d.active = sc.layers.length - 1;
    AUDIO.rebuildAll(d);
    renderAll();
    say('Katman silindi', `${removed.name} kaldırıldı.`);
    saveNow();
  }

  const pads = DATA.KEYS.map((key, i) => {
    const p = mk('a-pad a-lit', '', (e) => {
      if (!e.detail) {
        pressPad(i, e.timeStamp, `kbd_btn_${i}`);
        setTimeout(() => releasePad(`kbd_btn_${i}`, performance.now()), 90);
      }
    });
    p.onpointerdown = (e) => {
      if (e.button !== 0) return;
      const token = `ptr_${e.pointerId}`;
      p.setPointerCapture?.(e.pointerId);
      pressPad(i, e.timeStamp, token);
    };
    const up = (e) => releasePad(`ptr_${e.pointerId}`, e.timeStamp);
    p.onpointerup = up;
    p.onpointercancel = up;
    $('.a-pads').append(p);
    return p;
  });

  const speakerSvg = '<svg class="a-symbol" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 7h3l5-4v14l-5-4H2z"/>';

  AUDIO.bindMeter($('#ave-meter'), $('#ave-clipind'));

  // Undo helper
  function pushUndo(layerIdx) {
    const d = doc();
    const sc = scene();
    const ly = sc.layers[layerIdx];
    if (!ly) return;
    d.last = {
      sceneIndex: d.currentScene,
      layerIndex: layerIdx,
      events: DATA.clone(ly.events || []),
      muted: !!ly.muted
    };
    undoBtn.disabled = false;
  }

  function uniqueName(base, excludeIdx = -1) {
    const exists = (s) =>
      docs.some((d, j) => j !== excludeIdx && d.name.toLocaleLowerCase('tr') === s.toLocaleLowerCase('tr'));
    const fit = (s, n) => s.slice(0, n).replace(/[\uD800-\uDBFF]$/, '').trim();
    let cand = fit(base, 24) || 'Çalışma';
    let i = 2;
    while (exists(cand)) {
      const suf = ` ${i++}`;
      cand = fit(base, 24 - suf.length) + suf;
    }
    return cand;
  }

  // Persistence helpers
  function buildMeta() {
    return {
      theme: themeSel.value,
      tone: toneInput.value,
      grid,
      current,
      fxFavorites: [...fxFavorites],
      fxRecents: fxRecents.slice(0, 12),
      fxPresets: fxPresets.slice(0, 24),
      wamFavorites: [...wamFavorites]
    };
  }

  function saveSoon() {
    if (blocked) return;
    clearTimeout(saveTimer);
    setStatus('pending', 'Saklanıyor…');
    saveTimer = setTimeout(() => { saveNow(); }, 130);
  }

  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    if (blocked) return Promise.resolve({ ok: false, reason: 'blocked' });
    doc().updatedAt = Date.now();
    const seq = ++saveSeq;
    const docsSnapshot = DATA.clone(docs.map((d) => ({ ...d, last: null })));
    const metaSnapshot = buildMeta();
    setStatus('pending', 'Saklanıyor…');

    saveChain = saveChain.then(async () => {
      if (blocked) return { ok: false, reason: 'blocked' };
      const res = await STORAGE.commitWorkspace({ docs: docsSnapshot, meta: metaSnapshot });
      if (res.ok) {
        if (seq === saveSeq && !saveTimer) {
          setStatus('ok', 'Taslaklar saklandı');
          setWarn('');
        }
      } else {
        if (res.reason === 'stale') blocked = true;
        setStatus('error', res.reason === 'stale' ? 'Kayıt durdu' : 'Kaydedilemedi');
        setWarn(res.message || 'Kayıt başarısız. Önceki sağlam kayıt korundu.');
      }
      return res;
    });
    return saveChain;
  }

  async function hydrateDocClips(d) {
    const ids = new Set();
    Object.values(d.clips || {}).forEach((clip) => { if (clip?.blobId) ids.add(clip.blobId); });
    (d.scenes || []).forEach((sc) => (sc.layers || []).forEach((ly) => { if (ly.audioClip?.blobId) ids.add(ly.audioClip.blobId); }));
    for (const blobId of ids) {
      if (AUDIO.getDecoded(blobId)) continue;
      try {
        const rec = await STORAGE.getBlob(blobId);
        if (rec && rec.bytes) await AUDIO.decodeBlob(blobId, rec.bytes);
      } catch {
        // Leave clip metadata intact; warn on trigger if missing
      }
    }
  }

    // Rendering functions
  function drawTabs() {
    tabsEl.replaceChildren();
    const closedCount = docs.filter((d) => d.closed).length;
    closedSel.hidden = closedCount === 0;
    closedSel.replaceChildren(new Option(`Kapalılar (${closedCount})`, ''));

    docs.forEach((d, i) => {
      if (d.closed) {
        closedSel.add(new Option(d.name, String(i)));
        return;
      }
      const grp = document.createElement('div');
      grp.className = 'a-page';
      const tab = mk('a-doc', '', () => switchDoc(i));
      tab.textContent = d.name;
      mark(tab, i === current);
      grp.append(tab);
      if (i === current) {
        const pen = mk(
          'a-mini',
          '<svg class="a-symbol" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 12L14 2l4 4L8 16l-6 2zM12 4l4 4"/></svg>',
          () => {
            editorEl.hidden = false;
            titleInput.value = doc().name;
            titleInput.focus();
            titleInput.select();
          }
        );
        pen.setAttribute('aria-label', 'Çalışmayı yeniden adlandır');
        grp.append(pen);
        if (docs.length - closedCount > 1) {
          const closeB = mk(
            'a-mini',
            '<svg class="a-symbol" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg>',
            closeCurrentDoc
          );
          closeB.setAttribute('aria-label', 'Sekmeyi kapat ve Kapalılar listesinde tut');
          grp.append(closeB);
        }
      }
      tabsEl.append(grp);
    });
  }

  function markGuide(stepKey) {
    if (!stepKey || guideDone.has(stepKey)) return;
    guideDone.add(stepKey);
    const li = $(`#ave-guide-steps li[data-g="${stepKey}"]`);
    if (li) li.classList.add('done');
  }

  function drawArrangement() {
    const d = doc();
    const list = $('#ave-arr-list');
    list.replaceChildren();
    const arr = Array.isArray(d.arrangement) && d.arrangement.length ? d.arrangement : [d.currentScene];
    arr.forEach((scIdx, pos) => {
      const sc = d.scenes[scIdx];
      if (!sc) return;
      const chip = mk('a-arr-chip', sc.name, () => {
        if (arr.length > 1) {
          d.arrangement.splice(pos, 1);
          drawArrangement();
          saveSoon();
        }
      });
      chip.title = 'Sıradan çıkarmak için tıkla';
      if (arrPlaying && pos === arrPos) chip.classList.add('playing');
      list.append(chip);
    });
    mark($('#ave-arr-play'), arrPlaying);
  }

  function drawScenes() {
    const d = doc();
    scenesEl.replaceChildren();
    d.scenes.forEach((sc, idx) => {
      const b = mk('a-scene-btn', sc.name, () => selectScene(idx));
      mark(b, idx === d.currentScene);
      if (pendingScene === idx) b.classList.add('queued');
      scenesEl.append(b);
    });
    if (pendingScene !== null && d.scenes[pendingScene]) {
      sceneStatusEl.textContent = `Sıradaki: ${d.scenes[pendingScene].name}`;
    } else {
      sceneStatusEl.textContent = `Aktif: ${scene().name} (${scene().beats} vuruş)`;
    }
    $('#ave-scene-copy').disabled = d.scenes.length >= 6;
    drawArrangement();
  }

  function drawRuler() {
    const beats = scene().beats;
    quartersEl.innerHTML = '';
    // Keep 4 visual beat groups for <=4, 8 for 8, 8 pairs for 16 to avoid crowding
    const groupCount = beats === 4 ? 4 : 8;
    quartersEl.style.gridTemplateColumns = `repeat(${groupCount}, 1fr)`;
    for (let i = 0; i < groupCount; i++) {
      const b = document.createElement('b');
      b.textContent = beats === 16 ? String(i * 2 + 1) : String(i + 1);
      quartersEl.append(b);
    }
  }

  function drawTiming() {
    const d = doc();
    const sc = scene();
    const ly = sc.layers[d.active] || sc.layers[0];
    if (!ly) return;
    const maxSteps = (ly.beats || sc.beats) * 4;
    modeBtns.forEach((b, idx) => mark(b, idx === (ly.snap || 0)));
    const ev = (ly.events || []).at(-1);
    if (!ev) {
      msOut.textContent = 'Vuruş bekliyor';
      rawDot.hidden = placedDot.hidden = true;
      return;
    }
    const { d: off } = DATA.eventOffsetSteps(ev, maxSteps);
    const p = off * (1 - (ly.snap || 0) / 2);
    const srcMs = Math.round(Math.abs(off) * stepDurMs());
    const adjMs = Math.round(Math.abs(p) * stepDurMs());
    const sign = adjMs === 0 ? 'hizada' : p > 0 ? 'geç' : 'erken';
    msOut.textContent =
      adjMs === 0 && srcMs === 0
        ? 'Tam çizgide'
        : srcMs !== adjMs
          ? `${srcMs} → ${adjMs} ms${adjMs ? ' ' + sign : ''}`
          : `${adjMs} ms ${sign}`;
    rawDot.hidden = placedDot.hidden = false;
    rawDot.style.left = `${Math.max(4, Math.min(96, 50 + off * 96))}%`;
    placedDot.style.left = `${Math.max(4, Math.min(96, 50 + p * 96))}%`;
  }

  function drawRack() {
    const d = doc();
    const sc = scene();
    const li = d.active;
    const ly = sc.layers[li] || sc.layers[0];
    if (!ly) return;
    $('#ave-target').textContent = ly.name;
    const nameIn = $('#ave-layer-name');
    if (nameIn && document.activeElement !== nameIn) nameIn.value = ly.name;
    mark(fxBypassBtn, !!ly.bypass);
    fxBypassBtn.textContent = ly.bypass ? 'Efektleri aç' : 'Efektsiz';
    $('.a-panel').classList.toggle('a-bypassed', !!ly.bypass);
    setSlider(volSlider, ly.vol ?? 76);

    const panIn = $('#ave-layer-pan');
    const panOut = $('#ave-pan-out');
    if (panIn) {
      const pv = Math.max(-100, Math.min(100, Number(ly.pan) || 0));
      panIn.value = String(pv);
      panIn.style.setProperty('--f', `${Math.round((pv + 100) / 2)}%`);
      if (panOut) panOut.textContent = fmtPan(pv);
    }

    layerBeatsSel.value = String(ly.beats || sc.beats);
    if (layerKitSel) layerKitSel.value = ly.kit === null || ly.kit === undefined ? '' : String(ly.kit);
    const layerOctSel = $('#ave-layer-oct');
    if (layerOctSel) layerOctSel.value = ly.octave === null || ly.octave === undefined ? '' : String(ly.octave);
    const layerScaleSel = $('#ave-layer-scale');
    if (layerScaleSel) layerScaleSel.value = ly.scale === null || ly.scale === undefined ? '' : String(ly.scale);

    const list = ly.rack || [];
    hintEl.textContent = ly.bypass
      ? 'Şu anda yalnızca özgün ses duyulur. Ayarların korunur.'
      : list.length
        ? 'Açma düğmesi tek efekti kapatır. Oklarla sırayı değiştir. Efektsiz ile özgün sesi karşılaştır.'
        : 'Efekt ekle menüsünden veya Efekt Stüdyosu\u2019ndan efekt ekle.';

    fxAddSel.replaceChildren(new Option('+ Efekt ekle', ''));
    DATA.BUILTIN_FX.forEach((fx) => {
      if (!list.some((e) => e[0] === fx.id)) fxAddSel.add(new Option(fx.name, String(fx.id)));
    });
    fxAddSel.disabled = fxAddSel.options.length === 1;

    chainEl.replaceChildren();
    list.forEach((item, index) => {
      const fx = DATA.BUILTIN_FX[item[0]];
      if (!fx) return;
      const row = document.createElement('div');
      row.className = 'a-effect';
      row.dataset.off = String(!item[2]);

      const power = mk(
        '',
        '<svg class="a-symbol" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2v8M5 5a7 7 0 1 0 10 0"/></svg>',
        () => {
          item[2] = item[2] ? 0 : 1;
          PERF.recordEvent({ type: 'fx', layerIndex: li, bank: li, id: fx.id, amount: item[1], on: item[2] });
          AUDIO.rebuildLayerBus(li, sc, d.bpm);
          drawRack();
          say(fx.name, item[2] ? 'Efekt açık.' : 'Efekt kapalı. Ayarın korundu.');
          saveNow();
        }
      );
      power.setAttribute('aria-label', `${fx.name} açık`);
      mark(power, !!item[2]);

      const control = document.createElement('label');
      control.innerHTML = `${fx.name}<input type="range" min="0" max="100"><output></output>`;
      const range = control.querySelector('input');
      range.setAttribute('aria-label', fx.name);
      setSlider(range, item[1]);
      range.oninput = () => {
        item[1] = Number(range.value) | 0;
        setSlider(range, item[1]);
        AUDIO.updateLayerLevel(li, sc);
        say(fx.name, fx.tip);
        saveSoon();
      };
      range.onchange = () => {
        PERF.recordEvent({ type: 'fx', layerIndex: li, bank: li, id: fx.id, amount: item[1], on: item[2] });
        saveNow();
      };
      range.onfocus = () => { hintEl.textContent = `${fx.name} · ${fx.tip}`; };
      row.onpointerenter = () => { hintEl.textContent = `${fx.name} · ${fx.tip}`; };

      const move = mk('', index ? '↑' : '↓', () => {
        const pos = index === 0 ? 1 : index - 1;
        list.splice(index, 1);
        list.splice(pos, 0, item);
        AUDIO.rebuildLayerBus(li, sc, d.bpm);
        drawRack();
        say(fx.name, 'Efekt sırası değişti.');
        saveNow();
      });
      move.disabled = list.length < 2;
      move.setAttribute('aria-label', `${fx.name} ${index ? 'üst sıraya' : 'alt sıraya'}`);

      const remove = mk('', '×', () => {
        list.splice(index, 1);
        AUDIO.rebuildLayerBus(li, sc, d.bpm);
        drawRack();
        say(fx.name, 'Bu katmandan kaldırıldı.');
        saveNow();
      });
      remove.setAttribute('aria-label', `${fx.name} efektini kaldır`);

      row.append(power, control, move, remove);
      chainEl.append(row);
    });
  }

  function drawTracks() {
    const d = doc();
    const sc = scene();
    syncTrackRows();
    mark(gridBtn, grid);
    mark(waveBtn, !grid);
    $('.a-progress').hidden = grid;
    $('.a-ruler').hidden = !grid;
    drawRuler();
    drawTiming();

    const sb = d.soundBank ?? 0;
    const sel = d.selected;
    const clipSelected = sel >= 0 ? d.clips?.[DATA.slotKey(sb, sel)] : null;
    keynameEl.textContent =
      grid && sel >= 0
        ? `${DATA.KEYS[sel]} · ${clipSelected ? clipSelected.name : DATA.bankNames(sb)[sel]}`
        : (sc.layers[d.active]?.name || 'Katman');
    otherEl.textContent = grid && sel >= 0 ? 'Diğer sesler' : 'Diğer katmanlar';

    tracks.forEach((tr, i) => {
      const ly = sc.layers[i];
      if (!ly) return;
      const layerSteps = (ly.beats || sc.beats) * 4;
      const list = ly.events || [];
      tr.t.dataset.picked = String(i === d.active);
      tr.t.dataset.muted = String(!!ly.muted);
      mark(tr.nameBtn, i === d.active);
      mark(tr.muteBtn, !!ly.muted);
      tr.nmTxt.textContent = ly.name;
      tr.lenBadge.textContent = ly.kind === 'audio' ? 'SES' : `${ly.beats}v`;
      if (document.activeElement !== tr.volIn) {
        const v = ly.vol ?? 76;
        tr.volIn.value = String(v);
        tr.volIn.style.setProperty('--f', `${v}%`);
        tr.volIn.title = `${ly.name} sesi: %${v}`;
      }
      tr.delBtn.disabled = sc.layers.length <= 1;
      tr.muteBtn.innerHTML =
        speakerSvg +
        (ly.muted ? '<path d="M13 7l5 6m0-6-5 6"/>' : '<path d="M13 7q3 3 0 6m3-9q5 6 0 12"/>') +
        '</svg>';
      tr.muteBtn.setAttribute('aria-label', `${ly.name} ${ly.muted ? 'sesini aç' : 'sesini kapat'}`);

      if (ly.kind === 'audio') {
        tr.cells = null;
        tr.lane.classList.remove('a-steps');
        const clipName = ly.audioClip?.name || 'Ses';
        tr.lane.textContent = ly.muted ? 'Sessiz' : `♪ ${clipName}`;
        tr.lane.setAttribute('role', 'img');
        tr.lane.setAttribute('aria-label', `${ly.name} ses katmanı ${ly.muted ? 'sessiz' : clipName}`);
        return;
      }

      tr.lane.classList.toggle('a-steps', grid);
      if (grid) {
        if (!tr.cells) {
          tr.lane.replaceChildren();
          tr.cells = Array.from({ length: 16 }, (_, j) => {
            if (j % 4 === 0) {
              const g = document.createElement('span');
              g.className = 'a-quarter';
              tr.lane.append(g);
            }
            const cell = document.createElement('span');
            cell.className = 'a-step';
            tr.lane.lastElementChild.append(cell);
            return cell;
          });
        }
        const bucketMasks = new Array(16).fill(0);
        list.forEach((ev) => {
          const placed = DATA.placedStep(ev, ly.snap || 0, layerSteps);
          const bucket = Math.floor((placed / layerSteps) * 16) % 16;
          bucketMasks[bucket] |= 1 << ev.k;
        });
        tr.cells.forEach((cell, j) => {
          const mask = bucketMasks[j];
          const hit = mask && d.active === i && (sel < 0 || !!(mask & (1 << sel)));
          cell.className =
            'a-step' +
            (hit ? ' hit' : mask ? ' other' : '') +
            (hit && (mask & (mask - 1)) ? ' multi' : '');
        });
        tr.lane.querySelectorAll('.a-pin').forEach((el) => el.remove());
        list.forEach((ev) => {
          const pin = document.createElement('span');
          pin.className = 'a-pin';
          const pct = (DATA.placedStep(ev, ly.snap || 0, layerSteps) / layerSteps) * 100;
          pin.style.left = `calc(4px + (100% - 8px) * ${pct / 100})`;
          tr.lane.append(pin);
        });
      } else {
        tr.cells = null;
        if (ly.muted) {
          tr.lane.textContent = 'Sessiz';
        } else if (!list.length) {
          tr.lane.textContent = 'Boş';
        } else {
          const buckets = new Array(32).fill(0);
          list.forEach((ev) => {
            const b = Math.floor((DATA.placedStep(ev, ly.snap || 0, layerSteps) / layerSteps) * 32) % 32;
            buckets[b] = Math.max(buckets[b], Math.round((ev.v ?? 1) * 24));
          });
          tr.lane.innerHTML = buckets
            .map((h) => `<i style="height:${Math.max(2, h)}px"></i>`)
            .join('');
        }
      }
      tr.lane.setAttribute('role', 'img');
      tr.lane.setAttribute(
        'aria-label',
        `${ly.name}${ly.muted ? ' sessiz.' : '.'} ${list.length ? list.length + ' vuruş kayıtlı' : 'Boş'}`
      );
    });

    updateCursor();
    undoBtn.disabled = !d.last;
  }

  function updateBankUI() {
    const d = doc();
    const sc = scene();
    const ly = sc.layers[d.active] || sc.layers[0];
    const sb = d.soundBank ?? 0;
    const effScale = ly?.scale !== null && ly?.scale !== undefined ? ly.scale : (d.scale || 0);
    const effOct = ly?.octave !== null && ly?.octave !== undefined ? ly.octave : (d.octave || 0);
    $$('.a-banks button').forEach((b, i) => mark(b, i === sb));
    const useScaleLabels = (sb === 1 || sb === 2 || sb === 4 || sb === 5 || sb === 6);
    const names = DATA.bankNames(sb);
    scaleSel.value = String(d.scale || 0);
    if (octOut) octOut.textContent = fmtOctave(d.octave || 0);
    mark(chordBtn, !!d.chordMode);
    const synthBar = $('#ave-synth-bar');
    if (synthBar) {
      synthBar.hidden = sb !== 6;
      const sySel = $('#ave-synth-select');
      if (sySel && Array.isArray(d.synthPatches)) {
        const curIds = [...sySel.options].map((o) => o.value + ':' + o.text).join('|');
        const nextIds = d.synthPatches.map((x) => x.id + ':' + x.name).join('|');
        if (curIds !== nextIds) {
          sySel.replaceChildren();
          d.synthPatches.forEach((x) => sySel.add(new Option(x.name, x.id)));
        }
        sySel.value = d.activeSynthId || d.synthPatches[0]?.id || '';
      }
    }
    pads.forEach((p, i) => {
      const label = useScaleLabels ? SCALES.getPadLabel(effScale, sb, i, effOct) : names[i];
      const path =
        sb === 0
          ? DATA.PICS[i]
          : sb === 3
            ? 'M6 13q2-9 14-9t14 10l-5-4m5 4 3-6M34 19q-2 9-14 9T6 18l-3 6m3-6 5 4'
            : sb === 4
              ? DATA.PICS[0]
              : sb === 5
                ? 'M5 20q4-10 9 0t9 0 9 0M10 10h20M13 6h14'
                : sb === 6
                  ? 'M4 23L11 9l7 14 7-14 7 14 4-8'
                  : 'M15 23V7l16-4v17M15 12l16-4M15 23a5 5 0 1 1-10 0a5 5 0 0 1 10 0m16-3a5 5 0 1 1-10 0a5 5 0 0 1 10 0';
      p.innerHTML = `<span class="a-key">${DATA.KEYS[i]}</span><svg class="a-art" viewBox="0 0 40 32" aria-hidden="true"><path d="${path}"/></svg><span>${label}</span>`;
      const clip = d.clips?.[DATA.slotKey(sb, i)];
      if (clip) {
        p.querySelector('path').setAttribute('d', 'M3 14v5m5-10v16m6-20v22m6-16v10m6-19v28m6-22v16m5-12v8');
        p.lastElementChild.textContent = clip.name.length > 10 ? `${clip.name.slice(0, 9)}…` : clip.name;
        p.lastElementChild.className = 'a-custom';
        p.setAttribute('aria-label', `${DATA.KEYS[i]} ${clip.name}`);
      } else {
        p.removeAttribute('aria-label');
      }
      mark(p, i === d.selected);
      p.classList.toggle('latched', latchedLoops.has(DATA.slotKey(sb, i)));
    });
    mark(sustainBtn, !!doc().sustainMode);
    mark(loopLatchBtn, loopLatchOn);
    drawRack();
    drawTracks();
  }

    function updateCursor() {
    const running = !!clock;
    const sc = scene();
    const sceneSteps = sc.beats * 4;
    const qEls = $$('#ave-quarters b');
    const qIdx = running ? Math.floor((curStep / sceneSteps) * qEls.length) : -1;
    qEls.forEach((b, i) => b.classList.toggle('now', i === qIdx));

    tracks.forEach((tr, j) => {
      if (tr.head) tr.head.classList.remove('playing');
      const ly = sc.layers[j];
      if (!ly) return;
      const layerSteps = (ly.beats || sc.beats) * 4;
      const cellIdx = Math.floor(((curStep % layerSteps) / layerSteps) * 16) % 16;
      tr.head = running && grid && ly.kind !== 'audio' ? tr.cells?.[cellIdx] : null;
      if (tr.head) tr.head.classList.add('playing');
    });

    if (running) {
      const beatNow = Math.floor(curStep / 4) + 1;
      phaseEl.textContent = `${beatNow} / ${sc.beats} vuruş`;
      progressBar.style.width = `${((curStep + 1) / sceneSteps) * 100}%`;
    } else {
      phaseEl.textContent = `${sc.beats} vuruş`;
    }
  }

  function updatePerfUI() {
    const take = doc().perfTake;
    const archCount = (doc().perfArchive || []).length;
    perfPlayBtn.disabled = !take || PERF.isRecording();
    const logBtn = $('#ave-perf-log-btn');
    if (logBtn) logBtn.disabled = (!take && !archCount) || PERF.isRecording();
    if (PERF.isRecording()) {
      perfInfoEl.textContent = 'Kayıt alınıyor…';
    } else if (PERF.isPlaying()) {
      perfInfoEl.textContent = 'Performans çalınıyor…';
    } else if (take) {
      perfInfoEl.textContent = `${take.durationSec.toFixed(1)} sn · ${take.events.length} olay`;
    } else {
      perfInfoEl.textContent = '';
    }
  }

    function renderAll() {
    const d = doc();
    bpmOut.textContent = `${d.bpm} BPM`;
    kitSel.value = String(d.kit);
    beatsSel.value = String(scene().beats);
    drawTabs();
    drawScenes();
    updateBankUI();
    updatePerfUI();
  }

  // Transport & lookahead scheduler
  function positionSteps(t = performance.now()) {
    return (t - originMs) / stepDurMs();
  }

  function disarm() {
    armed = false;
    recEndStep = 0;
    mark(recBtn, false);
    recBtn.lastElementChild.textContent = 'Kaydet';
  }

  function pulse() {
    const d = doc();
    const p = Math.max(0, positionSteps());
    let sc = scene();
    const sceneSteps = sc.beats * 4;
    const globalLoop = Math.floor(p / sceneSteps);

    // Seamless queued scene transition or arrangement playback at loop boundary
    if (globalLoop > lastGlobalLoop) {
      if (arrPlaying && d.arrangement?.length) {
        arrPos = (arrPos + 1) % d.arrangement.length;
        const nextIdx = Math.max(0, Math.min(d.scenes.length - 1, d.arrangement[arrPos]));
        d.currentScene = nextIdx;
        sc = scene();
        beatsSel.value = String(sc.beats);
        AUDIO.rebuildAll(d);
        drawScenes();
        updateBankUI();
      } else if (pendingScene !== null) {
        d.currentScene = pendingScene;
        pendingScene = null;
        sc = scene();
        beatsSel.value = String(sc.beats);
        AUDIO.rebuildAll(d);
        drawScenes();
        updateBankUI();
        say(`Bölüm ${sc.name}`, 'Tur sınırında yeni bölüme geçildi.');
        PERF.recordEvent({ type: 'scene', sceneIndex: d.currentScene });
        saveSoon();
      }
    }
    lastGlobalLoop = globalLoop;

    if (metronomeOn) {
      const beatNow = Math.floor(p / 4);
      if (beatNow !== lastMetronomeBeat) {
        lastMetronomeBeat = beatNow;
        const inBar = beatNow % sc.beats;
        AUDIO.playMetronomeClick(inBar === 0, 0);
      }
    }

    const nextStep = Math.floor(p) % (sc.beats * 4);
    if (curStep !== nextStep) {
      curStep = nextStep;
      updateCursor();
    }

    if (armed && recEndStep && p >= recEndStep) {
      disarm();
      say(sc.layers[d.active]?.name || 'Katman', 'Tur tamamlandı. Zamanlamayı değiştirip tekrar deneyebilirsin.');
    }

    const durMs = stepDurMs();
    const lookAheadSteps = 45 / durMs;
    const until = p + lookAheadSteps;
    const from = Math.max(queuedStep, p - 25 / durMs);

    sc.layers.forEach((ly, j) => {
      if (ly.muted) return;
      const layerSteps = (ly.beats || sc.beats) * 4;
      if (ly.kind === 'audio' && ly.audioClip?.blobId) {
        const occ = layerSteps * Math.ceil(from / layerSteps);
        if (occ < until && occ >= from - 0.001) {
          const delaySec = Math.max(0, ((occ - p) * durMs) / 1000);
          AUDIO.triggerAudioLayer({ doc: d, scene: sc, layerIndex: j, delaySec, maxDurSec: (layerSteps * durMs) / 1000 });
        }
        return;
      }
      const list = ly.events || [];
      if (!list.length) return;
      for (let n = 0; n < list.length; n++) {
        const ev = list[n];
        const at = DATA.placedStep(ev, ly.snap || 0, layerSteps);
        const occ = at + layerSteps * Math.ceil((from - at) / layerSteps);
        if (occ >= until) continue;
        if (armed && d.last?.layerIndex === j && d.last?.startCount != null && n >= d.last.startCount && occ < recEndStep - 0.001) {
          continue;
        }
        const delaySec = Math.max(0, ((occ - p) * durMs) / 1000);
        const holdSec = ev.d ? (ev.d * durMs) / 1000 : null;
        AUDIO.triggerPad({ doc: d, scene: sc, layerIndex: j, soundBank: ev.b ?? 0, pad: ev.k, delaySec, velocity: ev.v ?? 1, holdSec, synthId: ev.sy || null });
      }
    });
    queuedStep = until;
  }

    function startPlayback(startStep = 0, t = performance.now()) {
    AUDIO.ensureContext();
    AUDIO.rebuildAll(doc());
    originMs = t - startStep * stepDurMs();
    queuedStep = startStep;
    curStep = Math.floor(startStep) % (scene().beats * 4);
    lastGlobalLoop = Math.floor(startStep / (scene().beats * 4));
    clearInterval(clock);
    mark(playBtn, true);
    playBtn.innerHTML =
      '<svg class="a-symbol" viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="4" width="12" height="12" fill="currentColor"/></svg>Dur';
    cutBtn.hidden = true;
    clock = setInterval(pulse, 12);
    updateCursor();
    pulse();
  }

  function stopPlayback() {
    clearInterval(clock);
    clearInterval(countInTimer);
    countInTimer = 0;
    $('#ave-countin-msg').textContent = '';
    clock = null;
    pendingScene = null;
    arrPlaying = false;
    lastMetronomeBeat = -1;
    disarm();
    clearLatchedLoops();
    AUDIO.stopAllSounds();
    mark(playBtn, false);
    playBtn.innerHTML = idlePlayHtml;
    cutBtn.hidden = true;
    drawScenes();
    updateCursor();
  }

  // Pad interaction with real press/release sustain & Loop Tut latch
  function pressPad(padIdx, evTime, token) {
    if (activeHolds.has(token)) return;
    const d = doc();
    const sc = scene();
    const layerIndex = Math.max(0, Math.min(sc.layers.length - 1, d.active | 0));
    const ly = sc.layers[layerIndex];
    const soundBank = Math.max(0, Math.min(DATA.BANKS.length - 1, (d.soundBank ?? 0) | 0));
    const now = performance.now();
    const t = evTime > 0 && evTime <= now + 2 && evTime > now - 1000 ? evTime : now;
    if (!clipBox.hidden) closeClip();

    d.selected = padIdx;
    lastHitPad = padIdx;
    markGuide('pad');
    pads.forEach((p, j) => mark(p, j === padIdx));

    if (loopLatchOn && soundBank === 3) {
      const sk = DATA.slotKey(soundBank, padIdx);
      if (latchedLoops.has(sk)) {
        const old = latchedLoops.get(sk);
        try { old.handle?.release?.(0); } catch {}
        latchedLoops.delete(sk);
        pads[padIdx].classList.remove('latched');
        say(`${DATA.KEYS[padIdx]} · Loop`, 'Döngü durduruldu.');
        return;
      }
      const handle = AUDIO.startPadVoice({ doc: d, scene: sc, layerIndex, soundBank, pad: padIdx, velocity: 1, sustain: true });
      latchedLoops.set(sk, { layerIndex, soundBank, pad: padIdx, handle });
      pads[padIdx].classList.add('latched');
      if (!clock) cutBtn.hidden = false;
      say(`${DATA.KEYS[padIdx]} · ${DATA.bankNames(soundBank)[padIdx]}`, 'Loop kilitlendi. Durdurmak için tekrar bas.');
      return;
    }

    const recentEntry = LIVE_FX.pushHit(soundBank, padIdx, 1, t);
    recentEntry.layerIndex = layerIndex;
    pads[padIdx].classList.add('holding');
    pads[padIdx].classList.add('hit-flash');
    setTimeout(() => pads[padIdx].classList.remove('hit-flash'), 120);

    let evRef = null;
    const layerSteps = (ly.beats || sc.beats) * 4;
    if (armed && recEndStep && positionSteps(t) >= recEndStep) disarm();
    if (armed && ly.kind !== 'audio') {
      if (!recEndStep) {
        const startCount = ly.events.length;
        pushUndo(layerIndex);
        d.last.startCount = startCount;
        if (!clock) {
          curStep = 0;
          startPlayback(0, t);
        }
        recEndStep = positionSteps(t) + layerSteps;
      }
      const ph = ((positionSteps(t) % layerSteps) + layerSteps) % layerSteps;
      evRef = { t: DATA.quantizePhase(ph), k: padIdx, b: soundBank, v: 1 };
      if (soundBank === 6 && d.activeSynthId) evRef.sy = d.activeSynthId;
      ly.events.push(evRef);
      if (ly.muted) {
        ly.muted = false;
        AUDIO.updateLayerLevel(layerIndex, sc);
      }
      drawTracks();
      markGuide('rec');
      saveSoon();
    } else if (grid) {
      drawTracks();
    }

    const sustain = !!d.sustainMode;
    const handle = AUDIO.startPadVoice({
      doc: d,
      scene: sc,
      layerIndex,
      soundBank,
      pad: padIdx,
      velocity: 1,
      sustain,
      synthId: soundBank === 6 ? d.activeSynthId : null,
      onEnded: () => { if (!clock && !latchedLoops.size) cutBtn.hidden = true; }
    });
    activeHolds.set(token, { pad: padIdx, layerIndex, soundBank, startMs: now, handle, evRef, recentEntry, sustain });
    if (!clock) cutBtn.hidden = false;
    PERF.recordEvent({
      type: 'hit', layerIndex, soundBank, bank: layerIndex, pad: padIdx, velocity: 1,
      ...(soundBank === 6 && d.activeSynthId ? { sy: d.activeSynthId } : {})
    });

    const clip = d.clips?.[DATA.slotKey(soundBank, padIdx)];
    if (clip) {
      say(`${DATA.KEYS[padIdx]} · Özel ses`, ly.muted ? 'Katmanı açarak dinle.' : `${clip.name} · ${(clip.end - clip.start).toFixed(2)} sn`);
    } else {
      const name = DATA.bankNames(soundBank)[padIdx];
      say(
        `${DATA.KEYS[padIdx]} · ${name} → ${ly.name}`,
        [
          DATA.DRUM_DETAILS[padIdx],
          'Basılı tutarak uzatabilir, kısa vurarak kesik çalabilirsin.',
          'Basılı tutarak notayı uzatabilirsin; Akor kipi uyumlu 3 nota çalar.',
          'Basılı tuttuğun sürece döner; Loop Tut ile kilitleyebilirsin.',
          'Tam çan klavyesi — ses setini değiştirince Phonk cowbell, kilise, FM veya kalimba olur.',
          'Tam 808 sub klavyesi — oktav ve ses seti (Phonk, Trap, Acid…) karakteri değiştirir.',
          `Özel Synth: ${DATA.getSynthPatch(d, d.activeSynthId).name} · Synth Makinesi’nden düzenleyebilirsin.`
        ][soundBank]
      );
    }
  }

  function releasePad(token) {
    const hold = activeHolds.get(token);
    if (!hold) return;
    activeHolds.delete(token);
    const heldMs = Math.max(0, performance.now() - hold.startMs);
    pads[hold.pad]?.classList.remove('holding');
    if (hold.sustain) {
      try { hold.handle?.release?.(heldMs); } catch {}
      if (hold.recentEntry) hold.recentEntry.heldMs = heldMs;
      if (hold.evRef) {
        const ly = scene().layers[hold.layerIndex];
        const maxSteps = (ly?.beats || scene().beats) * 4;
        const dSteps = Math.max(0.25, Math.min(maxSteps, Math.round((heldMs / stepDurMs()) * 4) / 4));
        hold.evRef.d = dSteps;
        saveSoon();
      }
    }
  }

  function hitPad(padIdx, evTime) {
    const tok = `tap_${padIdx}_${Math.random()}`;
    pressPad(padIdx, evTime, tok);
    setTimeout(() => releasePad(tok), 95);
  }

  function chooseSoundBank(sb) {
    closeClip();
    const clamped = Math.max(0, Math.min(DATA.BANKS.length - 1, sb | 0));
    doc().soundBank = clamped;
    doc().selected = -1;
    updateBankUI();
    say(DATA.BANKS[clamped], 'Ses grubu seçildi — istediğin katmana kaydedebilirsin.');
    saveSoon();
  }

  function chooseLayer(i) {
    closeClip();
    if (armed) disarm();
    const sc = scene();
    doc().active = Math.max(0, Math.min(sc.layers.length - 1, i | 0));
    updateBankUI();
    say(sc.layers[doc().active].name, 'Katman seçildi; efektleri, sesi ve oktavı bu katmana özeldir.');
    saveSoon();
  }

  function toggleMute(i) {
    const sc = scene();
    const ly = sc.layers[i];
    if (!ly) return;
    ly.muted = !ly.muted;
    AUDIO.updateLayerLevel(i, sc);
    PERF.recordEvent({ type: 'mute', layerIndex: i, bank: i, muted: ly.muted });
    drawTracks();
    say(ly.name, ly.muted ? 'Katman susturuldu.' : 'Katman sesi açıldı.');
    saveNow();
  }

    function selectScene(idx) {
    const d = doc();
    if (idx === d.currentScene && pendingScene === null) return;
    if (clock) {
      pendingScene = idx;
      drawScenes();
      say(`Bölüm ${d.scenes[idx].name}`, 'Mevcut tur bitince kesintisiz geçilecek.');
      return;
    }
    d.currentScene = idx;
    pendingScene = null;
    AUDIO.rebuildAll(d);
    beatsSel.value = String(scene().beats);
    drawScenes();
    updateBankUI();
    say(`Bölüm ${scene().name}`, 'Bu bölümün katmanları ve efektleri yüklendi.');
    saveNow();
  }

  // Tabs / Workspace actions
  function switchDoc(idx, msg) {
    if (idx === current) return;
    stopPlayback();
    PERF.stopPlayback();
    if (PERF.isRecording()) {
      doc().perfTake = PERF.stopRecording();
      mark(perfRecBtn, false);
    }
    closeClip();
    editorEl.hidden = true;
    current = idx;
    doc().closed = false;
    hydrateDocClips(doc()).then(() => {
      if (AUDIO.isReady()) AUDIO.rebuildAll(doc());
    });
    renderAll();
    say(doc().name, msg || 'Bu çalışmanın katmanları ve ayarları açık.');
    saveNow();
    const activeTab = tabsEl.querySelector('[aria-pressed="true"]');
    if (activeTab) activeTab.focus({ preventScroll: true });
  }

  function createDocTab(copy) {
    if (docs.length >= DEMO_LIMIT) {
      say('Çalışma sınırı', `Kapalılarla birlikte en fazla ${DEMO_LIMIT} çalışma tutulabilir. Mevcut çalışmaların korundu.`);
      return;
    }
    const src = doc();
    let next;
    if (copy) {
      next = DATA.clone(src);
      next.id = DATA.uid('doc');
      next.closed = false;
      next.last = null;
      const base = src.name.replace(/ · Kopya( \d+)?$/, '').slice(0, 16).trim();
      next.name = uniqueName(`${base} · Kopya`);
      next.updatedAt = Date.now();
    } else {
      next = DATA.createDoc(uniqueName('Yeni çalışma'), false);
    }
    docs.push(next);
    switchDoc(docs.length - 1, copy ? 'Bağımsız kopya açıldı. Değişikliklerin ilk çalışmayı etkilemez.' : 'Boş çalışma açıldı. Önceki çalışman sekmesinde duruyor.');
  }

  function closeCurrentDoc() {
    const openIdxs = docs.map((d, i) => (d.closed ? -1 : i)).filter((i) => i >= 0 && i !== current);
    if (!openIdxs.length) return;
    const closedName = doc().name;
    doc().closed = true;
    const target = openIdxs.filter((i) => i < current).pop() ?? openIdxs[0];
    switchDoc(target, `${closedName} kapandı. Kapalılar listesinden geri açabilirsin.`);
  }

  function renameDoc() {
    const val = titleInput.value.trim();
    if (!val) {
      titleInput.focus();
      say('Ad gerekli', 'Çalışma için bir ad yaz.');
      return;
    }
    doc().name = uniqueName(val, current);
    editorEl.hidden = true;
    drawTabs();
    say(doc().name, 'Çalışmanın adı değişti.');
    saveNow();
    tabsEl.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }

  // Clip importer
  function closeClip() {
    clipBox.hidden = true;
    importBtn.setAttribute('aria-expanded', 'false');
    clipReqId++;
    fileInput.value = '';
    clipDraft = null;
  }

  function fillClipForm(draft) {
    clipDraft = draft;
    beginInput.value = draft ? String(draft.start) : '0';
    finishInput.value = draft ? String(Number(draft.end.toFixed(3))) : '0';
    for (const el of [beginInput, finishInput, listenBtn, takeBtn, ...sliceBtns]) el.disabled = !draft;
    MIC_SLICE.setBuffer(draft?.buffer || null, draft?.start || 0, draft?.end || null);
    fileMsg.textContent = draft ? `${draft.name} · ${draft.duration.toFixed(2)} sn` : '';
  }

  importBtn.onclick = async () => {
    if (!clipBox.hidden) { closeClip(); return; }
    const d = doc();
    clipBank = d.soundBank ?? 0;
    clipPad = d.selected < 0 ? 12 : d.selected;
    clipTitle.textContent = `${DATA.BANKS[clipBank]} · ${DATA.KEYS[clipPad]} tuşuna ses ata`;
    const existing = d.clips?.[DATA.slotKey(clipBank, clipPad)];
    unlinkBtn.hidden = !existing;
    clipBox.hidden = false;
    importBtn.setAttribute('aria-expanded', 'true');
    if (existing) {
      fileMsg.textContent = 'Kayıtlı ses yükleniyor…';
      let buf = AUDIO.getDecoded(existing.blobId);
      if (!buf) {
        const rec = await STORAGE.getBlob(existing.blobId);
        if (rec) buf = await AUDIO.decodeBlob(existing.blobId, rec.bytes);
      }
      if (buf) {
        fillClipForm({
          blobId: existing.blobId,
          name: existing.name,
          mime: existing.mime,
          buffer: buf,
          start: existing.start,
          end: existing.end,
          duration: buf.duration
        });
      } else {
        fillClipForm(null);
        fileMsg.textContent = 'Kayıtlı ses bulunamadı. Dosyayı tekrar seç.';
      }
    } else {
      fillClipForm(null);
    }
  };
  $('#ave-clipclose').onclick = closeClip;

  fileInput.onchange = async () => {
    const f = fileInput.files?.[0];
    if (!f) return;
    const reqId = ++clipReqId;
    fillClipForm(null);
    if (f.size > STORAGE.MAX_FILE_BYTES) {
      fileMsg.textContent = 'Bu sürümde en fazla 40 MB büyüklüğünde ses dosyası seçilebilir.';
      return;
    }
    fileMsg.textContent = 'Ses okunuyor ve yerel depoya kaydediliyor…';
    try {
      const ab = await f.arrayBuffer();
      const bytes = new Uint8Array(ab);
      const saved = await STORAGE.putBlob(bytes, f.name, f.type || 'audio/wav');
      const buf = await AUDIO.decodeBlob(saved.blobId, bytes);
      if (reqId !== clipReqId) return;
      fillClipForm({
        blobId: saved.blobId,
        name: f.name.replace(/\.[^.]+$/, ''),
        mime: f.type || 'audio/wav',
        buffer: buf,
        start: 0,
        end: buf.duration,
        duration: buf.duration
      });
    } catch (e) {
      if (reqId === clipReqId) fileMsg.textContent = e?.message || 'Ses dosyası açılamadı. WAV veya MP3 dene.';
    }
  };

  function validateClipRange() {
    const s = beginInput.valueAsNumber;
    const e = finishInput.valueAsNumber;
    if (!clipDraft || !(0 <= s && s < clipDraft.duration && s < e && e <= clipDraft.duration + 0.002)) {
      fileMsg.textContent = 'Başlangıç, bitişten önce olmalı ve dosyanın süresini geçemez.';
      return null;
    }
    return { ...clipDraft, start: s, end: Math.min(e, clipDraft.duration) };
  }

  listenBtn.onclick = () => {
    const c = validateClipRange();
    if (!c) return;
    if (scene().muted[clipBank]) {
      fileMsg.textContent = 'Bu katman sessiz. Önce sağdaki hoparlörden aç.';
      return;
    }
    AUDIO.stopAllSounds();
    AUDIO.auditionRawBuffer(c.buffer, c.start, c.end, clipBank, doc(), scene());
    fileMsg.textContent = `${c.name} · Seçilen bölüm ${(c.end - c.start).toFixed(2)} sn`;
  };

  takeBtn.onclick = async () => {
    const c = validateClipRange();
    if (!c) return;
    const d = doc();
    d.clips[DATA.slotKey(clipBank, clipPad)] = {
      blobId: c.blobId,
      name: c.name,
      mime: c.mime,
      start: c.start,
      end: c.end,
      duration: c.duration
    };
    d.selected = clipPad;
    closeClip();
    updateBankUI();
    say(DATA.KEYS[clipPad], `${c.name} kalıcı olarak tuşa atandı. Sayfa yenilense de korunur.`);
    await saveNow();
  };

  unlinkBtn.onclick = async () => {
    delete doc().clips[DATA.slotKey(clipBank, clipPad)];
    closeClip();
    updateBankUI();
    say(DATA.KEYS[clipPad], 'Özel ses ataması kaldırıldı; hazır set sesi geri döndü.');
    await saveNow();
  };

  // Effect Studio Modal
  function clearFxPreview() {
    fxPreview = null;
    AUDIO.setPreviewFX(null, doc());
    $('#fx-preview-bar').hidden = true;
  }

  function renderFxMasterChain() {
    const d = doc();
    mark($('#fx-master-bypass'), !!d.masterBypass);
    $('#fx-master-bypass').textContent = d.masterBypass ? 'Efektleri aç' : 'Efektsiz';
    const box = $('#fx-master-chain');
    box.replaceChildren();
    if (!d.masterRack.length) {
      const p = document.createElement('div');
      p.className = 'a-micro';
      p.textContent = 'Ana çıkışta henüz efekt yok. Hedef olarak “Ana çıkış” seçip yukarıdan efekt ekleyebilirsin.';
      box.append(p);
      return;
    }
    d.masterRack.forEach((item, idx) => {
      const fx = DATA.BUILTIN_FX[item[0]];
      if (!fx) return;
      const row = document.createElement('div');
      row.className = 'a-effect';
      row.dataset.off = String(!item[2]);
      const pwr = mk('', item[2] ? 'Açık' : 'Kapalı', () => {
        item[2] = item[2] ? 0 : 1;
        AUDIO.rebuildMasterChain(d.masterRack, d.masterBypass, d.bpm);
        renderFxMasterChain();
        saveNow();
      });
      pwr.style.minWidth = '48px';
      pwr.style.fontSize = '11px';
      const lbl = document.createElement('label');
      lbl.innerHTML = `${fx.name}<input type="range" min="0" max="100"><output></output>`;
      const r = lbl.querySelector('input');
      setSlider(r, item[1]);
      r.oninput = () => {
        item[1] = Number(r.value) | 0;
        setSlider(r, item[1]);
        AUDIO.updateMasterLevel();
        saveSoon();
      };
      r.onchange = saveNow;
      const move = mk('', idx ? '↑' : '↓', () => {
        const pos = idx === 0 ? 1 : idx - 1;
        d.masterRack.splice(idx, 1);
        d.masterRack.splice(pos, 0, item);
        AUDIO.rebuildMasterChain(d.masterRack, d.masterBypass, d.bpm);
        renderFxMasterChain();
        saveNow();
      });
      move.disabled = d.masterRack.length < 2;
      const rem = mk('', '×', () => {
        d.masterRack.splice(idx, 1);
        AUDIO.rebuildMasterChain(d.masterRack, d.masterBypass, d.bpm);
        renderFxMasterChain();
        saveNow();
      });
      row.append(pwr, lbl, move, rem);
      box.append(row);
    });
  }

  function addFxToTarget(target, fxId, amount) {
    const d = doc();
    const sc = scene();
    const fx = DATA.BUILTIN_FX[fxId];
    if (!fx) return;
    const amt = amount != null ? amount : fx.defaultAmount;
    if (target === 'master') {
      const existing = d.masterRack.find((e) => e[0] === fxId);
      if (!existing) d.masterRack.push([fxId, amt, 1]);
      else { existing[1] = amt; existing[2] = 1; }
      d.masterBypass = 0;
      AUDIO.rebuildMasterChain(d.masterRack, d.masterBypass, d.bpm);
    } else {
      const li = Number(target) | 0;
      const ly = sc.layers[li];
      if (!ly) return;
      const existing = ly.rack.find((e) => e[0] === fxId);
      if (!existing) ly.rack.push([fxId, amt, 1]);
      else { existing[1] = amt; existing[2] = 1; }
      ly.bypass = 0;
      AUDIO.rebuildLayerBus(li, sc, d.bpm);
    }
    fxRecents = [fxId, ...fxRecents.filter((x) => x !== fxId)].slice(0, 12);
    drawRack();
    renderFxMasterChain();
    say(fx.name, `${target === 'master' ? 'Ana çıkış' : (sc.layers[Number(target)]?.name || 'Katman')} zincirine eklendi.`);
    saveNow();
  }

  function renderFxStudio() {
    const q = DATA.normTr($('#fx-search').value.trim());
    $$('[data-fxtab]').forEach((b) => mark(b, b.dataset.fxtab === fxTab));
    const listEl = $('#fx-list');
    const presetsEl = $('#fx-presets-panel');
    presetsEl.hidden = fxTab !== 'presets';
    listEl.hidden = fxTab === 'presets';

    if (fxTab === 'presets') {
      const pl = $('#fx-preset-list');
      pl.replaceChildren();
      if (!fxPresets.length) {
        pl.innerHTML = '<div class="a-micro">Henüz kayıtlı zincir önayarı yok.</div>';
      } else {
        fxPresets.forEach((p, idx) => {
          const card = document.createElement('div');
          card.className = 'fx-card';
          const info = document.createElement('div');
          info.innerHTML = `<b>${p.name}</b><div class="fx-meta">${p.chain.map((c) => DATA.BUILTIN_FX[c[0]]?.name).filter(Boolean).join(' → ')}</div>`;
          const btns = document.createElement('div');
          btns.className = 'fx-btns';
          btns.append(mk('', 'Uygula', () => {
            const d = doc();
            const sc = scene();
            if (fxTarget === 'master') {
              d.masterRack = DATA.clone(p.chain);
              d.masterBypass = 0;
              AUDIO.rebuildMasterChain(d.masterRack, d.masterBypass, d.bpm);
            } else {
              const ly = sc.layers[fxTarget];
              if (!ly) return;
              ly.rack = DATA.clone(p.chain);
              ly.bypass = 0;
              AUDIO.rebuildLayerBus(fxTarget, sc, d.bpm);
            }
            drawRack();
            renderFxMasterChain();
            saveNow();
            say(p.name, 'Önayar uygulandı.');
          }));
          btns.append(mk('', 'Sil', () => {
            fxPresets.splice(idx, 1);
            renderFxStudio();
            saveNow();
          }));
          card.append(document.createElement('span'), info, btns);
          pl.append(card);
        });
      }
      renderFxMasterChain();
      return;
    }

    listEl.replaceChildren();
    if (fxTab === 'wam') {
      const filtered = DATA.WAM_CANDIDATES.filter((w) => {
        if (!q) return true;
        return DATA.normTr(`${w.name} ${w.group} ${w.tr} ${(w.category || []).join(' ')} ${w.vendor}`).includes(q);
      });
      if (!filtered.length) {
        listEl.innerHTML = '<div class="a-micro">Aramaya uyan WAM adayı bulunamadı.</div>';
      } else {
        filtered.forEach((w) => {
          const isFav = wamFavorites.has(w.identifier);
          const card = document.createElement('div');
          card.className = 'fx-card';
          const star = mk('fx-fav', isFav ? '★' : '☆', () => {
            if (wamFavorites.has(w.identifier)) wamFavorites.delete(w.identifier);
            else wamFavorites.add(w.identifier);
            renderFxStudio();
            saveSoon();
          });
          star.setAttribute('aria-label', `${w.name} favori`);
          mark(star, isFav);
          const info = document.createElement('div');
          info.innerHTML = `<b>${w.name}</b> <span class="fx-meta">· ${w.group} · ${w.vendor} (aday, harici indirilmez)</span><div class="fx-meta">${w.tr}</div>`;
          const note = document.createElement('span');
          note.className = 'fx-meta';
          note.textContent = (w.category && w.category[0]) || 'WAM2';
          card.append(star, info, note);
          listEl.append(card);
        });
      }
      renderFxMasterChain();
      return;
    }

    let items = DATA.BUILTIN_FX.slice();
    if (fxTab === 'favorites') items = items.filter((f) => fxFavorites.has(f.id));
    if (fxTab === 'recents') items = fxRecents.map((id) => DATA.BUILTIN_FX[id]).filter(Boolean);
    if (q) {
      items = items.filter((f) => DATA.normTr(`${f.name} ${f.group} ${f.tags} ${f.tip}`).includes(q));
    }

    if (!items.length) {
      listEl.innerHTML = '<div class="a-micro">Bu görünümde eşleşen efekt yok.</div>';
    } else {
      items.forEach((fx) => {
        const isFav = fxFavorites.has(fx.id);
        const card = document.createElement('div');
        card.className = 'fx-card';
        const star = mk('fx-fav', isFav ? '★' : '☆', () => {
          if (fxFavorites.has(fx.id)) fxFavorites.delete(fx.id);
          else fxFavorites.add(fx.id);
          renderFxStudio();
          saveSoon();
        });
        star.setAttribute('aria-label', `${fx.name} favori`);
        mark(star, isFav);

        const info = document.createElement('div');
        info.innerHTML = `<b>${fx.name}</b> <span class="fx-meta">· ${fx.group} · v${fx.version}</span><div class="fx-meta">${fx.tip}</div>`;

        const btns = document.createElement('div');
        btns.className = 'fx-btns';
        btns.append(mk('', 'Geçici dene', () => {
          fxPreview = { target: fxTarget, fxId: fx.id, item: [fx.id, fx.defaultAmount, 1], enabled: true };
          AUDIO.setPreviewFX(fxPreview, doc());
          $('#fx-preview-bar').hidden = false;
          $('#fx-preview-label').textContent = `Geçici deneme: ${fx.name} (Açık)`;
          mark($('#fx-ab-toggle'), true);
        }));
        btns.append(mk('', 'Zincire ekle', () => {
          clearFxPreview();
          addFxToTarget(fxTarget, fx.id, fx.defaultAmount);
        }));

        card.append(star, info, btns);
        listEl.append(card);
      });
    }
    renderFxMasterChain();
  }

  function openFxStudio(target) {
    fxTarget = target === 'master' ? 'master' : (Number(target) | 0);
    const sel = $('#fx-target-select');
    sel.replaceChildren();
    (scene().layers || []).forEach((ly, i) => sel.add(new Option(ly.name, String(i))));
    sel.add(new Option('Ana çıkış', 'master'));
    sel.value = String(fxTarget);
    $('#fx-search').value = '';
    fxTab = 'builtin';
    clearFxPreview();
    renderFxStudio();
    fxDlg.showModal();
  }

  // Export / Backup / Recovery modal
  async function renderExportDialog() {
    const d = doc();
    const wavMode = $('#wav-mode');
    wavMode.querySelector('option[value="perf"]').disabled = !d.perfTake;
    if (!d.perfTake && wavMode.value === 'perf') wavMode.value = 'loop';

    const recList = $('#recovery-list');
    recList.replaceChildren();
    try {
      const items = await STORAGE.listRecovery();
      if (!items.length) {
        recList.innerHTML = '<div class="a-micro">Henüz otomatik kurtarma noktası oluşmadı.</div>';
      } else {
        items.forEach((it) => {
          const row = document.createElement('div');
          row.className = 'recovery-item';
          const dt = new Date(it.savedAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          row.innerHTML = `<span><b>${it.activeName}</b> · ${it.docCount} çalışma · ${dt}</span>`;
          row.append(mk('', 'Ayrı sekmede aç', () => {
            if (docs.length >= DEMO_LIMIT) {
              say('Çalışma sınırı', 'Yeni sekme açmak için yer yok.');
              return;
            }
            const pick = DATA.normalizeDoc(it.docs?.[0]);
            pick.id = DATA.uid('doc');
            pick.name = uniqueName(`${pick.name} · Kurtarma`);
            pick.closed = false;
            docs.push(pick);
            exportDlg.close();
            switchDoc(docs.length - 1, 'Kurtarma noktası ayrı bir sekmede açıldı.');
          }));
          recList.append(row);
        });
      }
      const stats = await STORAGE.getStorageStats();
      $('#storage-info').textContent =
        `Tekilleştirilmiş özel ses dosyası: ${stats.blobCount} · Toplam boyut: ${(stats.totalBytes / 1024).toFixed(1)} KB · Kurtarma noktası: ${stats.recoveryCount}`;
    } catch {
      $('#storage-info').textContent = 'Yerel depo bilgisi okunamadı.';
    }
  }

  function cleanupWavPreview() {
    if (wavAudioEl) {
      wavAudioEl.pause();
      wavAudioEl = null;
    }
    if (wavBlobUrl) {
      URL.revokeObjectURL(wavBlobUrl);
      wavBlobUrl = null;
    }
    lastWavBlob = null;
    $('#wav-preview').disabled = true;
    $('#wav-save-as').disabled = true;
    $('#wav-download').hidden = true;
  }

  async function saveBlobWithPicker(blob, suggestedName, acceptDesc, acceptMime, ext) {
    if (typeof window.showSaveFilePicker === 'function') {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName,
          types: [{ description: acceptDesc, accept: { [acceptMime]: [ext] } }]
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        return 'picker';
      } catch (e) {
        if (e && e.name === 'AbortError') return 'cancelled';
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = suggestedName;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return 'download';
  }

  // Fallback for closedby="any" where unsupported
  function installClosedByFallback() {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    const outside = (e, dlg) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    $$('dialog[closedby="any"]').forEach((dlg) => {
      let pressedOutside = false;
      dlg.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dlg); });
      dlg.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dlg)) dlg.close();
      });
    });
  }

  // Bind UI events
  function bindEvents() {
    themeSel.onchange = () => {
      root.dataset.look = themeSel.value;
      saveNow();
    };
    toneInput.oninput = paintTone;
    toneInput.onchange = () => { paintTone(); saveNow(); };
    $('#ave-default-tone').onclick = () => { toneInput.value = defaultTone; paintTone(); saveNow(); };

    $('#ave-new').onclick = () => createDocTab(false);
    $('#ave-copy').onclick = () => createDocTab(true);
    closedSel.onchange = () => {
      if (closedSel.value !== '') switchDoc(Number(closedSel.value), 'Kapalı çalışma geri açıldı.');
    };
    $('#ave-rename').onclick = renameDoc;
    $('#ave-cancel').onclick = () => {
      editorEl.hidden = true;
      tabsEl.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    };
    titleInput.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) renameDoc();
      if (e.key === 'Escape') $('#ave-cancel').click();
    };

    playBtn.onclick = () => {
      if (clock) {
        stopPlayback();
        say('Durdu', 'Tuşları denemeye devam edebilirsin.');
      } else {
        lastMetronomeBeat = -1;
        markGuide('play');
        startPlayback(0);
        say('Döngü çalıyor', `${DATA.KITS[doc().kit].name} seti ve özel seslerinle çalıyor.`);
      }
    };
    recBtn.onclick = () => {
      if (armed) {
        clearInterval(countInTimer);
        countInTimer = 0;
        $('#ave-countin-msg').textContent = '';
        disarm();
        say('Kayıt kapalı', 'Tuşları serbestçe dene.');
      } else if (countInOn && !clock) {
        let left = 4;
        $('#ave-countin-msg').textContent = `Geri sayım: ${left}`;
        AUDIO.playMetronomeClick(true, 0);
        const beatMs = Math.max(250, Math.round(60000 / doc().bpm));
        countInTimer = setInterval(() => {
          left--;
          if (left > 0) {
            $('#ave-countin-msg').textContent = `Geri sayım: ${left}`;
            AUDIO.playMetronomeClick(false, 0);
          } else {
            clearInterval(countInTimer);
            countInTimer = 0;
            $('#ave-countin-msg').textContent = '';
            armed = true;
            mark(recBtn, true);
            recBtn.lastElementChild.textContent = 'Bitir';
            startPlayback(0);
            say('Kayıt başladı', 'Tuşlara vurarak ilk turu kaydedebilirsin.');
          }
        }, beatMs);
      } else {
        armed = true;
        mark(recBtn, true);
        recBtn.lastElementChild.textContent = 'Bitir';
        say('Kayıt hazır', clock ? 'İlk vuruştan itibaren bir tur kaydedilir.' : 'İlk tuş turun başlangıcı olur.');
      }
    };
    undoBtn.onclick = () => {
      const d = doc();
      if (!d.last) return;
      disarm();
      const sc = d.scenes[d.last.sceneIndex] || scene();
      const li = d.last.layerIndex ?? d.last.bank ?? 0;
      const ly = sc.layers[li];
      if (ly) {
        ly.events = d.last.events;
        ly.muted = !!d.last.muted;
        AUDIO.updateLayerLevel(li, sc);
        say(ly.name, 'Son değişiklik geri alındı.');
      }
      d.last = null;
      drawTracks();
      saveNow();
    };
        cutBtn.onclick = () => {
      if (clock) stopPlayback();
      else { clearLatchedLoops(); AUDIO.stopAllSounds(); cutBtn.hidden = true; }
    };

    kitSel.onchange = () => {
      const d = doc();
      d.kit = Number(kitSel.value) | 0;
      say(DATA.KITS[d.kit].name, DATA.KITS[d.kit].desc);
      saveNow();
    };
    beatsSel.onchange = () => {
      const b = Number(beatsSel.value) | 0;
      const sc = scene();
      sc.beats = b;
      sc.layers.forEach((ly) => { ly.beats = b; });
      drawScenes();
      drawTracks();
      if (clock) startPlayback(0);
      say('Tur uzunluğu', `Bölüm ${b} vuruşa (${b * 4} adım) ayarlandı.`);
      saveNow();
    };
    layerBeatsSel.onchange = () => {
      const b = Number(layerBeatsSel.value) | 0;
      const ly = scene().layers[doc().active];
      if (!ly) return;
      ly.beats = b;
      drawTracks();
      say(`${ly.name} turu`, `Bu katman ${b} vuruşta (${b * 4} adım) döner.`);
      saveNow();
    };

        function changeBpm(delta) {
      const d = doc();
      const curPh = clock ? positionSteps() : 0;
      d.bpm = Math.max(50, Math.min(200, d.bpm + delta));
      bpmOut.textContent = `${d.bpm} BPM`;
      if (clock) startPlayback(curPh);
      AUDIO.rebuildAll(d);
      drawTiming();
      saveNow();
    }
    $('#ave-dec').onclick = () => changeBpm(-1);
    $('#ave-inc').onclick = () => changeBpm(1);

    $('#ave-scene-copy').onclick = () => {
      const d = doc();
      if (d.scenes.length >= 6) return;
      const nextLetter = DATA.SCENE_LETTERS[d.scenes.length] || String(d.scenes.length + 1);
      const copied = DATA.clone(scene());
      copied.id = nextLetter;
      copied.name = nextLetter;
      d.scenes.push(copied);
      d.currentScene = d.scenes.length - 1;
      pendingScene = null;
      markGuide('scene');
      AUDIO.rebuildAll(d);
      renderAll();
      say(`Bölüm ${nextLetter}`, 'Aktif bölüm kopyalanarak oluşturuldu.');
      saveNow();
    };

    // V2: Guide, XY Live, Helper bar, Arrangement, Scale/Chord, Waveform Slice & Mic
    $('#ave-toggle-guide').onclick = (e) => {
      const g = $('#ave-guide');
      const show = g.hidden;
      g.hidden = !show;
      mark(e.currentTarget, show);
      doc().guideDismissed = !show;
      saveSoon();
    };
    $('#ave-guide-close').onclick = () => {
      $('#ave-guide').hidden = true;
      mark($('#ave-toggle-guide'), false);
      doc().guideDismissed = true;
      saveSoon();
    };

    $('#ave-toggle-xy').onclick = (e) => {
      const panel = $('#ave-xy-panel');
      const show = panel.hidden;
      panel.hidden = !show;
      mark(e.currentTarget, show);
      if (show) LIVE_FX.drawXY();
    };

    LIVE_FX.bindXYCanvas($('#ave-xy-canvas'), (x, y, active) => {
      AUDIO.setLiveXY(x, y, active);
    });
    $('#ave-xy-lock').onclick = (e) => {
      const next = !LIVE_FX.isXYLocked();
      LIVE_FX.setXYLocked(next);
      mark(e.currentTarget, next);
    };
    $('#ave-xy-reset').onclick = () => {
      LIVE_FX.resetXY();
      mark($('#ave-xy-lock'), false);
      AUDIO.setLiveXY(1, 0, false);
    };

    const bindHoldBtn = (id, fn) => {
      const el = $(id);
      const on = (e) => { e.preventDefault(); mark(el, true); fn(true); };
      const off = () => { if (el.getAttribute('aria-pressed') === 'true') { mark(el, false); fn(false); } };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointerleave', off);
      el.addEventListener('pointercancel', off);
      el.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) on(e); });
      el.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') off(); });
    };
    bindHoldBtn('#ave-fx-muffle', (on) => AUDIO.setMomentaryMuffle(on));
    bindHoldBtn('#ave-fx-stutter', (on) => LIVE_FX.setStutter(on, doc().bpm, (g) => AUDIO.setStutterGain(g)));
    bindHoldBtn('#ave-fx-brake', (on) => LIVE_FX.setBrake(on, (g, f) => AUDIO.setStutterGain(g, f)));
    bindHoldBtn('#ave-fx-roll', (on) => LIVE_FX.setRoll(on, doc().bpm, () => {
      AUDIO.triggerPad({ doc: doc(), scene: scene(), bank: doc().active, pad: lastHitPad, velocity: 0.9 });
    }));

    $('#ave-metronome').onclick = (e) => {
      metronomeOn = !metronomeOn;
      mark(e.currentTarget, metronomeOn);
      say('Metronom', metronomeOn ? 'Çalarken tempo tıklaması açık (WAV çıktısına girmez).' : 'Metronom kapalı.');
    };
    $('#ave-countin').onclick = (e) => {
      countInOn = !countInOn;
      mark(e.currentTarget, countInOn);
      say('Geri sayım', countInOn ? 'Kayda başlamadan 4 vuruş geri sayılacak.' : 'Geri sayım kapalı.');
    };
    $('#ave-tap').onclick = () => {
      const next = LIVE_FX.tapTempo();
      if (next !== null) {
        doc().bpm = next;
        bpmOut.textContent = `${next} BPM`;
        if (clock) startPlayback(positionSteps());
        AUDIO.rebuildAll(doc());
        say('Ritim vur', `Tempo ${next} BPM olarak ayarlandı.`);
        saveSoon();
      } else {
        say('Ritim vur', 'Aynı hızda birkaç kez daha tıkla.');
      }
    };
    $('#ave-capture-recent').onclick = () => {
      const d = doc();
      const sc = scene();
      const li = d.active;
      pushUndo(li);
      const { count } = LIVE_FX.captureRecentToLayer(d, sc, li);
      if (!count) {
        d.last = null;
        say('Son çaldığımı al', 'Önce birkaç tuşa bas; son 60 saniye boş.');
        return;
      }
      markGuide('rec');
      drawTracks();
      saveNow();
      say('Son çaldığımı al', `${count} vuruş ${sc.layers[li]?.name || 'katmana'} aktarıldı. Geri al ile iptal edebilirsin.`);
    };

        $('#ave-arr-add').onclick = () => {
      const d = doc();
      if (!Array.isArray(d.arrangement)) d.arrangement = [d.currentScene];
      if (d.arrangement.length >= 16) return;
      d.arrangement.push(d.currentScene);
      drawArrangement();
      saveSoon();
    };
    $('#ave-arr-play').onclick = () => {
      if (arrPlaying) {
        arrPlaying = false;
        stopPlayback();
        drawArrangement();
        return;
      }
      const d = doc();
      if (!d.arrangement?.length) d.arrangement = [d.currentScene];
      arrPlaying = true;
      arrPos = 0;
      d.currentScene = Math.max(0, Math.min(d.scenes.length - 1, d.arrangement[0]));
      AUDIO.rebuildAll(d);
      renderAll();
      startPlayback(0);
      say('Parça çalınıyor', `Sıra: ${d.arrangement.map((i) => d.scenes[i]?.name).filter(Boolean).join(' → ')}`);
    };
    $('#ave-arr-clear').onclick = () => {
      arrPlaying = false;
      doc().arrangement = [doc().currentScene];
      drawArrangement();
      saveSoon();
    };

    scaleSel.onchange = () => {
      const d = doc();
      d.scale = Number(scaleSel.value) | 0;
      const scInfo = SCALES.LIST[d.scale];
      updateBankUI();
      say(scInfo.name, scInfo.desc);
      saveNow();
    };
    chordBtn.onclick = () => {
      const d = doc();
      d.chordMode = !d.chordMode;
      mark(chordBtn, d.chordMode);
      if (d.chordMode) markGuide('chord');
      say('Akor kipi', d.chordMode ? 'Tek tuşla uyumlu 3 sesli akor çalınır.' : 'Tek nota çalmaya döndün.');
      saveNow();
    };

    MIC_SLICE.bindCanvas($('#ave-wave-canvas'), (s, en) => {
      beginInput.value = String(s);
      finishInput.value = String(en);
    });
    beginInput.oninput = () => MIC_SLICE.setRange(beginInput.valueAsNumber || 0, finishInput.valueAsNumber || 0);
    finishInput.oninput = () => MIC_SLICE.setRange(beginInput.valueAsNumber || 0, finishInput.valueAsNumber || 0);

    micBtn.onclick = () => {
      MIC_SLICE.toggleMicRecording({
        onStarted: () => {
          mark(micBtn, true);
          micBtn.textContent = 'Kaydı bitir';
          fileMsg.textContent = 'Mikrofon kaydediliyor… Bitirmek için tekrar tıkla.';
        },
        onFinished: async (bytes, mime) => {
          mark(micBtn, false);
          micBtn.textContent = 'Mikrofonla kaydet';
          try {
            const saved = await STORAGE.putBlob(bytes, 'mikrofon-kayit', mime);
            const buf = await AUDIO.decodeBlob(saved.blobId, bytes);
            fillClipForm({
              blobId: saved.blobId,
              name: 'Mikrofon',
              mime,
              buffer: buf,
              start: 0,
              end: buf.duration,
              duration: buf.duration
            });
          } catch {
            fileMsg.textContent = 'Mikrofon kaydı çözülemedi.';
          }
        },
        onError: (msg) => {
          mark(micBtn, false);
          micBtn.textContent = 'Mikrofonla kaydet';
          fileMsg.textContent = msg;
        }
      });
    };

    [4, 8, 16].forEach((count) => {
      $(`#ave-slice-${count}`).onclick = async () => {
        const c = validateClipRange();
        if (!c) return;
        const slices = MIC_SLICE.buildSlices(c, count);
        const d = doc();
        slices.forEach(({ pad, clip }) => {
          d.clips[DATA.slotKey(clipBank, pad)] = clip;
        });
        closeClip();
        updateBankUI();
        say(`${count} tuşa dilimlendi`, `Seçili ses tek dosya olarak ${count} parçaya bölündü.`);
        await saveNow();
      };
    });

    perfRecBtn.onclick = () => {
      if (PERF.isRecording()) {
        const finished = PERF.stopRecording();
        doc().perfTake = finished;
        if (finished && finished.durationSec > 0.05) {
          doc().perfArchive = Array.isArray(doc().perfArchive) ? doc().perfArchive : [];
          doc().perfArchive.unshift({
            ...DATA.clone(finished),
            name: `Performans #${doc().perfArchive.length + 1} (${finished.durationSec.toFixed(1)} sn)`
          });
          doc().perfArchive = doc().perfArchive.slice(0, 20);
        }
        mark(perfRecBtn, false);
        perfRecBtn.lastElementChild.textContent = 'Perf. Kaydet';
        updatePerfUI();
        say('Performans kaydı', `${doc().perfTake.durationSec.toFixed(1)} sn kaydedildi. Perf. Log ile parça seçebilir veya WAV yapabilirsin.`);
        saveNow();
      } else {
        PERF.startRecording(doc());
        mark(perfRecBtn, true);
        perfRecBtn.lastElementChild.textContent = 'Perf. Bitir';
        if (!clock) startPlayback(0);
        updatePerfUI();
        say('Performans kaydı açık', 'Bölüm geçişleri, susturma ve canlı vuruşların kaydediliyor.');
      }
    };
    const perfLogBtn = $('#ave-perf-log-btn');
    if (perfLogBtn) perfLogBtn.onclick = () => PERF_LOG_MODAL.open();
    perfPlayBtn.onclick = () => {
      const take = doc().perfTake;
      if (!take) return;
      if (PERF.isPlaying()) {
        PERF.stopPlayback();
        mark(perfPlayBtn, false);
        stopPlayback();
        updatePerfUI();
        return;
      }
      mark(perfPlayBtn, true);
      updatePerfUI();
      PERF.playTake(take, {
        onStart: (init) => {
          doc().currentScene = init.sceneIndex;
          const sc = scene();
          sc.layers.forEach((ly, i) => {
            if (init.muted?.[i] !== undefined) ly.muted = !!init.muted[i];
            if (init.vol?.[i] !== undefined) ly.vol = init.vol[i];
          });
          AUDIO.rebuildAll(doc());
          renderAll();
          startPlayback(0);
        },
        onEvent: (ev) => {
          const d = doc();
          const sc = scene();
          const li = ev.layerIndex ?? ev.bank ?? 0;
          if (ev.type === 'scene') {
            d.currentScene = ev.sceneIndex;
            AUDIO.rebuildAll(d);
            drawScenes();
            updateBankUI();
          } else if (ev.type === 'mute') {
            if (sc.layers[li]) { sc.layers[li].muted = !!ev.muted; AUDIO.updateLayerLevel(li, sc); drawTracks(); }
          } else if (ev.type === 'vol') {
            if (sc.layers[li]) { sc.layers[li].vol = ev.value; AUDIO.updateLayerLevel(li, sc); drawRack(); }
          } else if (ev.type === 'hit') {
            AUDIO.triggerPad({ doc: d, scene: sc, layerIndex: li, soundBank: ev.soundBank ?? ev.bank ?? 0, pad: ev.pad, velocity: ev.velocity ?? 1, synthId: ev.sy || null });
          }
        },
        onEnd: () => {
          mark(perfPlayBtn, false);
          stopPlayback();
          updatePerfUI();
          say('Performans bitti', 'Tekrar dinleyebilir, Perf. Log ile parça alabilir veya WAV yapabilirsin.');
        }
      });
    };

    modeBtns.forEach((b, i) => {
      b.onclick = () => {
        const ly = scene().layers[doc().active];
        if (!ly) return;
        ly.snap = i;
        drawTracks();
        saveNow();
        say(`${ly.name} · ${b.textContent}`, ['Özgün zaman korunur.', 'Fark yarıya iner.', 'En yakın çizgiye oturur.'][i]);
      };
    });

    gridBtn.onclick = () => { grid = true; drawTracks(); saveNow(); };
    waveBtn.onclick = () => { grid = false; drawTracks(); saveNow(); };

    volSlider.oninput = () => {
      const li = doc().active;
      const ly = scene().layers[li];
      if (!ly) return;
      const v = Number(volSlider.value) | 0;
      ly.vol = v;
      setSlider(volSlider, v);
      if (tracks[li]?.volIn) {
        tracks[li].volIn.value = String(v);
        tracks[li].volIn.style.setProperty('--f', `${v}%`);
        tracks[li].volIn.title = `${ly.name} sesi: %${v}`;
      }
      AUDIO.updateLayerLevel(li, scene());
      saveSoon();
    };
    volSlider.onchange = () => {
      PERF.recordEvent({ type: 'vol', layerIndex: doc().active, bank: doc().active, value: Number(volSlider.value) | 0 });
      saveNow();
    };

    fxAddSel.onchange = () => {
      if (fxAddSel.value === '') return;
      addFxToTarget(doc().active, Number(fxAddSel.value) | 0);
      fxAddSel.value = '';
    };
    fxBypassBtn.onclick = () => {
      const li = doc().active;
      const sc = scene();
      const ly = sc.layers[li];
      if (!ly) return;
      ly.bypass = ly.bypass ? 0 : 1;
      AUDIO.rebuildLayerBus(li, sc, doc().bpm);
      drawRack();
      saveNow();
    };

        // Effect Studio dialog controls
    $('#ave-open-fx').onclick = () => openFxStudio(doc().active);
    $('#ave-fx-more').onclick = () => openFxStudio(doc().active);
    $('#fx-close').onclick = () => { clearFxPreview(); fxDlg.close(); };
    fxDlg.addEventListener('close', () => { clearFxPreview(); fxDlg.returnValue = ''; });
    $('#fx-target-select').onchange = (e) => {
      fxTarget = e.target.value === 'master' ? 'master' : (Number(e.target.value) | 0);
      clearFxPreview();
      renderFxStudio();
    };
    $('#fx-search').oninput = renderFxStudio;
    $$('[data-fxtab]').forEach((b) => {
      b.onclick = () => { fxTab = b.dataset.fxtab; renderFxStudio(); };
    });
    $('#fx-ab-toggle').onclick = (e) => {
      if (!fxPreview) return;
      fxPreview.enabled = !fxPreview.enabled;
      mark(e.currentTarget, fxPreview.enabled);
      $('#fx-preview-label').textContent =
        `Geçici deneme: ${DATA.BUILTIN_FX[fxPreview.fxId].name} (${fxPreview.enabled ? 'Sonra / Açık' : 'Önce / Kapalı'})`;
      AUDIO.setPreviewFX(fxPreview, doc());
    };
    $('#fx-preview-commit').onclick = () => {
      if (!fxPreview) return;
      const { target, fxId, item } = fxPreview;
      clearFxPreview();
      addFxToTarget(target, fxId, item[1]);
    };
    $('#fx-preview-cancel').onclick = clearFxPreview;
    $('#fx-master-bypass').onclick = () => {
      const d = doc();
      d.masterBypass = d.masterBypass ? 0 : 1;
      AUDIO.rebuildMasterChain(d.masterRack, d.masterBypass, d.bpm);
      renderFxMasterChain();
      saveNow();
    };
    $('#fx-preset-save').onclick = () => {
      const name = $('#fx-preset-name').value.trim();
      if (!name) return;
      const d = doc();
      const chain = fxTarget === 'master' ? d.masterRack : (scene().layers[fxTarget]?.rack || []);
      if (!chain.length) {
        say('Önayar boş', 'Önce zincire en az bir efekt ekle.');
        return;
      }
      fxPresets.unshift({ id: DATA.uid('pr'), name, chain: DATA.clone(chain) });
      $('#fx-preset-name').value = '';
      renderFxStudio();
      saveNow();
    };

    // Step editor modal
    STEP_EDITOR.init(
      () => ({ doc: doc(), scene: scene(), pushUndo }),
      (msg) => {
        drawTracks();
        say('Adım Düzenleyici', msg);
        saveNow();
      },
      (layerIdx, soundBank, pad, vel, holdSec, synthId) => AUDIO.triggerPad({ doc: doc(), scene: scene(), layerIndex: layerIdx, soundBank, pad, velocity: vel, holdSec, ignoreMute: true, synthId: synthId || null })
    );
    $('#ave-open-steps').onclick = () => STEP_EDITOR.open(doc().active, doc().soundBank ?? 0);

    // Synth Yapma Makinesi modal
    SYNTH_MAKER.init(
      () => ({ doc: doc(), scene: scene() }),
      (msg) => {
        updateBankUI();
        if (msg) say('Synth Makinesi', msg);
        saveNow();
      },
      (savedPatch) => {
        doc().activeSynthId = savedPatch.id;
        chooseSoundBank(6);
        say(`Synth: ${savedPatch.name}`, 'Özel synth hazır — tuşlara basarak çalabilir ve herhangi bir katmana kaydedebilirsin.');
        saveNow();
      }
    );
    const openSynthBtn = $('#ave-open-synth');
    if (openSynthBtn) openSynthBtn.onclick = () => SYNTH_MAKER.open();
    const synthEditBtn = $('#ave-synth-edit');
    if (synthEditBtn) synthEditBtn.onclick = () => SYNTH_MAKER.open(doc().activeSynthId);
    const synthSel = $('#ave-synth-select');
    if (synthSel) {
      synthSel.onchange = () => {
        doc().activeSynthId = synthSel.value;
        const p = DATA.getSynthPatch(doc(), doc().activeSynthId);
        say(`Synth: ${p.name}`, 'Tuşlara basarak çalabilir veya Synth Makinesi’nden düzenleyebilirsin.');
        saveNow();
      };
    }

    // Performance Log modal (free-time grid & slice extraction)
    PERF_LOG_MODAL.init({
      getCtx: () => ({ doc: doc(), scene: scene() }),
      onAddAudioLayer: async (bytes, name, mime) => {
        const saved = await STORAGE.putBlob(bytes, `${name}.wav`, mime || 'audio/wav');
        const buf = await AUDIO.decodeBlob(saved.blobId, bytes);
        addNewLayer({
          name: String(name || 'Parça').slice(0, 20),
          kind: 'audio',
          beats: scene().beats,
          audioClip: { blobId: saved.blobId, name, mime: mime || 'audio/wav', start: 0, end: buf.duration, duration: buf.duration }
        });
      },
      onAssignPadClip: async (bytes, name, mime) => {
        const d = doc();
        const sb = d.soundBank ?? 0;
        const pad = d.selected >= 0 ? d.selected : 12;
        const saved = await STORAGE.putBlob(bytes, `${name}.wav`, mime || 'audio/wav');
        const buf = await AUDIO.decodeBlob(saved.blobId, bytes);
        d.clips[DATA.slotKey(sb, pad)] = {
          blobId: saved.blobId, name, mime: mime || 'audio/wav', start: 0, end: buf.duration, duration: buf.duration
        };
        updateBankUI();
        await saveNow();
      }
    });

    // Dynamic layer buttons & per-layer settings
    $('#ave-add-layer').onclick = () => addNewLayer();
    const layerNameIn = $('#ave-layer-name');
    if (layerNameIn) {
      layerNameIn.oninput = () => {
        const ly = scene().layers[doc().active];
        if (!ly) return;
        ly.name = layerNameIn.value.slice(0, 20) || `Katman ${doc().active + 1}`;
        $('#ave-target').textContent = ly.name;
        if (tracks[doc().active]?.nmTxt) tracks[doc().active].nmTxt.textContent = ly.name;
        saveSoon();
      };
      layerNameIn.onchange = saveNow;
    }
    const layerPanIn = $('#ave-layer-pan');
    if (layerPanIn) {
      layerPanIn.oninput = () => {
        const ly = scene().layers[doc().active];
        if (!ly) return;
        ly.pan = Math.max(-100, Math.min(100, Number(layerPanIn.value) || 0));
        layerPanIn.style.setProperty('--f', `${Math.round((ly.pan + 100) / 2)}%`);
        const po = $('#ave-pan-out');
        if (po) po.textContent = fmtPan(ly.pan);
        AUDIO.updateLayerLevel(doc().active, scene());
        saveSoon();
      };
      layerPanIn.onchange = saveNow;
    }
    const layerOctSel = $('#ave-layer-oct');
    if (layerOctSel) {
      layerOctSel.onchange = () => {
        const ly = scene().layers[doc().active];
        if (!ly) return;
        ly.octave = layerOctSel.value === '' ? null : (Number(layerOctSel.value) | 0);
        updateBankUI();
        say(`${ly.name} oktavı`, ly.octave === null ? 'Proje oktavını kullanır.' : `Bu katman Okt ${ly.octave > 0 ? '+' : ''}${ly.octave} çalar.`);
        saveNow();
      };
    }
    const layerScaleSel = $('#ave-layer-scale');
    if (layerScaleSel) {
      layerScaleSel.onchange = () => {
        const ly = scene().layers[doc().active];
        if (!ly) return;
        ly.scale = layerScaleSel.value === '' ? null : (Number(layerScaleSel.value) | 0);
        updateBankUI();
        say(`${ly.name} tonu`, ly.scale === null ? 'Proje tonunu kullanır.' : `Bu katman ${SCALES.LIST[ly.scale]?.name || ''} dizisinde çalar.`);
        saveNow();
      };
    }

    // Integrated collapsible Vocal / Audio Layer bar
    const vocalBar = $('#ave-vocal-bar');
    const toggleVocalBtn = $('#ave-toggle-vocal');
    const vocalRecBtn = $('#ave-vocal-rec');
    const vocalMeterEl = $('#ave-vocal-meter');
    const vocalMeterFill = $('#ave-vocal-meter-fill');
    const vocalStatusEl = $('#ave-vocal-status');
    toggleVocalBtn.onclick = () => {
      const show = vocalBar.hidden;
      vocalBar.hidden = !show;
      mark(toggleVocalBtn, show);
    };
    $('#ave-vocal-close').onclick = () => { vocalBar.hidden = true; mark(toggleVocalBtn, false); };

    const cleanupVocal = () => {
      cancelAnimationFrame(vocalMeterRaf); vocalMeterRaf = 0;
      try { vocalSrcNode?.disconnect(); vocalAnalyser?.disconnect(); } catch {}
      vocalSrcNode = null; vocalAnalyser = null;
      vocalStream?.getTracks?.().forEach((t) => t.stop());
      vocalStream = null;
      vocalMeterFill.style.width = '0%';
      vocalMeterEl.setAttribute('aria-valuenow', '0');
    };

    $('#ave-audio-layer-file').onchange = async (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      try {
        const bytes = new Uint8Array(await f.arrayBuffer());
        const saved = await STORAGE.putBlob(bytes, f.name, f.type || 'audio/wav');
        const buf = await AUDIO.decodeBlob(saved.blobId, bytes);
        const nm = f.name.replace(/\.[^.]+$/, '').slice(0, 20) || 'Ses';
        addNewLayer({
          name: nm, kind: 'audio', beats: scene().beats,
          audioClip: { blobId: saved.blobId, name: nm, mime: f.type || 'audio/wav', start: 0, end: buf.duration, duration: buf.duration }
        });
        vocalStatusEl.textContent = `${nm} yeni ses katmanı olarak eklendi.`;
      } catch {
        vocalStatusEl.textContent = 'Ses dosyası açılamadı; WAV veya MP3 dene.';
      }
    };

    vocalRecBtn.onclick = async () => {
      if (vocalRec && vocalRec.state === 'recording') {
        vocalRec.stop();
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        vocalStatusEl.textContent = 'Bu tarayıcıda mikrofon kaydı desteklenmiyor.';
        return;
      }
      const presetKey = $('#ave-vocal-preset').value;
      const withBacking = !!$('#ave-vocal-backing').checked;
      try {
        vocalStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        });
      } catch {
        vocalStatusEl.textContent = 'Mikrofona erişilemedi. Tarayıcı izinlerini kontrol et.';
        return;
      }
      try {
        const ctx = AUDIO.ensureContext();
        vocalSrcNode = ctx.createMediaStreamSource(vocalStream);
        vocalAnalyser = ctx.createAnalyser();
        vocalAnalyser.fftSize = 512;
        vocalSrcNode.connect(vocalAnalyser);
        const arr = new Uint8Array(vocalAnalyser.fftSize);
        const tick = () => {
          if (!vocalAnalyser) return;
          vocalAnalyser.getByteTimeDomainData(arr);
          let peak = 0;
          for (let i = 0; i < arr.length; i++) { const v = Math.abs(arr[i] - 128) / 128; if (v > peak) peak = v; }
          const pct = Math.min(100, Math.round(peak * 155));
          vocalMeterFill.style.width = `${pct}%`;
          vocalMeterEl.setAttribute('aria-valuenow', String(pct));
          vocalMeterRaf = requestAnimationFrame(tick);
        };
        tick();
      } catch {}

      vocalChunks = [];
      const rec = new MediaRecorder(vocalStream);
      vocalRec = rec;
      rec.ondataavailable = (ev) => { if (ev.data?.size > 0) vocalChunks.push(ev.data); };
      rec.onstop = async () => {
        mark(vocalRecBtn, false);
        vocalRecBtn.textContent = '● Vokal Kaydet';
        vocalRec = null;
        const mime = rec.mimeType || vocalChunks[0]?.type || 'audio/webm';
        cleanupVocal();
        if (withBacking && clock) stopPlayback();
        try {
          const bytes = new Uint8Array(await new Blob(vocalChunks, { type: mime }).arrayBuffer());
          const saved = await STORAGE.putBlob(bytes, 'vokal-katman', mime);
          const buf = await AUDIO.decodeBlob(saved.blobId, bytes);
          const vNum = scene().layers.filter((l) => l.kind === 'audio' && l.name.startsWith('Vokal')).length + 1;
          const nm = `Vokal #${vNum}`;
          addNewLayer({
            name: nm, kind: 'audio', beats: scene().beats,
            rack: DATA.clone(VOCAL_PRESETS[presetKey] || []),
            audioClip: { blobId: saved.blobId, name: nm, mime, start: 0, end: buf.duration, duration: buf.duration }
          });
          vocalStatusEl.textContent = `${nm} katman olarak eklendi.`;
        } catch {
          vocalStatusEl.textContent = 'Vokal kaydı çözülemedi.';
        }
      };
      if (withBacking && !clock) startPlayback(0);
      rec.start();
      mark(vocalRecBtn, true);
      vocalRecBtn.textContent = '■ Bitir';
      vocalStatusEl.textContent = withBacking ? 'Döngüyle kaydediliyor… Bitirmek için tekrar tıkla.' : 'Vokal kaydediliyor…';
    };

    // Export / Backup / Recovery modal
    $('#ave-open-export').onclick = async () => {
      cleanupWavPreview();
      $('#wav-status').textContent = '';
      $('#backup-status').textContent = '';
      await renderExportDialog();
      exportDlg.showModal();
    };
    $('#export-close').onclick = () => exportDlg.close();
    exportDlg.addEventListener('close', () => { exportDlg.returnValue = ''; });

    $('#wav-render').onclick = async () => {
      cleanupWavPreview();
      const st = $('#wav-status');
      const mode = $('#wav-mode').value;
      const cycles = Number($('#wav-cycles').value) || 2;
      const sampleRate = Number($('#wav-rate').value) || 44100;
      st.textContent = 'WAV oluşturuluyor…';
      try {
        const res =
          mode === 'perf'
            ? await WAV_EXPORT.renderPerformanceWav({ doc: doc(), perfTake: doc().perfTake, sampleRate })
            : mode === 'arr'
              ? await WAV_EXPORT.renderArrangementWav({ doc: doc(), sampleRate })
              : await WAV_EXPORT.renderLoopWav({ doc: doc(), sceneIndex: doc().currentScene, cycles, sampleRate });
        lastWavBlob = res.blob;
        wavBlobUrl = URL.createObjectURL(res.blob);
        const dl = $('#wav-download');
        const safeName = doc().name.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-|-$/g, '') || 'ave-loop';
        lastWavName = `${safeName}.wav`;
        dl.href = wavBlobUrl;
        dl.download = lastWavName;
        dl.hidden = false;
        $('#wav-preview').disabled = false;
        $('#wav-save-as').disabled = false;
        st.textContent = `Hazır: ${res.durationSec.toFixed(2)} sn · ${(res.blob.size / 1024).toFixed(0)} KB stereo 16-bit PCM WAV.`;
      } catch (e) {
        st.textContent = `WAV oluşturulamadı: ${e?.message || 'Bilinmeyen hata'}`;
      }
    };
    $('#wav-save-as').onclick = async () => {
      if (!lastWavBlob) return;
      const mode = await saveBlobWithPicker(lastWavBlob, lastWavName, 'WAV ses dosyası', 'audio/wav', '.wav');
      $('#wav-status').textContent =
        mode === 'picker' ? 'Seçtiğin klasöre kaydedildi.' :
        mode === 'cancelled' ? 'Kaydetme iptal edildi.' :
        'Tarayıcının İndirilenler klasörüne gönderildi (Ctrl + J).';
    };
    $('#backup-save-as').onclick = async () => {
      const st = $('#backup-status');
      try {
        const json = await STORAGE.exportProjectBackup(doc());
        const blob = new Blob([json], { type: 'application/json' });
        const safeName = doc().name.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-|-$/g, '') || 'ave-loop';
        const mode = await saveBlobWithPicker(blob, `${safeName}.aveloop`, 'AVE Loop yedeği', 'application/json', '.aveloop');
        st.textContent =
          mode === 'picker' ? 'Yedek seçtiğin klasöre kaydedildi.' :
          mode === 'cancelled' ? 'Yedekleme iptal edildi.' :
          'Yedek İndirilenler klasörüne gönderildi (Ctrl + J).';
      } catch (e) {
        st.textContent = `Yedek oluşturulamadı: ${e?.message || 'Hata'}`;
      }
    };
    $('#wav-preview').onclick = () => {
      if (!wavBlobUrl) return;
      if (wavAudioEl && !wavAudioEl.paused) {
        wavAudioEl.pause();
        $('#wav-preview').textContent = 'Önce dinle';
        return;
      }
      wavAudioEl = new Audio(wavBlobUrl);
      wavAudioEl.onended = () => { $('#wav-preview').textContent = 'Önce dinle'; };
      wavAudioEl.play().catch(() => {});
      $('#wav-preview').textContent = 'Durdur';
    };

    $('#backup-export').onclick = async () => {
      const st = $('#backup-status');
      st.textContent = 'Yedek hazırlanıyor…';
      try {
        const json = await STORAGE.exportProjectBackup(doc());
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const safeName = doc().name.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-|-$/g, '') || 'ave-loop';
        a.href = url;
        a.download = `${safeName}.aveloop`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        st.textContent = `Yedek indirildi (${(blob.size / 1024).toFixed(1)} KB).`;
      } catch (e) {
        st.textContent = `Yedek oluşturulamadı: ${e?.message || 'Hata'}`;
      }
    };

    $('#backup-import-file').onchange = async (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      const st = $('#backup-status');
      try {
        const text = await f.text();
        const { doc: restored, blobCount } = await STORAGE.importProjectBackup(text);
        if (docs.length >= DEMO_LIMIT) {
          throw new Error('Açık/kapalı çalışma sınırına ulaşıldı. Önce yer aç.');
        }
        restored.name = uniqueName(`${restored.name} · Yedek`);
        docs.push(restored);
        await hydrateDocClips(restored);
        switchDoc(docs.length - 1, `Yedek ayrı sekmede açıldı (${blobCount} özel ses dosyası geri yüklendi).`);
        st.textContent = `Yedek başarıyla yüklendi (${blobCount} ses dosyası).`;
        await renderExportDialog();
      } catch (err) {
        st.textContent = err?.message || 'Yedek yüklenemedi.';
        setWarn(st.textContent);
      }
    };

    // Theme change body sync & V3 controls
    themeSel.addEventListener('change', syncThemeBody);
    if (layerKitSel) {
      layerKitSel.onchange = () => {
        const li = doc().active;
        const sc = scene();
        const ly = sc.layers[li];
        if (!ly) return;
        ly.kit = layerKitSel.value === '' ? null : (Number(layerKitSel.value) | 0);
        const label = ly.kit === null ? 'Proje seti' : DATA.KITS[ly.kit].name;
        say(`${ly.name} seti`, `Bu katman artık ${label} seslerini kullanır.`);
        saveNow();
      };
    }
        if (sustainBtn) {
      sustainBtn.onclick = () => {
        const d = doc();
        d.sustainMode = !d.sustainMode;
        mark(sustainBtn, d.sustainMode);
        say('Uzun tut', d.sustainMode ? 'Açık: tuşa basılı tuttuğun sürece ses uzar ve süresi kaydedilir.' : 'Kapalı: sesler doğal süresinde çalıp söner.');
        saveNow();
      };
    }
    if (loopLatchBtn) {
      loopLatchBtn.onclick = () => {
        loopLatchOn = !loopLatchOn;
        mark(loopLatchBtn, loopLatchOn);
        say('Loop Tut', loopLatchOn ? 'Looplar bankasında bir tuşa basınca kesintisiz döner, tekrar basınca durur.' : 'Loop Tut kapatıldı.');
      };
    }

    // BPM mouse-wheel scroll control (±1, Shift ±5, double-click 96 BPM)
    const speedBox = $('.a-speed');
    speedBox.addEventListener('wheel', (e) => {
      e.preventDefault();
      const step = e.shiftKey ? 5 : 1;
      const delta = e.deltaY < 0 ? step : -step;
      const d = doc();
      const curPh = clock ? positionSteps() : 0;
      d.bpm = Math.max(50, Math.min(200, d.bpm + delta));
      bpmOut.textContent = `${d.bpm} BPM`;
      if (clock) startPlayback(curPh);
      AUDIO.rebuildAll(d);
      drawTiming();
      saveSoon();
    }, { passive: false });
    bpmOut.addEventListener('dblclick', () => {
      const d = doc();
      const curPh = clock ? positionSteps() : 0;
      d.bpm = 96;
      bpmOut.textContent = '96 BPM';
      if (clock) startPlayback(curPh);
      AUDIO.rebuildAll(d);
      drawTiming();
      saveNow();
    });

    // Range sliders mouse-wheel scroll control (±2, Shift ±10)
    $('.a-panel').addEventListener('wheel', (e) => {
      const el = e.target;
      if (!el || el.tagName !== 'INPUT' || el.type !== 'range') return;
      e.preventDefault();
      const step = e.shiftKey ? 10 : 2;
      const dir = e.deltaY < 0 ? 1 : -1;
      const next = Math.max(Number(el.min) || 0, Math.min(Number(el.max) || 100, Number(el.value) + dir * step));
      el.value = String(next);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, { passive: false });

    // Full non-conflicting keyboard shortcuts + sustained pad press/release
    document.addEventListener('keydown', (e) => {
      if (e.key === 'F1') {
        e.preventDefault();
        $('#ave-toggle-guide').click();
        return;
      }
      if (fxDlg.open || exportDlg.open || $('#dlg-step-editor').open || $('#dlg-perf-log')?.open || $('#dlg-synth')?.open) return;
      const tag = e.target?.tagName;
      if (tag === 'SELECT' || tag === 'TEXTAREA' || (tag === 'INPUT' && e.target.type !== 'range')) return;

      const lower = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && lower === 's') {
        e.preventDefault();
        $('#ave-open-export').click();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && lower === 'z') {
        e.preventDefault();
        undoBtn.click();
        return;
      }
      if (e.altKey) {
        if (['1', '2', '3', '4', '5', '6'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          if (doc().scenes[idx]) { e.preventDefault(); selectScene(idx); }
        } else if (lower === 'c') { e.preventDefault(); $('#ave-scene-copy').click(); }
        else if (lower === 'p') { e.preventDefault(); $('#ave-arr-play').click(); }
        else if (lower === 'n') { e.preventDefault(); $('#ave-new').click(); }
        else if (lower === 'd') { e.preventDefault(); $('#ave-copy').click(); }
        return;
      }
      if (e.ctrlKey || e.metaKey) return;

      // 16 pad keys (with sustained press/release)
      const padIdx = DATA.KEYS.indexOf(e.key.toUpperCase());
      if (padIdx >= 0) {
        e.preventDefault();
        if (!e.repeat) pressPad(padIdx, e.timeStamp, `kbd_${padIdx}`);
        return;
      }

      if (e.repeat) return;
      if (e.code === 'Space') { e.preventDefault(); playBtn.click(); }
      else if (e.key === 'Enter' || lower === 'k') { e.preventDefault(); recBtn.click(); }
      else if (e.key === 'Backspace') { e.preventDefault(); undoBtn.click(); }
      else if (e.key === 'Escape') { e.preventDefault(); clearLatchedLoops(); AUDIO.stopAllSounds(); cutBtn.hidden = true; }
      else if (e.key === '-' || e.key === '_') { e.preventDefault(); $('#ave-dec').click(); }
      else if (e.key === '=' || e.key === '+') { e.preventDefault(); $('#ave-inc').click(); }
      else if (['5', '6', '7', '8'].includes(e.key)) { e.preventDefault(); chooseSoundBank(Number(e.key) - 5); }
      else if (lower === 'm') { e.preventDefault(); toggleMute(doc().active); }
      else if (lower === 't') { e.preventDefault(); $('#ave-metronome').click(); }
      else if (lower === 'g') { e.preventDefault(); $('#ave-countin').click(); }
      else if (lower === 'p') { e.preventDefault(); $('#ave-tap').click(); }
      else if (lower === 'b') { e.preventDefault(); $('#ave-capture-recent').click(); }
      else if (lower === 'h') { e.preventDefault(); chordBtn.click(); }
      else if (e.key === ',') { e.preventDefault(); sustainBtn?.click(); }
      else if (lower === 'l') { e.preventDefault(); loopLatchBtn?.click(); }
      else if (e.key === '[') { e.preventDefault(); const n = (doc().kit + DATA.KITS.length - 1) % DATA.KITS.length; kitSel.value = String(n); kitSel.onchange(); }
      else if (e.key === ']') { e.preventDefault(); const n = (doc().kit + 1) % DATA.KITS.length; kitSel.value = String(n); kitSel.onchange(); }
      else if (e.key === '9') { e.preventDefault(); const n = ((doc().scale || 0) + SCALES.LIST.length - 1) % SCALES.LIST.length; scaleSel.value = String(n); scaleSel.onchange(); }
      else if (e.key === '0') { e.preventDefault(); const n = ((doc().scale || 0) + 1) % SCALES.LIST.length; scaleSel.value = String(n); scaleSel.onchange(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); octDownBtn?.click(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); octUpBtn?.click(); }
      else if (lower === 'y') { e.preventDefault(); fxBypassBtn.click(); }
      else if (lower === 'u') { e.preventDefault(); (grid ? waveBtn : gridBtn).click(); }
      else if (lower === 'i') { e.preventDefault(); $('#ave-toggle-xy').click(); }
      else if (e.key === 'o' || lower === 'o') { e.preventDefault(); $('#ave-open-fx').click(); }
      else if (e.key === '.') { e.preventDefault(); $('#ave-open-synth')?.click(); }
      else if (lower === 'n') { e.preventDefault(); $('#ave-open-steps').click(); }
      else if (lower === 'j') { e.preventDefault(); perfRecBtn.click(); }
      else if (e.key === '?') { e.preventDefault(); $('#ave-toggle-guide').click(); }
    });

    document.addEventListener('keyup', (e) => {
      const padIdx = DATA.KEYS.indexOf(e.key.toUpperCase());
      if (padIdx >= 0) releasePad(`kbd_${padIdx}`);
    });
    window.addEventListener('blur', () => {
      [...activeHolds.keys()].forEach((tok) => releasePad(tok));
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && saveTimer) saveNow();
    });

    installClosedByFallback();

    if (octDownBtn) octDownBtn.onclick = () => setOctave((doc().octave || 0) - 1);
    if (octUpBtn) octUpBtn.onclick = () => setOctave((doc().octave || 0) + 1);
    if (octOut) octOut.ondblclick = () => setOctave(0);
    const octGroup = $('.a-oct');
    if (octGroup) {
      octGroup.addEventListener('wheel', (e) => {
        e.preventDefault();
        setOctave((doc().octave || 0) + (e.deltaY < 0 ? 1 : -1));
      }, { passive: false });
    }

  }

    // Initialization
  async function init() {
    paintTone();
    root.dataset.look = themeSel.value;
    syncThemeBody();
    bindEvents();

    STORAGE.setupSync(() => {
      // Another tab wrote a newer snapshot; mark warning only on write conflict or show info
      if (!blocked) {
        setWarn('Başka bir pencerede değişiklik algılandı. İki çalışmanın karışmaması için kaydetmeden önce sayfayı yenilemen önerilir.');
      }
    });

    try {
      const { head, workspace } = await STORAGE.loadWorkspace();
      if (head) {
        if (head.theme === 'tetos' || head.theme === 'dark') {
          themeSel.value = head.theme;
          root.dataset.look = head.theme;
          syncThemeBody();
        }
        if (/^#[\da-f]{6}$/i.test(head.tone || '')) {
          toneInput.value = head.tone;
          paintTone();
        }
        grid = head.grid !== false;
        fxFavorites = new Set(Array.isArray(head.fxFavorites) ? head.fxFavorites : []);
        fxRecents = Array.isArray(head.fxRecents) ? head.fxRecents : [];
        fxPresets = Array.isArray(head.fxPresets) ? head.fxPresets : [];
        wamFavorites = new Set(Array.isArray(head.wamFavorites) ? head.wamFavorites : []);
      }
      if (workspace && Array.isArray(workspace.docs) && workspace.docs.length > 0) {
        docs = workspace.docs.map(DATA.normalizeDoc);
        current = Math.max(0, Math.min(docs.length - 1, head?.current || 0));
        if (docs[current].closed) {
          const openIdx = docs.findIndex((d) => !d.closed);
          current = openIdx >= 0 ? openIdx : 0;
          docs[current].closed = false;
        }
        setStatus('ok', 'Taslaklar saklandı');
      } else {
        setStatus('pending', 'İlk kayıt yapılıyor…');
        await saveNow();
      }
    } catch {
      setStatus('error', 'Depo açılamadı');
      setWarn('Yerel veritabanı açılamadı; değişiklikler bu oturumda tutuluyor.');
    }

    renderAll();
    await hydrateDocClips(doc());
    updateBankUI();
  }

  init();

  return {
    getState: () => ({ current, docs, grid, blocked, pendingScene, writeSeq: STORAGE.getKnownWriteSeq() })
  };
})();
