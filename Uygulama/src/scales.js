/* Beginner-friendly Turkish mood/scale presets & one-key chord voicing */
const SCALES = (() => {
  const NOTE_NAMES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];

  const LIST = [
    { id: 'minor-pent', name: 'Duygusal (Minör Pentatonik)', desc: 'Yanlış nota basmak imkânsız; hüzünlü ve modern.', intervals: [0, 3, 5, 7, 10] },
    { id: 'major-pent', name: 'Neşeli (Majör Pentatonik)', desc: 'Parlak, pozitif ve kolay uyumlu melodiler.', intervals: [0, 2, 4, 7, 9] },
    { id: 'nat-minor', name: 'Gece / Gizemli (Doğal Minör)', desc: 'Derin, sinematik ve gece havası.', intervals: [0, 2, 3, 5, 7, 8, 10] },
    { id: 'dorian', name: 'Lo-fi / Sıcak (Dorian)', desc: 'Rahatlatıcı, yumuşak caz ve lo-fi dokusu.', intervals: [0, 2, 3, 5, 7, 9, 10] },
    { id: 'hicaz', name: 'Hicaz / Doğu', desc: 'Sıcak ve karakteristik doğu melodileri.', intervals: [0, 1, 4, 5, 7, 8, 10] },
    { id: 'chromatic', name: 'Serbest (Tüm notalar)', desc: 'Müzik yardımı kapalı; tüm yarım tonlar açık.', intervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }
  ];

  function midiForDegree(scaleIndex, bankIndex, degree, octaveShift = 0) {
    const sc = LIST[scaleIndex] || LIST[0];
    const ints = sc.intervals;
    const len = ints.length;
    const isBass = bankIndex === 1 || bankIndex === 5; // 1=Bas, 5=808
    const baseMidi = isBass ? 36 : 60; // C2 for Bas/808, C4 for Melodi/Çan/Synth
    const oct = Math.floor(degree / len);
    const idx = ((degree % len) + len) % len;
    const shift = Math.max(-3, Math.min(2, Number(octaveShift) | 0));
    const midi = baseMidi + (oct + shift) * 12 + ints[idx];
    const maxMidi = bankIndex === 5 ? 60 : bankIndex === 1 ? 64 : 96;
    return Math.max(18, Math.min(maxMidi, midi));
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function getFreq(scaleIndex, bankIndex, padIndex, octaveShift = 0) {
    const midi = midiForDegree(scaleIndex, bankIndex, Math.max(0, Math.min(15, padIndex | 0)), octaveShift);
    return midiToFreq(midi);
  }

  function getChordFreqs(scaleIndex, bankIndex, padIndex, octaveShift = 0) {
    const deg = Math.max(0, Math.min(15, padIndex | 0));
    const sc = LIST[scaleIndex] || LIST[0];
    if (sc.id === 'chromatic') {
      // Minor triad for free chromatic mode
      const root = midiForDegree(scaleIndex, bankIndex, deg, octaveShift);
      return [midiToFreq(root), midiToFreq(root + 3), midiToFreq(root + 7)];
    }
    const d0 = midiForDegree(scaleIndex, bankIndex, deg, octaveShift);
    const d1 = midiForDegree(scaleIndex, bankIndex, deg + 2, octaveShift);
    const d2 = midiForDegree(scaleIndex, bankIndex, deg + 4, octaveShift);
    return [midiToFreq(d0), midiToFreq(d1), midiToFreq(d2)];
  }

  function getPadLabel(scaleIndex, bankIndex, padIndex, octaveShift = 0) {
    const shift = Math.max(-3, Math.min(2, Number(octaveShift) | 0));
    const midi = midiForDegree(scaleIndex, bankIndex, Math.max(0, Math.min(15, padIndex | 0)), shift);
    const pc = midi % 12;
    const baseOct = (bankIndex === 1 || bankIndex === 5) ? 2 : 4;
    const absOct = Math.floor(midi / 12) - 1;
    const relOct = absOct - baseOct;
    const name = NOTE_NAMES[pc];
    const star = pc === 0 ? ' ★' : '';
    if (shift !== 0) return `${name}${absOct}${star}`;
    const suffix = relOct > 0 ? '+'.repeat(Math.min(2, relOct)) : '';
    return `${name}${suffix}${star}`;
  }

  return { LIST, getFreq, getChordFreqs, getPadLabel, midiForDegree, midiToFreq };
})();
