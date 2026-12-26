/* Native <dialog id="dlg-synth"> — Synth Yapma Makinesi (custom Web Audio synth designer) */
const SYNTH_MAKER = (() => {
  let dlg = null;
  let getCtx = null;
  let onMutate = null;
  let onUsePatch = null;
  let draft = null;
  let canvas = null;
  let statusEl = null;

  const $ = (id) => document.getElementById(id);

  function waveSample(type, phase) {
    const p = ((phase % 1) + 1) % 1;
    if (type === 'sine') return Math.sin(p * Math.PI * 2);
    if (type === 'triangle') return p < 0.5 ? p * 4 - 1 : 3 - p * 4;
    if (type === 'square') return p < 0.5 ? 0.85 : -0.85;
    return p * 2 - 1; // sawtooth
  }

  function drawWave() {
    if (!canvas || !draft) return;
    const ctx2 = canvas.getContext('2d');
    if (!ctx2) return;
    const w = canvas.width;
    const h = canvas.height;
    const cs = getComputedStyle(document.getElementById('ave-loop-desk') || document.body);
    const bg = cs.getPropertyValue('--field').trim() || '#fff';
    const grid = cs.getPropertyValue('--low').trim() || '#ccc';
    const stroke = cs.getPropertyValue('--textmark').trim() || '#ba3b52';

    ctx2.fillStyle = bg;
    ctx2.fillRect(0, 0, w, h);

    // Subtle center line and quarter grid
    ctx2.strokeStyle = grid;
    ctx2.lineWidth = 1;
    ctx2.beginPath();
    ctx2.moveTo(0, h / 2);
    ctx2.lineTo(w, h / 2);
    for (let i = 1; i < 4; i++) {
      const gx = (w * i) / 4;
      ctx2.moveTo(gx, 0);
      ctx2.lineTo(gx, h);
    }
    ctx2.stroke();

    const p = draft;
    const cycles = 2;
    const driveK = 1 + ((p.drive || 0) / 100) * 8;
    const driveNorm = Math.tanh(driveK);
    const mix2 = (p.osc2Mix || 0) / 100;
    const subM = (p.subMix || 0) / 100;
    const fmAmt = ((p.fmAmount || 0) / 100) * 0.45;
    const fmRat = p.fmRatio || 2;
    const oct2Mult = Math.pow(2, p.osc2Oct || 0);
    const detRatio = Math.pow(2, (p.osc2Detune || 0) / 1200);
    const totalW = 1 + mix2 * 0.8 + subM * 0.7;

    ctx2.strokeStyle = stroke;
    ctx2.lineWidth = 2.2;
    ctx2.beginPath();
    for (let x = 0; x < w; x++) {
      const ph = (x / w) * cycles;
      const mod = fmAmt > 0 ? Math.sin(ph * fmRat * Math.PI * 2) * fmAmt : 0;
      let y = waveSample(p.osc1Type, ph + mod);
      if (mix2 > 0) y += waveSample(p.osc2Type, ph * oct2Mult * detRatio) * mix2 * 0.8;
      if (subM > 0) y += Math.sin(ph * 0.5 * Math.PI * 2) * subM * 0.7;
      y /= totalW;
      if (p.drive > 0) y = Math.tanh(y * driveK) / driveNorm;
      const py = h / 2 - y * (h * 0.4);
      if (x === 0) ctx2.moveTo(x, py);
      else ctx2.lineTo(x, py);
    }
    ctx2.stroke();
  }

  function refreshSelect(doc) {
    const sel = $('sy-patch-select');
    if (!sel || !doc) return;
    sel.replaceChildren();
    (doc.synthPatches || []).forEach((p) => {
      sel.add(new Option(p.name, p.id));
    });
    if (draft?.id && [...sel.options].some((o) => o.value === draft.id)) {
      sel.value = draft.id;
    } else if (doc.activeSynthId && [...sel.options].some((o) => o.value === doc.activeSynthId)) {
      sel.value = doc.activeSynthId;
    }
    const delBtn = $('sy-delete');
    if (delBtn) delBtn.disabled = (doc.synthPatches?.length || 0) <= 1;
  }

  function setOut(id, text) {
    const el = $(id);
    if (el) el.textContent = text;
  }

  function syncControlsFromDraft() {
    if (!draft) return;
    const setVal = (id, val) => { const el = $(id); if (el) el.value = String(val); };
    setVal('sy-name', draft.name);
    setVal('sy-osc1-type', draft.osc1Type);
    setVal('sy-osc2-type', draft.osc2Type);
    setVal('sy-osc2-mix', draft.osc2Mix);
    setVal('sy-osc2-oct', draft.osc2Oct);
    setVal('sy-osc2-detune', draft.osc2Detune);
    setVal('sy-sub-mix', draft.subMix);
    setVal('sy-noise-mix', draft.noiseMix);
    setVal('sy-fm-amount', draft.fmAmount);
    setVal('sy-fm-ratio', draft.fmRatio);
    setVal('sy-pitch-drop', draft.pitchDrop);
    setVal('sy-filter-type', draft.filterType);
    setVal('sy-cutoff', draft.cutoff);
    setVal('sy-resonance', draft.resonance);
    setVal('sy-filter-env', draft.filterEnv);
    setVal('sy-attack', draft.attack);
    setVal('sy-decay', draft.decay);
    setVal('sy-sustain', draft.sustain);
    setVal('sy-release', draft.release);
    setVal('sy-drive', draft.drive);
    setVal('sy-vibrato', draft.vibrato);

    setOut('sy-osc2-mix-out', `%${draft.osc2Mix}`);
    setOut('sy-osc2-oct-out', `${draft.osc2Oct > 0 ? '+' : ''}${draft.osc2Oct} okt`);
    setOut('sy-osc2-detune-out', `${draft.osc2Detune > 0 ? '+' : ''}${draft.osc2Detune} c`);
    setOut('sy-sub-mix-out', `%${draft.subMix}`);
    setOut('sy-noise-mix-out', `%${draft.noiseMix}`);
    setOut('sy-fm-amount-out', `%${draft.fmAmount}`);
    setOut('sy-fm-ratio-out', `×${Number(draft.fmRatio).toFixed(2)}`);
    setOut('sy-pitch-drop-out', `%${draft.pitchDrop}`);
    setOut('sy-cutoff-out', `${draft.cutoff} Hz`);
    setOut('sy-resonance-out', `${Number(draft.resonance).toFixed(1)}`);
    setOut('sy-filter-env-out', `${draft.filterEnv > 0 ? '+' : ''}%${draft.filterEnv}`);
    setOut('sy-attack-out', `${draft.attack} ms`);
    setOut('sy-decay-out', `${draft.decay} ms`);
    setOut('sy-sustain-out', `%${draft.sustain}`);
    setOut('sy-release-out', `${draft.release} ms`);
    setOut('sy-drive-out', `%${draft.drive}`);
    setOut('sy-vibrato-out', `%${draft.vibrato}`);
    drawWave();
  }

  function readDraftFromControls() {
    if (!draft) return;
    draft = DATA.normalizeSynthPatch({
      ...draft,
      name: $('sy-name')?.value?.trim() || draft.name,
      osc1Type: $('sy-osc1-type')?.value,
      osc2Type: $('sy-osc2-type')?.value,
      osc2Mix: $('sy-osc2-mix')?.value,
      osc2Oct: $('sy-osc2-oct')?.value,
      osc2Detune: $('sy-osc2-detune')?.value,
      subMix: $('sy-sub-mix')?.value,
      noiseMix: $('sy-noise-mix')?.value,
      fmAmount: $('sy-fm-amount')?.value,
      fmRatio: $('sy-fm-ratio')?.value,
      pitchDrop: $('sy-pitch-drop')?.value,
      filterType: $('sy-filter-type')?.value,
      cutoff: $('sy-cutoff')?.value,
      resonance: $('sy-resonance')?.value,
      filterEnv: $('sy-filter-env')?.value,
      attack: $('sy-attack')?.value,
      decay: $('sy-decay')?.value,
      sustain: $('sy-sustain')?.value,
      release: $('sy-release')?.value,
      drive: $('sy-drive')?.value,
      vibrato: $('sy-vibrato')?.value
    });
  }

  function setStatus(msg) {
    if (statusEl) statusEl.textContent = msg;
  }

  function saveDraftToDoc() {
    const { doc } = getCtx();
    readDraftFromControls();
    if (!Array.isArray(doc.synthPatches)) doc.synthPatches = DATA.clone(DATA.SYNTH_PRESETS);
    const idx = doc.synthPatches.findIndex((p) => p.id === draft.id);
    if (idx >= 0) {
      doc.synthPatches[idx] = DATA.clone(draft);
    } else if (doc.synthPatches.length < 32) {
      doc.synthPatches.push(DATA.clone(draft));
    } else {
      doc.synthPatches[0] = DATA.clone(draft);
    }
    doc.activeSynthId = draft.id;
    refreshSelect(doc);
    return draft;
  }

  function audition(noteSpec) {
    const { doc, scene } = getCtx();
    const ly = scene.layers[doc.active] || scene.layers[0];
    const effScale = ly?.scale !== null && ly?.scale !== undefined ? ly.scale : (doc.scale || 0);
    const effOct = ly?.octave !== null && ly?.octave !== undefined ? ly.octave : (doc.octave || 0);
    readDraftFromControls();
    const freqs = noteSpec === 'chord'
      ? SCALES.getChordFreqs(effScale, 6, 0, effOct)
      : [SCALES.getFreq(effScale, 6, Number(noteSpec) || 0, effOct)];
    AUDIO.auditionSynthPatch({
      doc,
      scene,
      layerIndex: doc.active,
      patch: draft,
      freqs,
      holdSec: 0.45
    });
  }

  function randomize() {
    const waves = DATA.SYNTH_WAVES;
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const rand = (min, max) => Math.round(min + Math.random() * (max - min));
    const mode = Math.floor(Math.random() * 4); // 0 lead/pad, 1 bell/FM, 2 808/bass, 3 pluck/acid
    const base = { ...draft };
    base.osc1Type = pick(waves);
    base.osc2Type = pick(waves);
    base.osc2Mix = rand(0, 75);
    base.osc2Oct = pick([-1, 0, 0, 1]);
    base.osc2Detune = rand(-22, 22);
    base.subMix = mode === 2 ? rand(35, 80) : rand(0, 35);
    base.noiseMix = rand(0, 14);
    base.fmAmount = mode === 1 ? rand(30, 82) : rand(0, 28);
    base.fmRatio = pick([1, 1.5, 2, 2.5, 3, 3.5, 4]);
    base.pitchDrop = mode === 2 ? rand(45, 90) : rand(0, 18);
    base.filterType = mode === 1 && Math.random() > 0.5 ? 'bandpass' : 'lowpass';
    base.cutoff = mode === 2 ? rand(280, 1400) : rand(650, 7500);
    base.resonance = Math.round((mode === 3 ? 4 + Math.random() * 10 : 0.8 + Math.random() * 5) * 10) / 10;
    base.filterEnv = rand(-15, 85);
    base.attack = mode === 0 && Math.random() > 0.5 ? rand(80, 320) : rand(2, 25);
    base.decay = mode === 3 ? rand(90, 240) : rand(180, 680);
    base.sustain = mode === 1 || mode === 3 ? rand(5, 35) : rand(30, 88);
    base.release = rand(120, 780);
    base.drive = mode === 2 ? rand(18, 70) : rand(0, 38);
    base.vibrato = rand(0, 40);
    draft = DATA.normalizeSynthPatch(base);
    syncControlsFromDraft();
    setStatus('Rastgele synth üretildi — beğenince Kaydet veya Bu Synth ile Çal’a bas.');
    audition(0);
  }

  function init(ctxGetter, mutateCb, usePatchCb) {
    getCtx = ctxGetter;
    onMutate = mutateCb;
    onUsePatch = usePatchCb;
    dlg = $('dlg-synth');
    if (!dlg) return;
    canvas = $('sy-wave-canvas');
    statusEl = $('sy-status');

    $('sy-close').onclick = () => dlg.close();

    $('sy-patch-select').onchange = (e) => {
      const { doc } = getCtx();
      const found = DATA.getSynthPatch(doc, e.target.value);
      draft = DATA.clone(found);
      syncControlsFromDraft();
      setStatus(`“${draft.name}” yüklendi.`);
    };

    $('sy-new').onclick = () => {
      const { doc } = getCtx();
      if ((doc.synthPatches?.length || 0) >= 32) {
        setStatus('En fazla 32 özel synth kaydedilebilir.');
        return;
      }
      readDraftFromControls();
      const n = (doc.synthPatches?.length || 0) + 1;
      const copy = DATA.normalizeSynthPatch({ ...draft, id: DATA.uid('sy'), name: `Yeni Synth ${n}` });
      doc.synthPatches.push(copy);
      doc.activeSynthId = copy.id;
      draft = DATA.clone(copy);
      refreshSelect(doc);
      syncControlsFromDraft();
      setStatus(`“${copy.name}” oluşturuldu.`);
      onMutate?.(`Yeni synth: ${copy.name}`);
    };

    $('sy-random').onclick = randomize;

    $('sy-save').onclick = () => {
      const saved = saveDraftToDoc();
      setStatus(`“${saved.name}” kaydedildi.`);
      onMutate?.(`Synth kaydedildi: ${saved.name}`);
    };

    $('sy-delete').onclick = () => {
      const { doc } = getCtx();
      if (!Array.isArray(doc.synthPatches) || doc.synthPatches.length <= 1) return;
      const delName = draft?.name || 'Synth';
      doc.synthPatches = doc.synthPatches.filter((p) => p.id !== draft.id);
      doc.activeSynthId = doc.synthPatches[0].id;
      draft = DATA.clone(doc.synthPatches[0]);
      refreshSelect(doc);
      syncControlsFromDraft();
      setStatus(`“${delName}” silindi.`);
      onMutate?.(`Synth silindi: ${delName}`);
    };

    $('sy-use-btn').onclick = () => {
      const saved = saveDraftToDoc();
      dlg.close();
      onUsePatch?.(saved);
    };

    // Wire live parameter controls
    const ids = [
      'sy-name', 'sy-osc1-type', 'sy-osc2-type', 'sy-osc2-mix', 'sy-osc2-oct', 'sy-osc2-detune',
      'sy-sub-mix', 'sy-noise-mix', 'sy-fm-amount', 'sy-fm-ratio', 'sy-pitch-drop',
      'sy-filter-type', 'sy-cutoff', 'sy-resonance', 'sy-filter-env',
      'sy-attack', 'sy-decay', 'sy-sustain', 'sy-release', 'sy-drive', 'sy-vibrato'
    ];
    ids.forEach((id) => {
      const el = $(id);
      if (!el) return;
      const handler = () => {
        readDraftFromControls();
        syncControlsFromDraft();
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    });

    dlg.querySelectorAll('[data-sy-note]').forEach((btn) => {
      btn.onclick = () => audition(btn.dataset.syNote);
    });
  }

  function open(patchId = null) {
    if (!dlg) return;
    const { doc } = getCtx();
    const target = DATA.getSynthPatch(doc, patchId || doc.activeSynthId);
    draft = DATA.clone(target);
    refreshSelect(doc);
    syncControlsFromDraft();
    setStatus(`“${draft.name}” düzenleniyor · Kaydet ile sakla veya Bu Synth ile Çal.`);
    dlg.showModal();
  }

  return { init, open, drawWave, refreshSelect };
})();
