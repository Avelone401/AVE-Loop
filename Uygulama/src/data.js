/* Core constants, Turkish catalog metadata, and project/scene schema helpers */
const DATA = (() => {
  const BANKS = ['Davul', 'Bas', 'Melodi', 'Looplar', 'Çan', '808', 'Synth'];
  const KEYS = [...'1234QWERASDFZXCV'];
  const SCENE_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
  const DRUMS = [
    'Çan', 'Marakas', 'Tef', 'Gong',
    'İnce tom', 'Orta tom', 'Pes tom', 'Bongo',
    'Kapalı zil', 'Açık zil', 'Büyük zil', 'Baget',
    'Kick', 'Trampet', 'Alkış', 'Djembe'
  ];
  const DRUM_DETAILS = [
    'Kısa, metalik bir vurgu.',
    'Kum taneleri gibi hışırdar.',
    'Küçük ziller birlikte çınlar.',
    'Geniş ve uzun bir çınlama.',
    'Geçişler için ince bir davul.',
    'Daha dolgun, orta perdeli bir davul.',
    'Derin ve yuvarlak bir davul.',
    'Elle çalınan küçük bir davul.',
    'Kısa bir “tıs” sesiyle araları doldurur.',
    'Uzun bir “tısss” sesi verir.',
    'Bir bölüme girerken güçlü bir vurgu yapar.',
    'İki çubuğun birbirine vurma sesi.',
    'Davulun en kalın, tok vuruşu. Ritmin temelini verir.',
    'Keskin bir “tak” sesi verir.',
    'Birkaç kişinin aynı anda el çırpması gibi duyulur.',
    'Avuç içiyle vurulan yumuşak davul sesi.'
  ];
  const LOOPS = [
    'Yağmur', 'Dalga', 'Plak', 'Sokak',
    'Koro', 'Nefes', 'Islık', 'Uğultu',
    'Gitar', 'Piyano', 'Yaylı', 'Org',
    'Davul', 'Ziller', 'Bas', 'Tef'
  ];
  const NOTES = [
    'Do', 'Re', 'Mi♭', 'Sol',
    'La♭', 'Si♭', 'Do+', 'Re+',
    'Mi♭+', 'Sol+', 'La♭+', 'Si♭+',
    'Do2', 'Re2', 'Mi♭2', 'Sol2'
  ];
  const PICS = [
    'M8 23q4-4 4-10a8 8 0 0 1 16 0q0 6 4 10zM18 5v-2h4v2M17 26q3 5 6 0M15 14q0-4 3-5',
    'M8 6c7-9 23 7 15 14S1 14 8 6zM8 15l9-9M12 19l9-9M19 22l10 8 3-4-8-8M29 7l4-3M31 12h5',
    'M6 15a14 10 0 1 0 28 0a14 10 0 1 0-28 0M10 15a10 6 0 1 0 20 0a10 6 0 1 0-20 0M6 15v5q2 9 14 9t14-9v-5M14 25v3m12-3v3M16 5v4m8-4v4',
    'M5 29V3h30v26M9 16a11 11 0 1 0 22 0a11 11 0 1 0-22 0M16 16a4 4 0 1 0 8 0a4 4 0 1 0-8 0M2 29h6m24 0h6',
    ...[9, 12, 15].map((r) => `M${20 - r} 9a${r} 5 0 1 0 ${2 * r} 0a${r} 5 0 1 0 -${2 * r} 0v13q0 5 ${r} 5t${r}-5V9M16 15v9m8-9v9`),
    'M2 9a9 4 0 1 0 18 0a9 4 0 1 0-18 0l3 15q6 4 12 0l3-15M20 13a9 4 0 1 0 18 0a9 4 0 1 0-18 0l3 13q6 4 12 0l3-13M8 14l1 8m17-4 1 6',
    'M20 3v5M4 13q10-1 16-5 6 4 16 5zM4 16h32M20 16v13m-7 0h14',
    'M20 2v3M4 10q10-1 16-5 6 4 16 5zM4 18h32l-16 3zM20 21v8m-7 0h14M7 3l3 3m23-3-3 3',
    'M4 20l12-8 4-4 5 1 11-2zM20 15v13m-7 0h14M8 11L4 8m9 0-2-4m19 11 5 2m-9 1 2 4',
    'M6 4l25 25 3-3L8 2zM21 13L32 2l2 2-11 11M17 18 6 26l3 3 11-10',
    'M7 15a13 13 0 1 0 26 0a13 13 0 1 0-26 0M10 15a10 10 0 1 0 20 0a10 10 0 1 0-20 0M9 23l-4 6m26-6 4 6M19 22v-6h2v6M17 29v-5h6v5z',
    'M4 13c0-7 32-7 32 0s-32 7-32 0v10c0 7 32 7 32 0V13M8 17l6 10 6-9 6 9 6-10M5 2l14 10m16-10-14 10',
    'M11 25l-5-9q0-4 3-2l5 5-3-10q0-3 3-1l4 8-2-11q1-3 3 0l3 10 1-9q1-2 3 0v12l4-4q3-1 2 2l-5 11-11 2zM5 6 2 3m27 5 4-5m-2 8 5-1',
    'M5 8a15 5 0 1 0 30 0a15 5 0 1 0-30 0q-1 9-11 13l5 8H11l5-8Q6 17 5 8M16 21h8M12 13l6 8m8-8-5 8'
  ];

  const KITS = [
    { id: 'acoustic', name: 'Akustik', desc: 'Canlı davul, sıcak bas gitar ve piyano sesleri.', source: 'AVE Yerleşik Web Audio Sentezi', license: 'Yerleşik · Ücretsiz dağıtım' },
    { id: 'electronic', name: 'Elektronik', desc: 'Keskin davul vuruşları, elektronik bas ve parlak synth.', source: 'AVE Yerleşik Web Audio Sentezi', license: 'Yerleşik · Ücretsiz dağıtım' },
    { id: '808', name: '808', desc: 'Uzun derin sub bas, tok 808 vuruşlar ve kısa ziller.', source: 'AVE Yerleşik Web Audio Sentezi', license: 'Yerleşik · Ücretsiz dağıtım' },
    { id: 'lofi', name: 'Lo-fi', desc: 'Yumuşak davul, sıcak Rhodes ve plak dokusu.', source: 'AVE Yerleşik Web Audio Sentezi', license: 'Yerleşik · Ücretsiz dağıtım' },
    { id: 'synthwave', name: 'Synthwave', desc: 'Büyük 80’ler davulları, analog bas ve parlak retro synth.', source: 'AVE Yerleşik Web Audio Sentezi', license: 'Yerleşik · Ücretsiz dağıtım' },
    { id: 'orchestra', name: 'Orkestra', desc: 'Timpani davul, yaylı çello/kontrabas ve sıcak yaylı/arp.', source: 'AVE Yerleşik Web Audio Sentezi', license: 'Yerleşik · Ücretsiz dağıtım' },
    { id: 'chiptune', name: '8-Bit', desc: 'Retro oyun konsolu kare/üçgen dalga davul, bas ve melodi.', source: 'AVE Yerleşik Web Audio Sentezi', license: 'Yerleşik · Ücretsiz dağıtım' },
    { id: 'anadolu', name: 'Anadolu', desc: 'Darbuka/bendir ritmi, sıcak bas ve bağlama/ud mızrap tınısı.', source: 'AVE Yerleşik Web Audio Sentezi', license: 'Yerleşik · Ücretsiz dağıtım' },
    { id: 'phonk', name: 'Phonk', desc: 'Sert Memphis cowbell çan, doygun 808 ve kirli trap davulları.', source: 'AVE Yerleşik Web Audio Sentezi', license: 'Yerleşik · Ücretsiz dağıtım' },
    { id: 'trap-dark', name: 'Trap / Karanlık', desc: 'Derin Spinz 808, karanlık koyu çan ve keskin hi-hat roll.', source: 'AVE Yerleşik Web Audio Sentezi', license: 'Yerleşik · Ücretsiz dağıtım' },
    { id: 'ambient', name: 'Rüya / Ambient', desc: 'Geniş yumuşak pad/yaylı, kristal çan ve sıcak derin bas.', source: 'AVE Yerleşik Web Audio Sentezi', license: 'Yerleşik · Ücretsiz dağıtım' },
    { id: 'acid', name: 'Acid / Tekno', desc: 'Rezonanslı 303 asit bas, sert 909 kick ve keskin synth.', source: 'AVE Yerleşik Web Audio Sentezi', license: 'Yerleşik · Ücretsiz dağıtım' },
    { id: 'jazz-rhodes', name: 'Caz / Rhodes', desc: 'Sıcak elektrik piyano, yumuşak fırça davul ve vibraphone çan.', source: 'AVE Yerleşik Web Audio Sentezi', license: 'Yerleşik · Ücretsiz dağıtım' },
    { id: 'pluck-arp', name: 'Arp / Pluck', desc: 'Kısa mızraplı synth pluck, kalimba çan ve canlı perküsyon.', source: 'AVE Yerleşik Web Audio Sentezi', license: 'Yerleşik · Ücretsiz dağıtım' }
  ];

  const SYNTH_WAVES = ['sine', 'triangle', 'sawtooth', 'square'];
  const SYNTH_FILTERS = ['lowpass', 'bandpass', 'highpass'];

  const SYNTH_PRESETS = [
    {
      id: 'sy_warm_lead', name: 'Sıcak Lead',
      osc1Type: 'sawtooth', osc2Type: 'triangle', osc2Mix: 40, osc2Oct: 0, osc2Detune: 9,
      subMix: 25, noiseMix: 0, fmAmount: 0, fmRatio: 2, pitchDrop: 0,
      filterType: 'lowpass', cutoff: 2800, resonance: 2.2, filterEnv: 35,
      attack: 12, decay: 220, sustain: 65, release: 240, drive: 12, vibrato: 12
    },
    {
      id: 'sy_phonk_bell', name: 'Phonk Çan',
      osc1Type: 'square', osc2Type: 'square', osc2Mix: 45, osc2Oct: 0, osc2Detune: 12,
      subMix: 0, noiseMix: 4, fmAmount: 52, fmRatio: 1.5, pitchDrop: 0,
      filterType: 'bandpass', cutoff: 1900, resonance: 3.5, filterEnv: 20,
      attack: 2, decay: 240, sustain: 8, release: 260, drive: 45, vibrato: 0
    },
    {
      id: 'sy_hard_808', name: 'Sert 808 Sub',
      osc1Type: 'sine', osc2Type: 'triangle', osc2Mix: 22, osc2Oct: 0, osc2Detune: 0,
      subMix: 60, noiseMix: 3, fmAmount: 0, fmRatio: 2, pitchDrop: 78,
      filterType: 'lowpass', cutoff: 520, resonance: 1.6, filterEnv: 32,
      attack: 2, decay: 520, sustain: 32, release: 320, drive: 58, vibrato: 0
    },
    {
      id: 'sy_space_pad', name: 'Uzay Pad',
      osc1Type: 'sawtooth', osc2Type: 'triangle', osc2Mix: 55, osc2Oct: 0, osc2Detune: 16,
      subMix: 20, noiseMix: 6, fmAmount: 0, fmRatio: 2, pitchDrop: 0,
      filterType: 'lowpass', cutoff: 1800, resonance: 1.4, filterEnv: 18,
      attack: 260, decay: 400, sustain: 82, release: 900, drive: 0, vibrato: 35
    },
    {
      id: 'sy_pluck', name: 'Kısa Pluck',
      osc1Type: 'sawtooth', osc2Type: 'square', osc2Mix: 35, osc2Oct: 1, osc2Detune: 5,
      subMix: 10, noiseMix: 2, fmAmount: 0, fmRatio: 2, pitchDrop: 0,
      filterType: 'lowpass', cutoff: 900, resonance: 3.0, filterEnv: 78,
      attack: 2, decay: 140, sustain: 10, release: 150, drive: 8, vibrato: 0
    },
    {
      id: 'sy_acid_303', name: 'Asit 303',
      osc1Type: 'sawtooth', osc2Type: 'sawtooth', osc2Mix: 20, osc2Oct: 0, osc2Detune: 4,
      subMix: 15, noiseMix: 0, fmAmount: 0, fmRatio: 2, pitchDrop: 0,
      filterType: 'lowpass', cutoff: 650, resonance: 12.5, filterEnv: 85,
      attack: 3, decay: 180, sustain: 35, release: 120, drive: 42, vibrato: 0
    },
    {
      id: 'sy_chip_8bit', name: '8-Bit Oyun',
      osc1Type: 'square', osc2Type: 'square', osc2Mix: 45, osc2Oct: 1, osc2Detune: 4,
      subMix: 0, noiseMix: 0, fmAmount: 0, fmRatio: 2, pitchDrop: 0,
      filterType: 'lowpass', cutoff: 4800, resonance: 1.0, filterEnv: 0,
      attack: 2, decay: 90, sustain: 72, release: 70, drive: 0, vibrato: 28
    },
    {
      id: 'sy_crystal_fm', name: 'Kristal FM',
      osc1Type: 'sine', osc2Type: 'sine', osc2Mix: 28, osc2Oct: 1, osc2Detune: 3,
      subMix: 0, noiseMix: 0, fmAmount: 68, fmRatio: 3.5, pitchDrop: 0,
      filterType: 'lowpass', cutoff: 6800, resonance: 1.2, filterEnv: 25,
      attack: 3, decay: 420, sustain: 18, release: 540, drive: 0, vibrato: 14
    }
  ];

  const BUILTIN_FX = [
    { id: 0, slug: 'yanki', name: 'Yankı', group: 'Oda', defaultAmount: 22, version: '1.0.0', source: 'AVE Yerleşik', license: 'Yerleşik', tags: 'oda reverb yanki mekan sicak kisa', tip: 'Sese küçük bir odanın yansımalarını ekler.' },
    { id: 1, slug: 'filtre', name: 'Filtre', group: 'Ton', defaultAmount: 30, version: '1.0.0', source: 'AVE Yerleşik', license: 'Yerleşik', tags: 'boguk sicak alcap geciren lowpass koyu', tip: 'İnce sesleri kısar; ses giderek boğuklaşır.' },
    { id: 2, slug: 'tekrar', name: 'Tekrar', group: 'Ritmik', defaultAmount: 32, version: '1.0.0', source: 'AVE Yerleşik', license: 'Yerleşik', tags: 'delay eko ritmik tekrar yankilanma', tip: 'Sesi tempoya uygun aralıklarla tekrarlar.' },
    { id: 3, slug: 'bas', name: 'Bas', group: 'Ton', defaultAmount: 38, version: '1.0.0', source: 'AVE Yerleşik', license: 'Yerleşik', tags: 'tok kalin derin sub lowshelf eq', tip: 'Kalın ve tok sesleri öne çıkarır.' },
    { id: 4, slug: 'tiz', name: 'Tiz', group: 'Ton', defaultAmount: 35, version: '1.0.0', source: 'AVE Yerleşik', license: 'Yerleşik', tags: 'parlak ince net highshelf eq', tip: 'İnce ve parlak sesleri belirginleştirir.' },
    { id: 5, slug: 'radyo', name: 'Radyo', group: 'Ton', defaultAmount: 42, version: '1.0.0', source: 'AVE Yerleşik', license: 'Yerleşik', tags: 'eski radyo telefon ince bandpass', tip: 'Kalın ve çok ince sesleri keser, eski radyo hissi verir.' },
    { id: 6, slug: 'salon-yankisi', name: 'Salon Yankısı', group: 'Mekân', defaultAmount: 34, version: '1.0.0', source: 'AVE Yerleşik', license: 'Yerleşik', tags: 'uzay salon buyuk genis reverb hall ambient', tip: 'Geniş konser salonu veya uzay hissi veren uzun yankı.' },
    { id: 7, slug: 'sag-sol-tekrar', name: 'Sağ-Sol Tekrar', group: 'Ritmik', defaultAmount: 35, version: '1.0.0', source: 'AVE Yerleşik', license: 'Yerleşik', tags: 'ping pong stereo delay genis sag sol', tip: 'Tekrarlar ritme uyumlu biçimde sol ve sağ hoparlörden gelir.' },
    { id: 8, slug: 'doygunluk', name: 'Doygunluk', group: 'Sertleştirme', defaultAmount: 35, version: '1.0.0', source: 'AVE Yerleşik', license: 'Yerleşik', tags: 'kirli sert distortion overdrive sicak analog', tip: 'Sesi sıcaklaştırır, yükselttikçe sertleştirir.' },
    { id: 9, slug: 'eski-kaset', name: 'Eski Kaset', group: 'Lo-fi', defaultAmount: 40, version: '1.0.0', source: 'AVE Yerleşik', license: 'Yerleşik', tags: 'eski kaset lofi bant bit dusurme nostaljik', tip: 'Bant dalgalanması ve hafif pürüzle eski kaset dokusu verir.' },
    { id: 10, slug: 'chorus', name: 'Chorus', group: 'Hareket', defaultAmount: 36, version: '1.0.0', source: 'AVE Yerleşik', license: 'Yerleşik', tags: 'genis dalgali hareketli stereo yumusak', tip: 'Sese dalgalı, daha geniş ve dolgun bir stereo hareket katar.' },
    { id: 11, slug: 'kompresor', name: 'Kompresör', group: 'Dengeli', defaultAmount: 45, version: '1.0.0', source: 'AVE Yerleşik', license: 'Yerleşik', tags: 'dengeli temiz sikistirma mastering guclu', tip: 'Ani ses sıçramalarını yumuşatır, seviyeyi dengeler.' }
  ];

  const WAM_CANDIDATES = Array.isArray(WAM_CANDIDATES_RAW) ? WAM_CANDIDATES_RAW : [];

  const normTr = (s) =>
    String(s || '')
      .toLocaleLowerCase('tr')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replaceAll('ı', 'i')
      .replaceAll('ş', 's')
      .replaceAll('ğ', 'g')
      .replaceAll('ü', 'u')
      .replaceAll('ö', 'o')
      .replaceAll('ç', 'c');

  const clone = (x) => JSON.parse(JSON.stringify(x));
  const uid = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const slotKey = (bank, pad) => `${bank}:${pad}`;
  const quantizePhase = (ph) => Math.round(ph * 4096) / 4096;

  function createLayer(index = 0, opts = {}) {
    const beats = [4, 8, 16].includes(Number(opts.beats)) ? Number(opts.beats) : 4;
    const kit = opts.kit === null || opts.kit === undefined || opts.kit === '' ? null : Math.max(0, Math.min(KITS.length - 1, Number(opts.kit) | 0));
    const scale = opts.scale === null || opts.scale === undefined || opts.scale === '' ? null : Math.max(0, Math.min(5, Number(opts.scale) | 0));
    const octave = opts.octave === null || opts.octave === undefined || opts.octave === '' ? null : Math.max(-3, Math.min(2, Number(opts.octave) | 0));
    return {
      id: typeof opts.id === 'string' && opts.id ? opts.id : uid('ly'),
      name: typeof opts.name === 'string' && opts.name.trim() ? opts.name.trim().slice(0, 20) : `Katman ${index + 1}`,
      kind: opts.kind === 'audio' ? 'audio' : 'notes',
      beats,
      kit,
      scale,
      octave,
      vol: Math.max(0, Math.min(100, Math.round(opts.vol == null ? 76 : Number(opts.vol)))),
      pan: Math.max(-100, Math.min(100, Math.round(Number(opts.pan) || 0))),
      muted: !!opts.muted,
      bypass: opts.bypass ? 1 : 0,
      snap: Math.max(0, Math.min(2, Number(opts.snap) | 0)),
      rack: Array.isArray(opts.rack) ? clone(opts.rack) : [[0, 12, 1], [1, 0, 1]],
      events: Array.isArray(opts.events) ? clone(opts.events) : [],
      audioClip: opts.audioClip && typeof opts.audioClip === 'object' ? clone(opts.audioClip) : null
    };
  }

  function createEmptyScene(id = 'A', name = null, withStarterDrum = false) {
    const starterEvents = [];
    if (withStarterDrum) {
      // Classic gentle starter groove for first load only
      [0, 7, 10].forEach((s) => starterEvents.push({ t: s, k: 12, b: 0, v: 1 }));
      [4, 12].forEach((s) => starterEvents.push({ t: s, k: 13, b: 0, v: 0.9 }));
      [0, 2, 6, 8, 12, 14].forEach((s) => starterEvents.push({ t: s, k: 8, b: 0, v: 0.72 }));
    }
    return {
      id,
      name: name || id,
      beats: 4,
      layers: [
        createLayer(0, { name: 'Katman 1', vol: 80, rack: [[0, 12, 1], [1, 0, 1]], events: starterEvents }),
        createLayer(1, { name: 'Katman 2', vol: 74, rack: [[0, 0, 1], [1, 10, 1]] }),
        createLayer(2, { name: 'Katman 3', vol: 66, rack: [[0, 22, 1], [1, 6, 1]] }),
        createLayer(3, { name: 'Katman 4', vol: 62, rack: [[0, 10, 1], [1, 0, 1]] })
      ]
    };
  }

  function normalizeSynthPatch(raw, fallbackIdx = 0) {
    const base = SYNTH_PRESETS[fallbackIdx % SYNTH_PRESETS.length] || SYNTH_PRESETS[0];
    const p = raw && typeof raw === 'object' ? raw : {};
    const num = (val, min, max, def) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
    };
    const int = (val, min, max, def) => Math.round(num(val, min, max, def));
    return {
      id: typeof p.id === 'string' && p.id.trim() ? p.id.trim().slice(0, 40) : uid('sy'),
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 24) : base.name,
      osc1Type: SYNTH_WAVES.includes(p.osc1Type) ? p.osc1Type : base.osc1Type,
      osc2Type: SYNTH_WAVES.includes(p.osc2Type) ? p.osc2Type : base.osc2Type,
      osc2Mix: int(p.osc2Mix, 0, 100, base.osc2Mix),
      osc2Oct: int(p.osc2Oct, -2, 2, base.osc2Oct),
      osc2Detune: int(p.osc2Detune, -50, 50, base.osc2Detune),
      subMix: int(p.subMix, 0, 100, base.subMix),
      noiseMix: int(p.noiseMix, 0, 100, base.noiseMix),
      fmAmount: int(p.fmAmount, 0, 100, base.fmAmount),
      fmRatio: Math.round(num(p.fmRatio, 0.5, 8, base.fmRatio) * 100) / 100,
      pitchDrop: int(p.pitchDrop, 0, 100, base.pitchDrop),
      filterType: SYNTH_FILTERS.includes(p.filterType) ? p.filterType : base.filterType,
      cutoff: int(p.cutoff, 120, 16000, base.cutoff),
      resonance: Math.round(num(p.resonance, 0.5, 18, base.resonance) * 10) / 10,
      filterEnv: int(p.filterEnv, -100, 100, base.filterEnv),
      attack: int(p.attack, 1, 600, base.attack),
      decay: int(p.decay, 20, 1500, base.decay),
      sustain: int(p.sustain, 0, 100, base.sustain),
      release: int(p.release, 20, 1800, base.release),
      drive: int(p.drive, 0, 100, base.drive),
      vibrato: int(p.vibrato, 0, 100, base.vibrato)
    };
  }

  function getSynthPatch(doc, patchId) {
    const list = Array.isArray(doc?.synthPatches) && doc.synthPatches.length ? doc.synthPatches : SYNTH_PRESETS;
    const id = patchId || doc?.activeSynthId;
    if (id) {
      const found = list.find((p) => p && p.id === id);
      if (found) return found;
    }
    return list[0] || SYNTH_PRESETS[0];
  }

  function createDoc(name, withStarter = false) {
    return {
      id: uid('doc'),
      name,
      closed: false,
      bpm: 96,
      kit: 0,
      soundBank: 0, // Left sound palette (0=Davul..6=Synth), decoupled from active layer
      active: 0,    // Selected layer index in scene.layers[]
      selected: withStarter ? 12 : -1,
      currentScene: 0,
      scenes: [createEmptyScene('A', 'A', withStarter)],
      masterRack: [],
      masterBypass: 0,
      clips: {},
      synthPatches: clone(SYNTH_PRESETS),
      activeSynthId: SYNTH_PRESETS[0].id,
      perfTake: null,
      perfArchive: [],
      scale: 0,
      octave: 0,
      chordMode: false,
      sustainMode: false,
      arrangement: [0],
      guideDismissed: false,
      last: null,
      updatedAt: Date.now()
    };
  }

  function bankNames(bankIndex) {
    return [DRUMS, NOTES, NOTES, LOOPS, NOTES, NOTES, NOTES][bankIndex] || DRUMS;
  }

  function normalizeEvent(ev, maxSteps = 16, defaultBank = 0) {
    const maxBank = BANKS.length - 1;
    if (typeof ev === 'number') {
      const k = ev % 16;
      const t = (Math.floor(ev / 16) / 4096) % maxSteps;
      return { t: quantizePhase(t), k, b: Math.max(0, Math.min(maxBank, defaultBank | 0)), v: 1 };
    }
    const k = Math.max(0, Math.min(15, Number(ev.k) | 0));
    const b = Math.max(0, Math.min(maxBank, Number(ev.b ?? defaultBank) | 0));
    let t = Number(ev.t) || 0;
    t = ((t % maxSteps) + maxSteps) % maxSteps;
    const v = Math.max(0.1, Math.min(1, ev.v == null ? 1 : Number(ev.v)));
    const d = ev.d != null && Number.isFinite(Number(ev.d))
      ? Math.max(0.25, Math.min(maxSteps, Math.round(Number(ev.d) * 4) / 4))
      : null;
    const out = d != null ? { t: quantizePhase(t), k, b, v, d } : { t: quantizePhase(t), k, b, v };
    if (typeof ev.sy === 'string' && ev.sy) out.sy = ev.sy.slice(0, 40);
    return out;
  }

  function normalizeRack(rawRack) {
    const r = Array.isArray(rawRack) ? rawRack : [];
    return r
      .filter((it) => Array.isArray(it) && it.length >= 3 && Number(it[0]) >= 0 && Number(it[0]) < BUILTIN_FX.length)
      .map((it) => [Number(it[0]) | 0, Math.max(0, Math.min(100, Math.round(Number(it[1]) || 0))), it[2] ? 1 : 0]);
  }

  function normalizeDoc(raw) {
    if (!raw || typeof raw !== 'object') return createDoc('İlk denemem', false);
    const doc = clone(raw);
    doc.id = typeof doc.id === 'string' && doc.id ? doc.id : uid('doc');
    doc.name = typeof doc.name === 'string' && doc.name.trim() ? doc.name.trim().slice(0, 24) : 'Çalışma';
    doc.closed = !!doc.closed;
    doc.bpm = Math.max(50, Math.min(200, Math.round(Number(doc.bpm) || 96)));
    doc.kit = Math.max(0, Math.min(KITS.length - 1, Number(doc.kit) | 0));
    doc.soundBank = Math.max(0, Math.min(BANKS.length - 1, Number(raw.soundBank ?? raw.active) | 0));
    doc.selected = Math.max(-1, Math.min(15, Number(doc.selected)));
    if (!Number.isFinite(doc.selected)) doc.selected = -1;
    if (!Array.isArray(doc.scenes) || !doc.scenes.length) {
      doc.scenes = [createEmptyScene('A', 'A', false)];
    }
    doc.scenes = doc.scenes.slice(0, 6).map((sc, idx) => {
      const beats = [4, 8, 16].includes(Number(sc.beats)) ? Number(sc.beats) : 4;
      let layers = [];
      if (Array.isArray(sc.layers) && sc.layers.length > 0) {
        layers = sc.layers.slice(0, 24).map((ly, li) => {
          const lb = [4, 8, 16].includes(Number(ly?.beats)) ? Number(ly.beats) : beats;
          const evs = Array.isArray(ly?.events) ? ly.events.map((ev) => normalizeEvent(ev, lb * 4, 0)) : [];
          return createLayer(li, {
            id: ly?.id,
            name: ly?.name || `Katman ${li + 1}`,
            kind: ly?.kind === 'audio' ? 'audio' : 'notes',
            beats: lb,
            kit: ly?.kit,
            scale: ly?.scale,
            octave: ly?.octave,
            vol: ly?.vol,
            pan: ly?.pan,
            muted: !!ly?.muted,
            bypass: !!ly?.bypass,
            snap: ly?.snap,
            rack: normalizeRack(ly?.rack),
            events: evs,
            audioClip: ly?.audioClip || null
          });
        });
      } else {
        // Migrate legacy fixed 4-bank scene into 4 decoupled layers
        layers = [0, 1, 2, 3].map((j) => {
          const lb = [4, 8, 16].includes(Number(sc.layerBeats?.[j])) ? Number(sc.layerBeats[j]) : beats;
          const list = Array.isArray(sc.events?.[j]) ? sc.events[j] : [];
          const vol = Array.isArray(sc.settings?.[j]) ? Number(sc.settings[j][0]) : [80, 74, 66, 62][j];
          return createLayer(j, {
            name: `Katman ${j + 1}`,
            kind: 'notes',
            beats: lb,
            kit: sc.layerKit?.[j] ?? null,
            scale: null,
            octave: null,
            vol: Number.isFinite(vol) ? vol : 75,
            pan: 0,
            muted: !!sc.muted?.[j],
            bypass: !!sc.bypass?.[j],
            snap: sc.snap?.[j] ?? 0,
            rack: normalizeRack(sc.rack?.[j]),
            events: list.map((ev) => normalizeEvent(ev, lb * 4, j))
          });
        });
      }
      return {
        id: typeof sc.id === 'string' && sc.id ? sc.id : SCENE_LETTERS[idx] || String(idx + 1),
        name: typeof sc.name === 'string' && sc.name.trim() ? sc.name.trim().slice(0, 12) : (SCENE_LETTERS[idx] || String(idx + 1)),
        beats,
        layers
      };
    });
    doc.currentScene = Math.max(0, Math.min(doc.scenes.length - 1, Number(doc.currentScene) | 0));
    const curLayersLen = doc.scenes[doc.currentScene].layers.length;
    doc.active = Math.max(0, Math.min(curLayersLen - 1, Number(doc.active) | 0));
    doc.masterRack = normalizeRack(doc.masterRack);
    doc.masterBypass = doc.masterBypass ? 1 : 0;
    doc.clips = doc.clips && typeof doc.clips === 'object' ? doc.clips : {};
    doc.synthPatches = Array.isArray(doc.synthPatches) && doc.synthPatches.length
      ? doc.synthPatches.slice(0, 32).map((p, i) => normalizeSynthPatch(p, i))
      : clone(SYNTH_PRESETS);
    doc.activeSynthId = doc.synthPatches.some((p) => p.id === doc.activeSynthId)
      ? doc.activeSynthId
      : doc.synthPatches[0].id;
    doc.perfTake = doc.perfTake && typeof doc.perfTake === 'object' && Array.isArray(doc.perfTake.events) ? doc.perfTake : null;
    doc.perfArchive = Array.isArray(doc.perfArchive)
      ? doc.perfArchive.filter((p) => p && Array.isArray(p.events)).slice(0, 20)
      : [];
    doc.scale = Math.max(0, Math.min(5, Number(doc.scale) | 0));
    doc.octave = Math.max(-3, Math.min(2, Number(raw.octave) | 0));
    doc.chordMode = !!doc.chordMode;
    doc.sustainMode = !!doc.sustainMode;
    doc.arrangement = Array.isArray(doc.arrangement) && doc.arrangement.length > 0
      ? doc.arrangement
          .map((i) => Number(i) | 0)
          .filter((i) => i >= 0 && i < doc.scenes.length)
          .slice(0, 16)
      : [doc.currentScene];
    if (!doc.arrangement.length) doc.arrangement = [doc.currentScene];
    doc.guideDismissed = !!doc.guideDismissed;
    doc.last = null; // undo stack starts fresh on reload
    doc.updatedAt = Number(doc.updatedAt) || Date.now();
    return doc;
  }

  function eventOffsetSteps(ev, maxSteps) {
    const nearest = Math.round(ev.t) % maxSteps;
    let d = ev.t - Math.round(ev.t);
    if (d > maxSteps / 2) d -= maxSteps;
    if (d < -maxSteps / 2) d += maxSteps;
    return { d, nearest };
  }

  function placedStep(ev, snapMode, maxSteps) {
    const { d } = eventOffsetSteps(ev, maxSteps);
    const p = ev.t - d * (snapMode / 2);
    return ((p % maxSteps) + maxSteps) % maxSteps;
  }

  return {
    BANKS, KEYS, SCENE_LETTERS, DRUMS, DRUM_DETAILS, LOOPS, NOTES, PICS,
    KITS, BUILTIN_FX, WAM_CANDIDATES, SYNTH_PRESETS, SYNTH_WAVES, SYNTH_FILTERS,
    normTr, clone, uid, slotKey, quantizePhase,
    createLayer, createEmptyScene, createDoc, bankNames, normalizeEvent, normalizeDoc,
    normalizeSynthPatch, getSynthPatch,
    eventOffsetSteps, placedStep
  };
})();
