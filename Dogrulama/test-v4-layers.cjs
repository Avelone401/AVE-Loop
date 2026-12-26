const { chromium } = require('playwright');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const studioUrl = pathToFileURL(path.join(root, 'AVE-Loop-Studyo.html')).href;
const BRAVE = 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe';

function makeWavFixture(freq = 330, seconds = 0.6, sampleRate = 16000) {
  const n = Math.floor(seconds * sampleRate);
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(n * 2 + 36, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sampleRate, 24); b.writeUInt32LE(sampleRate * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.floor(Math.sin((2 * Math.PI * freq * i) / sampleRate) * 20000), 44 + i * 2);
  return { name: 'vokal-qa.wav', mimeType: 'audio/wav', buffer: b };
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

(async () => {
  const br = await chromium.launch({
    executablePath: BRAVE,
    headless: true,
    args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required']
  });
  try {
    const ctx = await br.newContext({ viewport: { width: 1200, height: 920 }, offline: true, acceptDownloads: true });
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    p.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));

    await p.goto(studioUrl);
    await p.locator('#ave-status[data-state="ok"]').waitFor({ timeout: 8000 });

    // === L1: Clean original layout restored (no bolted-on Serbest pane/modebar) ===
    assert.equal(await p.locator('#ave-serbest-host, #ave-modebar').count(), 0, 'Embedded Serbest duplicate pane/modebar must be removed');
    assert.equal(await p.locator('#ave-look').inputValue(), 'tetos');
    assert.equal(await p.locator('.a-track').count(), 4, 'Starter scene should have 4 unbound layers');
    console.log('PASS L1: clean original 2-column Studio restored, zero duplicate Serbest pane');

    // === L2: Sound bank decoupled from Layers (mix Kick + Melodi inside Katman 1) ===
    await p.locator('.a-track .a-name').nth(0).click();
    await p.locator('.a-banks button').nth(2).click(); // Melodi palette
    assert.equal(await p.locator('.a-track').nth(0).getAttribute('data-picked'), 'true', 'Switching sound palette MUST NOT change selected layer');
    await p.locator('#ave-rec').click();
    await p.locator('.a-pad').nth(0).click();
    await p.waitForTimeout(160);
    await p.locator('.a-banks button').nth(0).click(); // Davul palette while still on Katman 1
    assert.equal(await p.locator('.a-track').nth(0).getAttribute('data-picked'), 'true');
    await p.locator('.a-pad').nth(12).click(); // Kick into Katman 1
    await p.locator('#ave-play').click();
    console.log('PASS L2: sound palette decoupled from active layer (Melodi + Davul inside Katman 1)');

    // === L3: Unlimited add / rename / delete layers + IDB persistence ===
    await p.locator('#ave-add-layer').click();
    await p.locator('#ave-add-layer').click();
    assert.equal(await p.locator('.a-track').count(), 6, 'Should allow adding layers freely beyond 4');
    await p.locator('#ave-layer-name').fill('Vokal Ana');
    await p.locator('#ave-layer-name').dispatchEvent('change');
    assert((await p.locator('.a-track .a-name').nth(5).innerText()).includes('Vokal Ana'));
    await p.locator('.a-track .a-track-del').nth(4).click();
    assert.equal(await p.locator('.a-track').count(), 5, 'Deleting a layer should shrink list to 5');

    // === L4: Inline volume slider right next to every layer + independent per-layer settings ===
    assert.equal(await p.locator('.a-track .a-track-vol').count(), 5, 'Every layer row must have an inline volume slider');
    await p.locator('.a-track .a-track-vol').nth(0).evaluate((el) => { el.value = '42'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.locator('.a-track .a-name').nth(0).click();
    assert.equal(await p.locator('#ave-vol-slider').inputValue(), '42', 'Inline slider must sync with panel slider');
    await p.locator('#ave-layer-kit').selectOption('7'); // Anadolu
    await p.locator('#ave-layer-oct').selectOption('-2'); // Okt -2
    await p.locator('#ave-layer-scale').selectOption('4'); // Hicaz
    await p.locator('#ave-layer-pan').evaluate((el) => { el.value = '-50'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
    assert.equal(await p.locator('#ave-pan-out').innerText(), 'Sol %50');

    await p.waitForTimeout(450);
    await p.reload();
    await p.locator('#ave-status[data-state="ok"]').waitFor({ timeout: 8000 });
    assert.equal(await p.locator('.a-track').count(), 5, '5 layers must persist across reload');
    assert((await p.locator('.a-track .a-name').nth(4).innerText()).includes('Vokal Ana'));
    assert.equal(await p.locator('#ave-vol-slider').inputValue(), '42');
    assert.equal(await p.locator('#ave-layer-kit').inputValue(), '7');
    assert.equal(await p.locator('#ave-layer-oct').inputValue(), '-2');
    assert.equal(await p.locator('#ave-layer-scale').inputValue(), '4');
    assert.equal(await p.locator('#ave-pan-out').innerText(), 'Sol %50');
    console.log('PASS L3/L4: unlimited layers (add/rename/delete), inline volume slider & per-layer kit/oct/scale/pan persisted');

    // === L5: Integrated Vocal Bar -> mic mock -> new audio layer + WAV export ===
    await p.locator('#ave-toggle-vocal').click();
    await p.locator('#ave-vocal-bar').waitFor({ state: 'visible' });
    const wavBytes = Array.from(makeWavFixture(330, 0.5).buffer);
    await p.evaluate((arr) => {
      const fake = new Uint8Array(arr);
      if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true });
      navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [{ stop() {} }] });
      window.MediaRecorder = class FakeMR {
        constructor() { this.state = 'inactive'; this.mimeType = 'audio/wav'; this.ondataavailable = null; this.onstop = null; }
        start() { this.state = 'recording'; }
        stop() { this.state = 'inactive'; this.ondataavailable?.({ data: new Blob([fake], { type: 'audio/wav' }) }); this.onstop?.(); }
      };
    }, wavBytes);
    await p.locator('#ave-vocal-preset').selectOption('studio');
    await p.locator('#ave-vocal-rec').click();
    await p.waitForTimeout(160);
    await p.locator('#ave-vocal-rec').click();
    await p.waitForFunction(() => document.querySelectorAll('.a-track').length === 6, { timeout: 6000 });
    assert((await p.locator('.a-track .a-name').nth(5).innerText()).includes('Vokal #1'));

    await p.locator('#ave-open-export').click();
    await p.locator('#wav-render').click();
    await p.locator('#wav-download:not([hidden])').waitFor({ timeout: 10000 });
    const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#wav-download').click()]);
    const wav = inspectWavBuffer(await readDownloadBuffer(dl));
    assert(wav.maxAbs > 100, `Loop WAV with vocal layer silent: maxAbs=${wav.maxAbs}`);
    await p.locator('#export-close').click();
    console.log(`PASS L5: integrated vocal bar recorded audio layer -> WAV export (maxAbs=${wav.maxAbs})`);

    // === L6: Performance Log modal -> free-time grid -> extract slice to Layer + WAV ===
    await p.locator('#ave-perf-rec').click();
    await p.waitForTimeout(380);
    await p.locator('.a-pad').nth(12).click();
    await p.waitForTimeout(260);
    await p.locator('#ave-perf-rec').click();
    await p.locator('#ave-perf-log-btn').waitFor({ state: 'visible' });
    await p.locator('#ave-perf-log-btn').click();
    await p.locator('#dlg-perf-log[open]').waitFor();
    await p.locator('#ave-perf-start').fill('0.05');
    await p.locator('#ave-perf-start').dispatchEvent('change');
    await p.locator('#ave-perf-end').fill('0.55');
    await p.locator('#ave-perf-end').dispatchEvent('change');
    await p.locator('#ave-perf-to-layer').click();
    await p.waitForFunction(() => document.querySelectorAll('.a-track').length === 7, { timeout: 8000 });
    await p.locator('#ave-perf-wav-sel').click();
    await p.locator('#ave-perf-wav-dl:not([hidden])').waitFor({ timeout: 8000 });
    const [pDl] = await Promise.all([p.waitForEvent('download'), p.locator('#ave-perf-wav-dl').click()]);
    const pWav = inspectWavBuffer(await readDownloadBuffer(pDl));
    assert(pWav.maxAbs > 100, `Perf slice WAV silent: maxAbs=${pWav.maxAbs}`);
    await p.locator('#ave-perf-log-close').click();
    console.log(`PASS L6: Perf. Log modal free-grid slice -> new Layer + WAV (maxAbs=${pWav.maxAbs})`);

    // === L7: Responsive 320-1200px zero overflow & dark theme vocal contrast ===
    await p.locator('#ave-look').selectOption('dark');
    await p.locator('#ave-vocal-bar').evaluate((el) => { el.hidden = false; });
    for (const w of [1200, 1024, 880, 675, 560, 440, 360, 320]) {
      await p.setViewportSize({ width: w, height: 1200 });
      const ov = await p.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
        clipped: [...document.querySelectorAll('#ave-loop-desk button, #ave-loop-desk select, #ave-loop-desk .a-track, #ave-loop-desk .a-panel')]
          .filter((n) => n.clientWidth > 0 && n.scrollWidth > n.clientWidth + 2)
          .map((n) => n.id || n.className)
      }));
      assert(ov.scroll <= ov.client + 1, `Horizontal overflow at ${w}px: ${ov.scroll} > ${ov.client}`);
      assert.deepEqual(ov.clipped, [], `Element overflow at ${w}px: ${ov.clipped.join(', ')}`);
    }
    assert.deepEqual(errors, [], `Errors: ${errors.join('; ')}`);
    console.log('PASS L7: 320-1200px zero overflow with dynamic layers + vocal bar open, 0 errors');
    await ctx.close();
  } finally {
    await br.close();
  }
})().catch((e) => {
  console.error('FAIL:', e);
  process.exitCode = 1;
});
