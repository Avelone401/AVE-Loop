const { chromium } = require('playwright');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const url = pathToFileURL(path.join(root, 'AVE-Loop-Studyo.html')).href;
const BRAVE = 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe';

function makeWavFixture(freq = 330, seconds = 1.2, sampleRate = 16000) {
  const n = Math.floor(seconds * sampleRate);
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(n * 2 + 36, 4);
  b.write('WAVE', 8);
  b.write('fmt ', 12);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sampleRate, 24);
  b.writeUInt32LE(sampleRate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const val = Math.sin((2 * Math.PI * freq * i) / sampleRate) * 0.6;
    b.writeInt16LE(Math.floor(val * 32767), 44 + i * 2);
  }
  return { name: 'QA-dilim-ses.wav', mimeType: 'audio/wav', buffer: b };
}

function inspectWavBuffer(buf) {
  assert(buf.length > 44, `WAV too small: ${buf.length}`);
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.toString('ascii', 8, 12), 'WAVE');
  const dataOff = buf.indexOf('data', 12);
  assert(dataOff > 0, 'Missing data chunk');
  const sampleRate = buf.readUInt32LE(24);
  const numCh = buf.readUInt16LE(22);
  const dataSize = buf.readUInt32LE(dataOff + 4);
  let maxAbs = 0;
  for (let i = dataOff + 8; i < Math.min(buf.length - 1, dataOff + 8 + dataSize); i += 2) {
    const s = Math.abs(buf.readInt16LE(i));
    if (s > maxAbs) maxAbs = s;
  }
  const durationSec = dataSize / (sampleRate * numCh * 2);
  return { maxAbs, durationSec, dataSize };
}

async function readDownloadBuffer(download) {
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return Buffer.concat(chunks);
}

async function waitSaved(page) {
  await page.locator('#ave-status[data-state="ok"]').waitFor({ timeout: 6000 });
}

async function getBlobCount(page) {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('ave-loop-v1-db', 1);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('blobs', 'readonly');
      const g = tx.objectStore('blobs').count();
      g.onsuccess = () => { db.close(); resolve(g.result); };
      g.onerror = () => { db.close(); reject(g.error); };
    };
    req.onerror = () => reject(req.error);
  }));
}

