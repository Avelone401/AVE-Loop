const { chromium } = require('playwright');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const serbestUrl = pathToFileURL(path.join(root, 'AVE-Loop-Serbest.html')).href;
const v3Url = pathToFileURL(path.join(root, 'AVE-Loop-V3-Studyo.html')).href;
const BRAVE = 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe';

function makeWavFixture(freq = 440, seconds = 0.8, sampleRate = 16000) {
  const n = Math.floor(seconds * sampleRate);
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(n * 2 + 36, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sampleRate, 24); b.writeUInt32LE(sampleRate * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.floor(Math.sin((2 * Math.PI * freq * i) / sampleRate) * 20000), 44 + i * 2);
  return { name: 'QA-ornek.wav', mimeType: 'audio/wav', buffer: b };
}

function inspectWavBuffer(buf) {
  assert(buf.length > 44, `WAV too small: ${buf.length}`);
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.toString('ascii', 8, 12), 'WAVE');
  const dataOff = buf.indexOf('data', 12);
  assert(dataOff > 0, 'Missing data chunk');
  const dataSize = buf.readUInt32LE(dataOff + 4);
  let maxAbs = 0;
  for (let i = dataOff + 8; i < Math.min(buf.length - 1, dataOff + 8 + dataSize); i += 2) {
    const s = Math.abs(buf.readInt16LE(i));
    if (s > maxAbs) maxAbs = s;
  }
  return { maxAbs, dataSize };
}

async function readDownloadBuffer(dl) {
  const stream = await dl.createReadStream();
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return Buffer.concat(chunks);
}

async function getRms(page) {
  return page.evaluate(() => {
    const a = window.__aveTap;
    if (!a) return 0;
    const arr = new Float32Array(a.fftSize);
    a.getFloatTimeDomainData(arr);
    return Math.sqrt(arr.reduce((s, x) => s + x * x, 0) / arr.length);
  });
}

