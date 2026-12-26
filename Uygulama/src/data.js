/* Core constants, Turkish catalog metadata, and project/scene schema helpers */
const DATA = (() => {
  const BANKS = ['Davul', 'Bas', 'Melodi', 'Looplar'];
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
    { id: 'anadolu', name: 'Anadolu', desc: 'Darbuka/bendir ritmi, sıcak bas ve bağlama/ud mızrap tınısı.', source: 'AVE Yerleşik Web Audio Sentezi', license: 'Yerleşik · Ücretsiz dağıtım' }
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

  function createEmptyScene(id = 'A', name = null, withStarterDrum = false) {
    const events = [[], [], [], []];
    if (withStarterDrum) {
      // Classic gentle starter groove for first load only
      [0, 7, 10].forEach((s) => events[0].push({ t: s, k: 12, v: 1 }));
      [4, 12].forEach((s) => events[0].push({ t: s, k: 13, v: 0.9 }));
      [0, 2, 6, 8, 12, 14].forEach((s) => events[0].push({ t: s, k: 8, v: 0.72 }));
    }
    return {
      id,
      name: name || id,
      beats: 4,
      layerBeats: [4, 4, 4, 4],
      layerKit: [null, null, null, null],
      events,
      settings: [[80, 12, 0], [74, 0, 10], [66, 22, 6], [62, 10, 0]],
      muted: [false, false, false, false],
      rack: [
        [[0, 12, 1], [1, 0, 1]],
        [[0, 0, 1], [1, 10, 1]],
        [[0, 22, 1], [1, 6, 1]],
        [[0, 10, 1], [1, 0, 1]]
      ],
      bypass: [0, 0, 0, 0],
      snap: [0, 0, 0, 0]
    };
  }

  function createDoc(name, withStarter = false) {
    return {
      id: uid('doc'),
      name,
      closed: false,
      bpm: 96,
      kit: 0,
      active: 0,
      selected: withStarter ? 12 : -1,
      currentScene: 0,
      scenes: [createEmptyScene('A', 'A', withStarter)],
      masterRack: [],
      masterBypass: 0,
      clips: {},
      perfTake: null,
      scale: 0,
      chordMode: false,
      sustainMode: false,
      arrangement: [0],
      guideDismissed: false,
      last: null,
      updatedAt: Date.now()
    };
  }

  function bankNames(bankIndex) {
    return [DRUMS, NOTES, NOTES, LOOPS][bankIndex] || DRUMS;
  }

  function normalizeEvent(ev, maxSteps = 16) {
    if (typeof ev === 'number') {
      const k = ev % 16;
      const t = (Math.floor(ev / 16) / 4096) % maxSteps;
      return { t: quantizePhase(t), k, v: 1 };
    }
    const k = Math.max(0, Math.min(15, Number(ev.k) | 0));
    let t = Number(ev.t) || 0;
    t = ((t % maxSteps) + maxSteps) % maxSteps;
    const v = Math.max(0.1, Math.min(1, ev.v == null ? 1 : Number(ev.v)));
    const d = ev.d != null && Number.isFinite(Number(ev.d))
      ? Math.max(0.25, Math.min(maxSteps, Math.round(Number(ev.d) * 4) / 4))
      : null;
    return d != null ? { t: quantizePhase(t), k, v, d } : { t: quantizePhase(t), k, v };
  }

  function normalizeDoc(raw) {
    if (!raw || typeof raw !== 'object') return createDoc('İlk denemem', false);
    const doc = clone(raw);
    doc.id = typeof doc.id === 'string' && doc.id ? doc.id : uid('doc');
    doc.name = typeof doc.name === 'string' && doc.name.trim() ? doc.name.trim().slice(0, 24) : 'Çalışma';
    doc.closed = !!doc.closed;
    doc.bpm = Math.max(50, Math.min(200, Math.round(Number(doc.bpm) || 96)));
    doc.kit = Math.max(0, Math.min(KITS.length - 1, Number(doc.kit) | 0));
    doc.active = Math.max(0, Math.min(3, Number(doc.active) | 0));
    doc.selected = Math.max(-1, Math.min(15, Number(doc.selected)));
    if (!Number.isFinite(doc.selected)) doc.selected = -1;
    if (!Array.isArray(doc.scenes) || !doc.scenes.length) {
      doc.scenes = [createEmptyScene('A', 'A', false)];
    }
    doc.scenes = doc.scenes.slice(0, 6).map((sc, idx) => {
      const beats = [4, 8, 16].includes(Number(sc.beats)) ? Number(sc.beats) : 4;
      const layerBeats = Array.isArray(sc.layerBeats) && sc.layerBeats.length === 4
        ? sc.layerBeats.map((b) => ([4, 8, 16].includes(Number(b)) ? Number(b) : beats))
        : [beats, beats, beats, beats];
      const layerKit = Array.isArray(sc.layerKit) && sc.layerKit.length === 4
        ? sc.layerKit.map((k) => (k === null || k === undefined || k === '' ? null : Math.max(0, Math.min(KITS.length - 1, Number(k) | 0))))
        : [null, null, null, null];
      const events = [0, 1, 2, 3].map((j) => {
        const list = Array.isArray(sc.events?.[j]) ? sc.events[j] : [];
        return list.map((ev) => normalizeEvent(ev, layerBeats[j] * 4));
      });
      const settings = [0, 1, 2, 3].map((j) => {
        const r = Array.isArray(sc.settings?.[j]) ? sc.settings[j] : [75, 0, 0];
        return [0, 1, 2].map((c) => Math.max(0, Math.min(100, Math.round(Number(r[c]) || 0))));
      });
      const muted = [0, 1, 2, 3].map((j) => !!sc.muted?.[j]);
      const rack = [0, 1, 2, 3].map((j) => {
        const r = Array.isArray(sc.rack?.[j]) ? sc.rack[j] : [];
        return r
          .filter((it) => Array.isArray(it) && it.length >= 3 && Number(it[0]) >= 0 && Number(it[0]) < BUILTIN_FX.length)
          .map((it) => [Number(it[0]) | 0, Math.max(0, Math.min(100, Math.round(Number(it[1]) || 0))), it[2] ? 1 : 0]);
      });
      const bypass = [0, 1, 2, 3].map((j) => (sc.bypass?.[j] ? 1 : 0));
      const snap = [0, 1, 2, 3].map((j) => Math.max(0, Math.min(2, Number(sc.snap?.[j]) | 0)));
      return {
        id: typeof sc.id === 'string' && sc.id ? sc.id : SCENE_LETTERS[idx] || String(idx + 1),
        name: typeof sc.name === 'string' && sc.name.trim() ? sc.name.trim().slice(0, 12) : (SCENE_LETTERS[idx] || String(idx + 1)),
        beats,
        layerBeats,
        layerKit,
        events,
        settings,
        muted,
        rack,
        bypass,
        snap
      };
    });
    doc.currentScene = Math.max(0, Math.min(doc.scenes.length - 1, Number(doc.currentScene) | 0));
    doc.masterRack = Array.isArray(doc.masterRack)
      ? doc.masterRack
          .filter((it) => Array.isArray(it) && it.length >= 3 && Number(it[0]) >= 0 && Number(it[0]) < BUILTIN_FX.length)
          .map((it) => [Number(it[0]) | 0, Math.max(0, Math.min(100, Math.round(Number(it[1]) || 0))), it[2] ? 1 : 0])
      : [];
    doc.masterBypass = doc.masterBypass ? 1 : 0;
    doc.clips = doc.clips && typeof doc.clips === 'object' ? doc.clips : {};
    doc.perfTake = doc.perfTake && typeof doc.perfTake === 'object' && Array.isArray(doc.perfTake.events) ? doc.perfTake : null;
    doc.scale = Math.max(0, Math.min(5, Number(doc.scale) | 0));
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
    KITS, BUILTIN_FX, WAM_CANDIDATES,
    normTr, clone, uid, slotKey, quantizePhase,
    createEmptyScene, createDoc, bankNames, normalizeEvent, normalizeDoc,
    eventOffsetSteps, placedStep
  };
})();