(async () => {
  const br = await chromium.launch({
    executablePath: BRAVE,
    headless: true,
    args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required']
  });
  try {
    const ctx = await br.newContext({ viewport: { width: 1180, height: 950 }, offline: true, acceptDownloads: true });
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

    await p.goto(url);
    await waitSaved(p);

    // === T10: Metronome, Count-in toggle & Tap Tempo ===
    assert.equal(await p.locator('#ave-metronome').getAttribute('aria-pressed'), 'false');
    await p.locator('#ave-metronome').click();
    assert.equal(await p.locator('#ave-metronome').getAttribute('aria-pressed'), 'true');
    await p.locator('#ave-countin').click();
    assert.equal(await p.locator('#ave-countin').getAttribute('aria-pressed'), 'true');
    await p.locator('#ave-metronome').click();
    await p.locator('#ave-countin').click();

    const bpmBefore = await p.locator('#ave-bpm').innerText();
    for (let i = 0; i < 4; i++) {
      await p.locator('#ave-tap').click();
      if (i < 3) await p.waitForTimeout(480); // ~125 BPM
    }
    await waitSaved(p);
    const bpmAfter = parseInt(await p.locator('#ave-bpm').innerText(), 10);
    assert(bpmAfter >= 90 && bpmAfter <= 150, `Unexpected tap tempo BPM: ${bpmAfter} (was ${bpmBefore})`);
    console.log(`PASS T10: metronome, count-in toggles, tap tempo (${bpmBefore} -> ${bpmAfter} BPM)`);

    // === T11: Mood/Scale selector & One-key Chord mode ===
    await p.locator('.a-banks button').nth(2).click(); // Melodi
    await p.locator('#ave-scale').selectOption('4'); // Hicaz
    await waitSaved(p);
    const hicazLabel = await p.locator('.a-pad').nth(1).innerText();
    assert(hicazLabel.includes('Re♭') || hicazLabel.includes('Do♯'), `Expected Hicaz 2nd degree label, got: ${hicazLabel}`);
    await p.locator('#ave-scale').selectOption('1'); // Neşeli
    await waitSaved(p);
    await p.locator('#ave-chord').click();
    await waitSaved(p);
    await p.locator('.a-pad').nth(0).click();
    let chordRms = 0;
    for (let attempt = 0; attempt < 10 && chordRms <= 0.0005; attempt++) {
      await p.waitForTimeout(150);
      chordRms = await p.evaluate(() => {
        const a = window.__aveTap;
        if (!a) return 0;
        const arr = new Float32Array(a.fftSize);
        a.getFloatTimeDomainData(arr);
        return Math.sqrt(arr.reduce((s, x) => s + x * x, 0) / arr.length);
      });
      if (chordRms <= 0.0005 && attempt === 4) {
        await p.locator('.a-pad').nth(0).click();
      }
    }
    assert(chordRms > 0.0005, `Chord mode silent: rms=${chordRms}`);
    await p.reload();
    await waitSaved(p);
    assert.equal(await p.locator('#ave-scale').inputValue(), '1');
    assert.equal(await p.locator('#ave-chord').getAttribute('aria-pressed'), 'true');
    console.log(`PASS T11: mood/scale presets, pad labels, one-key chord mode (rms=${chordRms.toFixed(4)}), persisted`);

    // === T12: XY Live FX Panel + 4 momentary FX buttons ===
    await p.locator('#ave-toggle-xy').click();
    await p.locator('#ave-xy-panel').waitFor({ state: 'visible' });
    const box = await p.locator('#ave-xy-canvas').boundingBox();
    await p.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.3);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2, { steps: 3 });
    await p.mouse.up();
    for (const id of ['#ave-fx-muffle', '#ave-fx-stutter', '#ave-fx-brake', '#ave-fx-roll']) {
      await p.locator(id).dispatchEvent('pointerdown');
      assert.equal(await p.locator(id).getAttribute('aria-pressed'), 'true');
      await p.locator(id).dispatchEvent('pointerup');
      assert.equal(await p.locator(id).getAttribute('aria-pressed'), 'false');
    }
    await p.locator('#ave-xy-reset').click();
    await p.locator('#ave-toggle-xy').click();
    console.log('PASS T12: XY live FX pad drag + 4 momentary FX buttons');

    // === T13: Retroactive 60s Capture ("Son çaldığımı al") + Undo ===
    await p.locator('.a-banks button').nth(0).click(); // Davul
    await p.locator('.a-pad').nth(12).click();
    await p.waitForTimeout(160);
    await p.locator('.a-pad').nth(13).click();
    await p.waitForTimeout(160);
    await p.locator('.a-pad').nth(14).click();
    const pinsBefore = await p.locator('.a-track').first().locator('.a-pin').count();
    await p.locator('#ave-capture-recent').click();
    await waitSaved(p);
    const pinsAfter = await p.locator('.a-track').first().locator('.a-pin').count();
    assert(pinsAfter >= pinsBefore + 3, `Expected >=3 captured hits: before=${pinsBefore}, after=${pinsAfter}`);
    await p.locator('#ave-undo').click();
    await waitSaved(p);
    const pinsUndo = await p.locator('.a-track').first().locator('.a-pin').count();
    assert.equal(pinsUndo, pinsBefore, 'Undo must revert captured hits');
    console.log(`PASS T13: retroactive capture (${pinsBefore} -> ${pinsAfter} hits) + undo`);

    // === T14: Visual Waveform Trimmer + 4-slice Pad Splitter (1 deduplicated blob) ===
    await p.locator('#ave-import').click();
    await p.locator('#ave-file').setInputFiles(makeWavFixture(330, 1.2));
    await p.locator('#ave-slice-4:enabled').waitFor();
    const waveDrawn = await p.locator('#ave-wave-canvas').evaluate((c) => {
      const ctx2 = c.getContext('2d');
      const d = ctx2.getImageData(0, 0, c.width, c.height).data;
      let nonBg = 0;
      for (let i = 0; i < d.length; i += 40) {
        if (d[i] !== d[0] || d[i + 1] !== d[1] || d[i + 2] !== d[2]) nonBg++;
      }
      return nonBg;
    });
    assert(waveDrawn > 10, `Waveform canvas appears blank: nonBg=${waveDrawn}`);
    await p.locator('#ave-slice-4').click();
    await waitSaved(p);
    assert.equal(await getBlobCount(p), 1, '4 slices must share 1 deduplicated blob');
    assert.equal(await p.locator('.a-pad .a-custom').count(), 4, '4 pads must have slice clips');
    console.log('PASS T14: visual waveform trimmer drawn + 4-slice splitter (1 deduplicated blob)');

    // === T15: Arrangement (A -> B -> A) WAV export + Guide progress + 320-1200px overflow ===
    await p.locator('#ave-toggle-guide').click();
    await p.locator('#ave-guide').waitFor({ state: 'visible' });
    const doneSteps = await p.locator('#ave-guide-steps li.done').count();
    assert(doneSteps >= 2, `Guide should auto-check completed actions, got ${doneSteps}`);
    await p.locator('#ave-guide-close').click();

    await p.locator('#ave-scene-copy').click(); // B
    await waitSaved(p);
    await p.locator('#ave-arr-add').click(); // A, B
    await p.locator('.a-scene-btn').nth(0).click();
    await p.locator('#ave-arr-add').click(); // A, B, A
    await waitSaved(p);
    assert.equal(await p.locator('#ave-arr-list .a-arr-chip').count(), 3);

    await p.locator('#ave-open-export').click();
    await p.locator('#wav-mode').selectOption('arr');
    await p.locator('#wav-render').click();
    await p.locator('#wav-download:not([hidden])').waitFor({ timeout: 12000 });
    const [arrDl] = await Promise.all([
      p.waitForEvent('download'),
      p.locator('#wav-download').click()
    ]);
    const arrWav = inspectWavBuffer(await readDownloadBuffer(arrDl));
    assert(arrWav.maxAbs > 100, `Arrangement WAV silent: maxAbs=${arrWav.maxAbs}`);
    assert(arrWav.durationSec > 3.0, `Arrangement WAV too short: ${arrWav.durationSec}s`);
    await p.locator('#export-close').click();

    // Responsive overflow check with XY panel open too
    await p.locator('#ave-toggle-xy').click();
    for (const w of [1200, 1024, 880, 720, 675, 540, 420, 360, 320]) {
      await p.setViewportSize({ width: w, height: 1500 });
      const ov = await p.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth
      }));
      assert(ov.scroll <= ov.client + 1, `Horizontal overflow at ${w}px: ${ov.scroll} > ${ov.client}`);
    }

    assert.deepEqual(errors, [], `Errors: ${errors.join('; ')}`);
    console.log(`PASS T15: arrangement WAV (dur=${arrWav.durationSec.toFixed(2)}s, maxAbs=${arrWav.maxAbs}), guide progress (${doneSteps}/5), 320-1200px 0 overflow, 0 errors`);
    await ctx.close();
  } finally {
    await br.close();
  }
})().catch((e) => {
  console.error('FAIL:', e);
  process.exitCode = 1;
});