(async () => {
  const br = await chromium.launch({
    executablePath: BRAVE,
    headless: true,
    args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required']
  });
  try {
    const ctx = await br.newContext({ viewport: { width: 1180, height: 900 }, offline: true, acceptDownloads: true });
    const p = await ctx.newPage();
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    p.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));

    await p.addInitScript(() => {
      const origConnect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (...args) {
        if (args[0] instanceof AudioDestinationNode && this.context && !window.__aveTap) {
          window.__aveTap = this.context.createAnalyser();
          window.__aveTap.fftSize = 1024;
          origConnect.call(this, window.__aveTap);
        }
        return origConnect.apply(this, args);
      };
    });

    await p.goto(serbestUrl);

    // === S1: Default TetOS theme, zero grid elements, empty start, dark contrast ===
    assert.equal(await p.locator('#s-look').inputValue(), 'tetos');
    assert.equal(await p.locator('#ave-serbest').getAttribute('data-look'), 'tetos');
    assert.equal(await p.locator('.a-step, .step-cell').count(), 0, 'Serbest must have zero grid/step elements');
    assert.equal(await p.locator('#s-play').isDisabled(), true, 'Recording must start empty');

    await p.locator('#s-look').selectOption('dark');
    const lum = (s) => s.match(/[0-9]+/g).map((x) => Number(x) / 255)
      .reduce((l, c, i) => l + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), 0);
    await p.locator('#s-chord').click();
    await p.locator('#s-rec').click();
    for (const hex of ['#000000', '#ffffff', '#0000ff', '#777777', '#ff0450', '#ffbb55']) {
      await p.locator('#s-tone').evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, hex);
      const colors = await p.locator('#s-rec').evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]);
      const a = lum(colors[0]), b = lum(colors[1]);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert(ratio >= 4.5, `Rec contrast fail for ${hex}: ${ratio.toFixed(2)}`);
      const acColors = await p.locator('#s-chord').evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]);
      const aa = lum(acColors[0]), bb = lum(acColors[1]);
      const acRatio = (Math.max(aa, bb) + 0.05) / (Math.min(aa, bb) + 0.05);
      assert(acRatio >= 4.5, `Accent contrast fail for ${hex}: ${acRatio.toFixed(2)}`);
    }
    await p.locator('#s-rec').click();
    await p.locator('#s-chord').click();
    await p.locator('#s-default-tone').click();
    await p.locator('#s-look').selectOption('tetos');
    console.log('PASS S1: default TetOS, zero grid, empty start, WCAG >= 4.5:1 across 6 extreme colors');

    // === S2: 28-key wide keyboard & 16-pad switch; all 8 kits & 4 groups produce audio ===
    assert.equal(await p.locator('.s-key').count(), 28, 'Wide keyboard must have 28 keys');
    await p.locator('#s-mode-pad').click();
    assert.equal(await p.locator('.s-key').count(), 16, 'Pad mode must have 16 pads');
    await p.locator('#s-mode-wide').click();
    for (let k = 0; k < 8; k++) {
      await p.locator('#s-kit').selectOption(String(k));
      await p.locator('.s-key').nth(0).click();
      let rms = 0;
      for (let t = 0; t < 6 && rms <= 0.0005; t++) { await p.waitForTimeout(80); rms = await getRms(p); }
      assert(rms > 0.0005, `Silent kit=${k} (rms=${rms})`);
    }
    for (const bk of ['1', '0', '3', '2']) {
      await p.locator(`.s-bank[data-bank="${bk}"]`).click();
      await p.locator('.s-key').nth(bk === '0' ? 12 : 0).click();
      await p.waitForTimeout(100);
      assert((await getRms(p)) > 0.0005, `Silent bank=${bk}`);
    }
    console.log('PASS S2: 28-key & 16-pad modes + all 8 kits + all 4 banks audible');

    // === S3: Scales, octave shift, chord mode, opt-in Uzun tut ===
    await p.locator('#s-scale').selectOption('4'); // Hicaz
    assert((await p.locator('.s-key').nth(1).innerText()).includes('Re♭') || (await p.locator('.s-key').nth(1).innerText()).includes('Do♯'));
    await p.locator('#s-oct-up').click();
    assert.equal(await p.locator('#s-oct-out').innerText(), 'Okt +1');
    await p.locator('#s-oct-down').click();
    assert.equal(await p.locator('#s-sustain').getAttribute('aria-pressed'), 'false');
    await p.locator('#s-sustain').click();
    await p.keyboard.down('q');
    await p.waitForTimeout(420);
    const susRms = await getRms(p);
    await p.keyboard.up('q');
    assert(susRms > 0.001, `Uzun tut sustain silent: ${susRms}`);
    await p.locator('#s-sustain').click();
    console.log(`PASS S3: Hicaz scale, octave shift, opt-in Uzun tut sustain (rms=${susRms.toFixed(4)})`);

    // === S4: Gridless free record -> overdub -> undo -> WAV export ===
    await p.locator('#s-rec').click();
    await p.keyboard.press('q'); await p.waitForTimeout(180);
    await p.keyboard.press('w'); await p.waitForTimeout(180);
    await p.keyboard.press('e'); await p.waitForTimeout(150);
    await p.locator('#s-rec').click();
    assert((await p.locator('#s-rec-info').innerText()).includes('1 kayıt'));

    await p.locator('#s-overdub').click();
    await p.keyboard.press('a'); await p.waitForTimeout(180);
    await p.keyboard.press('s'); await p.waitForTimeout(150);
    await p.locator('#s-overdub').click();
    assert((await p.locator('#s-rec-info').innerText()).includes('2 kayıt'));

    await p.locator('#s-undo').click();
    assert((await p.locator('#s-rec-info').innerText()).includes('1 kayıt'));

    await p.locator('#s-wav').click();
    await p.locator('#s-wav-dl:not([hidden])').waitFor({ timeout: 10000 });
    const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#s-wav-dl').click()]);
    const wav = inspectWavBuffer(await readDownloadBuffer(dl));
    assert(wav.maxAbs > 100, `Serbest WAV silent: maxAbs=${wav.maxAbs}`);
    console.log(`PASS S4: free record, overdub, undo, WAV export (maxAbs=${wav.maxAbs})`);

    // === S5: Custom sample pitch-spread across keyboard ===
    await p.locator('#s-sample-file').setInputFiles(makeWavFixture(440, 0.8));
    await p.locator('#s-sample-clear:not([hidden])').waitFor();
    await p.locator('.s-key').nth(0).click();
    await p.waitForTimeout(120);
    const sampRms = await getRms(p);
    assert(sampRms > 0.0005, `Custom pitched sample silent: ${sampRms}`);
    await p.locator('#s-sample-clear').click();
    console.log(`PASS S5: custom sample spread across keys (rms=${sampRms.toFixed(4)})`);

    // === S6: Oscilloscope drawn, 320-1200px zero overflow, 0 errors ===
    const scopeDrawn = await p.locator('#s-scope').evaluate((c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let nonBg = 0;
      for (let i = 0; i < d.length; i += 40) if (d[i] !== d[0] || d[i + 1] !== d[1] || d[i + 2] !== d[2]) nonBg++;
      return nonBg;
    });
    assert(scopeDrawn > 5, 'Scope canvas appears blank');

    for (const w of [1200, 1024, 820, 675, 560, 420, 360, 320]) {
      await p.setViewportSize({ width: w, height: 1200 });
      const ov = await p.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
      assert(ov.scroll <= ov.client + 1, `Horizontal overflow at ${w}px: ${ov.scroll} > ${ov.client}`);
    }

    // === S7: Per-key multi-layer sounds (808 Kick + Anadolu Çan stacked on key 0) ===
    await p.locator('#s-edit-key-btn').click();
    await p.locator('#s-key-panel').waitFor({ state: 'visible' });
    const l0 = p.locator('.sk-layer-card').nth(0);
    await l0.locator('select').nth(0).selectOption('drum');
    await l0.locator('select').nth(1).selectOption('12'); // Kick
    await l0.locator('select').nth(2).selectOption('2'); // 808
    await p.locator('#sk-add-layer').click();
    const l1 = p.locator('.sk-layer-card').nth(1);
    await l1.locator('select').nth(0).selectOption('drum');
    await l1.locator('select').nth(1).selectOption('0'); // Çan
    await l1.locator('select').nth(2).selectOption('7'); // Anadolu
    assert((await p.locator('.s-key').nth(0).innerText()).includes('2K'), 'Key 0 must show 2K multi-layer badge');
    await p.locator('.s-key').nth(0).click();
    await p.waitForTimeout(120);
    assert((await getRms(p)) > 0.0005, 'Multi-layer key must produce audio');
    console.log('PASS S7: per-key multi-layer sounds (808 Kick + Anadolu Çan, 2K badge)');

    // === S8: Independent per-layer FX & dry bypass + IndexedDB persistence ===
    await l0.locator('.sk-fx-list select').selectOption('1'); // Filtre on layer 0
    await p.locator('.s-key').nth(1).click({ button: 'right' });
    const k1l0 = p.locator('.sk-layer-card').nth(0);
    await k1l0.locator('input[type="checkbox"]').uncheck(); // disable sendMasterFx on key 1
    assert((await p.locator('.s-key').nth(0).innerText()).includes('FX'));
    assert((await p.locator('.s-key').nth(1).innerText()).includes('FX'));
    await p.waitForTimeout(450); // wait for debounced IDB save
    await p.reload();
    await p.locator('.s-key').nth(0).waitFor();
    await p.waitForTimeout(300); // wait for async IDB restore
    assert((await p.locator('.s-key').nth(0).innerText()).includes('2K'), '2K multi-layer must persist across reload');
    assert((await p.locator('.s-key').nth(1).innerText()).includes('FX'), 'FX dry flag must persist across reload');
    console.log('PASS S8: independent per-layer FX + sendMasterFx bypass persisted in IndexedDB');

    // === S9: Custom grid (5x2 = 10 keys) + Left-click modes (Edit, Delete/Empty, Swap) ===
    await p.locator('#s-grid-cols').selectOption('5');
    await p.locator('#s-grid-rows').selectOption('2');
    assert.equal(await p.locator('.s-key').count(), 10, 'Grid 5x2 must render 10 keys');

    await p.locator('#s-click-mode button[data-cmode="edit"]').click();
    await p.locator('.s-key').nth(0).click();
    await p.locator('#s-key-panel').waitFor({ state: 'visible' });
    await p.locator('#sk-label').fill('Sert Kick');
    await p.locator('#sk-color').selectOption('red');
    assert.equal(await p.locator('.s-key').nth(0).getAttribute('data-color'), 'red');

    await p.locator('#s-click-mode button[data-cmode="delete"]').click();
    await p.locator('.s-key').nth(3).click();
    assert(await p.locator('.s-key').nth(3).evaluate((el) => el.classList.contains('empty-slot')), 'Delete click must empty slot');

    await p.locator('#s-click-mode button[data-cmode="swap"]').click();
    await p.locator('.s-key').nth(0).click();
    await p.locator('.s-key').nth(1).click();
    assert((await p.locator('.s-key').nth(1).innerText()).includes('Sert Kick'), 'Swap must move Sert Kick to key 1');
    await p.locator('#s-click-mode button[data-cmode="play"]').click();
    console.log('PASS S9: custom 5x2 grid + left-click Edit / Delete-Empty / Swap modes');

    // === S10: Custom keyboard layout save / reset / reload ===
    await p.locator('#s-layout-name').fill('Benim Düzenim');
    await p.locator('#s-layout-save').click();
    await p.waitForTimeout(250);
    await p.locator('#s-layout-reset').click();
    assert.equal(await p.locator('.s-key').count(), 28, 'Reset must restore 28 keys');
    const optVal = await p.locator('#s-layout-select option', { hasText: 'Benim Düzenim' }).getAttribute('value');
    await p.locator('#s-layout-select').selectOption(optVal);
    assert.equal(await p.locator('.s-key').count(), 10, 'Loaded layout must restore 5x2 grid');
    assert((await p.locator('.s-key').nth(1).innerText()).includes('Sert Kick'));
    console.log('PASS S10: custom keyboard layout save / reset / reload');

    // === S11: Recorder + Imported Audio Mixer + per-channel FX + Multi-channel WAV ===
    await p.locator('#s-rec').click();
    await p.locator('.s-key').nth(1).click();
    await p.waitForTimeout(180);
    await p.locator('.s-key').nth(2).click();
    await p.waitForTimeout(180);
    await p.locator('#s-rec').click();
    assert.equal(await p.locator('#s-mixer-list .s-ch').count(), 1, 'Recorded take must appear as mixer channel');
    await p.locator('#s-mixer-list .s-ch').nth(0).locator('select').first().selectOption('0'); // Yankı
    await p.locator('#s-mixer-list .s-ch').nth(0).locator('select').first().selectOption('8'); // Doygunluk

    await p.locator('#s-add-track-file').setInputFiles(makeWavFixture(520, 0.7));
    await p.waitForTimeout(250);
    assert.equal(await p.locator('#s-mixer-list .s-ch').count(), 2, 'Imported WAV must appear as 2nd mixer channel');
    await p.locator('#s-mixer-list .s-ch').nth(1).locator('select').first().selectOption('5'); // Radyo

    await p.locator('#s-wav').click();
    await p.locator('#s-wav-dl:not([hidden])').waitFor({ timeout: 10000 });
    const [mixDl] = await Promise.all([p.waitForEvent('download'), p.locator('#s-wav-dl').click()]);
    const mixWav = inspectWavBuffer(await readDownloadBuffer(mixDl));
    assert(mixWav.maxAbs > 100, `Full mix WAV silent: maxAbs=${mixWav.maxAbs}`);
    console.log(`PASS S11: multi-channel mixer (take FX + imported WAV FX) -> WAV (maxAbs=${mixWav.maxAbs})`);

    // === S12: Responsive check with Key Panel, Vocal & Mixer open + V3 copy smoke check ===
    if (await p.locator('#s-key-panel').isHidden()) await p.locator('#s-edit-key-btn').click();
    await p.locator('#s-key-panel').waitFor({ state: 'visible' });
    for (const w of [1200, 1024, 820, 675, 560, 420, 360, 320]) {
      await p.setViewportSize({ width: w, height: 1400 });
      const ov = await p.evaluate(() => {
        const vs = document.querySelector('#s-vocal-section');
        const ls = document.querySelector('#s-log-section');
        const r = vs ? vs.getBoundingClientRect() : null;
        const lr = ls ? ls.getBoundingClientRect() : null;
        return {
          scroll: document.documentElement.scrollWidth,
          client: document.documentElement.clientWidth,
          vocalRight: r ? r.right : 0,
          logRight: lr ? lr.right : 0
        };
      });
      assert(ov.scroll <= ov.client + 1, `Horizontal overflow at ${w}px: ${ov.scroll} > ${ov.client}`);
      assert(ov.vocalRight <= ov.client + 1, `Vocal section overflow at ${w}px: ${ov.vocalRight} > ${ov.client}`);
      assert(ov.logRight <= ov.client + 1, `Log section overflow at ${w}px: ${ov.logRight} > ${ov.client}`);
    }

    // === S13: Vocal recording over track -> preset FX -> Mixer -> WAV ===
    await p.setViewportSize({ width: 1180, height: 1200 });
    await p.locator('#s-vocal-section').waitFor({ state: 'visible' });
    assert.equal(await p.locator('#s-vocal-backing').isChecked(), true, 'Backing checkbox must default checked');
    assert.equal(await p.locator('#s-vocal-preset option').count(), 6, 'Vocal preset must have 6 options');
    assert.equal(await p.locator('#s-vocal-monitor').getAttribute('aria-pressed'), 'false', 'Monitor must default off');

    const vocalWavBytes = Array.from(makeWavFixture(330, 0.5).buffer);
    await p.evaluate((wavArr) => {
      const fakeBytes = new Uint8Array(wavArr);
      const makeStream = () => ({ getTracks: () => [{ stop() {} }] });
      if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true });
      navigator.mediaDevices.getUserMedia = async () => makeStream();
      window.MediaRecorder = class FakeMediaRecorder {
        constructor() { this.state = 'inactive'; this.mimeType = 'audio/wav'; this.ondataavailable = null; this.onstop = null; }
        start() { this.state = 'recording'; }
        stop() {
          this.state = 'inactive';
          const blob = new Blob([fakeBytes], { type: 'audio/wav' });
          if (this.ondataavailable) this.ondataavailable({ data: blob });
          if (this.onstop) this.onstop();
        }
      };
    }, vocalWavBytes);

    await p.locator('#s-vocal-preset').selectOption('studio');
    await p.locator('#s-vocal-rec').click();
    assert.equal(await p.locator('#s-vocal-rec').getAttribute('aria-pressed'), 'true');
    await p.waitForTimeout(160);
    await p.locator('#s-vocal-rec').click();
    await p.locator('#s-mixer-list .s-ch', { hasText: 'Vokal #1' }).waitFor({ timeout: 6000 });
    const vocalCardText = await p.locator('#s-mixer-list .s-ch', { hasText: 'Vokal #1' }).innerText();
    assert(vocalCardText.includes('Vokal'), 'Vocal channel badge missing');
    assert(vocalCardText.includes('Salon Yankısı'), 'Studio preset Salon Yankısı missing');
    assert(vocalCardText.includes('Kompresör'), 'Studio preset Kompresör missing');

    await p.locator('#s-wav').click();
    await p.locator('#s-wav-dl:not([hidden])').waitFor({ timeout: 10000 });
    const [vMixDl] = await Promise.all([p.waitForEvent('download'), p.locator('#s-wav-dl').click()]);
    const vMixWav = inspectWavBuffer(await readDownloadBuffer(vMixDl));
    assert(vMixWav.maxAbs > 100, `Vocal mix WAV silent: maxAbs=${vMixWav.maxAbs}`);
    console.log(`PASS S13: vocal recording over track + studio preset FX -> mixer -> WAV (maxAbs=${vMixWav.maxAbs})`);

    // === S14: Adjustable Performance Log archive, free-time grid & segment extraction ===
    await p.locator('#s-clear').click();
    await p.locator('#s-rec').click();
    await p.locator('.s-key').nth(0).click(); await p.waitForTimeout(180);
    await p.locator('.s-key').nth(1).click(); await p.waitForTimeout(180);
    await p.locator('.s-key').nth(2).click(); await p.waitForTimeout(180);
    await p.locator('#s-rec').click();
    await p.waitForTimeout(250);

    const logDrawn = await p.locator('#s-log-canvas').evaluate((c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let diff = 0;
      for (let i = 0; i < d.length; i += 64) if (d[i] !== d[0] || d[i + 1] !== d[1] || d[i + 2] !== d[2]) diff++;
      return diff;
    });
    assert(logDrawn > 20, `Performance log canvas looks blank: diff=${logDrawn}`);
    const logCountAfter1 = await p.locator('#s-log-select option').count();
    assert(logCountAfter1 >= 2, `Expected archived performance #1 in #s-log-select, got ${logCountAfter1 - 1}`);
    const perf1Val = await p.locator('#s-log-select option').nth(1).getAttribute('value');

    await p.locator('#s-clear').click();
    await p.locator('#s-rec').click();
    await p.locator('.s-key').nth(0).click(); await p.waitForTimeout(140);
    await p.locator('#s-rec').click();
    await p.waitForTimeout(250);
    const logCountAfter2 = await p.locator('#s-log-select option').count();
    assert(logCountAfter2 >= logCountAfter1 + 1, 'Expected Performance #2 archived as well');

    await p.locator('#s-log-select').selectOption(perf1Val);
    await p.waitForTimeout(250);
    assert((await p.locator('#s-rec-info').innerText()).includes('3 not'), `Expected Performance #1 (3 not) restored, got: ${await p.locator('#s-rec-info').innerText()}`);

    await p.locator('#s-log-tool button[data-ltool="edit"]').click();
    assert.equal(await p.locator('#s-log-tool button[data-ltool="edit"]').getAttribute('aria-pressed'), 'true');
    await p.locator('#s-log-start').fill('0.05');
    await p.locator('#s-log-start').dispatchEvent('change');
    await p.locator('#s-log-end').fill('0.55');
    await p.locator('#s-log-end').dispatchEvent('change');

    await p.locator('#s-log-play-sel').click();
    let selRms = 0;
    for (let t = 0; t < 8 && selRms <= 0.0005; t++) { await p.waitForTimeout(70); selRms = await getRms(p); }
    assert(selRms > 0.0005, `Performance log segment playback silent: rms=${selRms}`);
    await p.waitForTimeout(700);

    const mixBefore = await p.locator('#s-mixer-list .s-ch').count();
    await p.locator('#s-log-to-mixer').click();
    await p.locator('#s-mixer-list .s-ch', { hasText: 'Parça' }).first().waitFor({ timeout: 8000 });
    assert((await p.locator('#s-mixer-list .s-ch').count()) === mixBefore + 1, 'Extracted piece must add a mixer channel');

    if (await p.locator('#s-key-panel').isHidden()) await p.locator('#s-edit-key-btn').click();
    await p.locator('#s-key-panel').waitFor({ state: 'visible' });
    const layersBefore = await p.locator('.sk-layer-card').count();
    await p.locator('#s-log-to-key').click();
    await p.waitForFunction((n) => document.querySelectorAll('.sk-layer-card').length > n, layersBefore, { timeout: 8000 });

    await p.locator('#s-log-wav-sel').click();
    await p.locator('#s-log-wav-dl:not([hidden])').waitFor({ timeout: 8000 });
    const [segDl] = await Promise.all([p.waitForEvent('download'), p.locator('#s-log-wav-dl').click()]);
    const segWav = inspectWavBuffer(await readDownloadBuffer(segDl));
    assert(segWav.maxAbs > 100, `Segment WAV silent: maxAbs=${segWav.maxAbs}`);

    await p.locator('#s-log-trim').click();
    await p.waitForTimeout(150);
    const trimmedInfo = await p.locator('#s-rec-info').innerText();
    const durMatch = trimmedInfo.match(/([0-9]+\.[0-9]+)\s*sn/);
    assert(durMatch && Number(durMatch[1]) <= 0.65, `Trimmed duration expected <= 0.65 sn, got: ${trimmedInfo}`);

    await p.reload();
    await p.locator('#s-log-select').waitFor();
    await p.waitForTimeout(300);
    assert((await p.locator('#s-log-select option').count()) >= 3, 'Archived performance logs must persist in IndexedDB across reload');
    console.log(`PASS S14: perf log archive/reload, free-grid edit, segment play (rms=${selRms.toFixed(4)}), mixer/key extract, trim & WAV (maxAbs=${segWav.maxAbs})`);

    // Smoke-check frozen V3 copy opens cleanly
    await p.goto(v3Url);
    await p.locator('#ave-status[data-state="ok"]').waitFor({ timeout: 6000 });
    assert.equal(await p.locator('#ave-kit option').count(), 8);

    assert.deepEqual(errors, [], `Errors: ${errors.join('; ')}`);
    console.log('PASS S12: key panel + vocal + mixer 320-1200px zero overflow, V3 copy opens cleanly, 0 errors');
    await ctx.close();
  } finally {
    await br.close();
  }
})().catch((e) => {
  console.error('FAIL:', e);
  process.exitCode = 1;
});
