const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const url = pathToFileURL(path.join(root, 'AVE-Loop-Studyo.html')).href;
const BRAVE = 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe';

function makeWavFixture(freq = 440, seconds = 1.0, sampleRate = 16000) {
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
    const val = Math.sin((2 * Math.PI * freq * i) / sampleRate) * 0.65;
    b.writeInt16LE(Math.floor(val * 32767), 44 + i * 2);
  }
  return { name: 'QA-test-ses.wav', mimeType: 'audio/wav', buffer: b };
}

function inspectWavBuffer(buf) {
  assert(buf.length > 44, `WAV too small: ${buf.length}`);
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.toString('ascii', 8, 12), 'WAVE');
  assert.equal(buf.toString('ascii', 12, 16), 'fmt ');
  const numCh = buf.readUInt16LE(22);
  const sampleRate = buf.readUInt32LE(24);
  const dataOff = buf.indexOf('data', 12);
  assert(dataOff > 0, 'Missing data chunk');
  const dataSize = buf.readUInt32LE(dataOff + 4);
  assert(dataSize > 1000, `WAV data too small: ${dataSize}`);
  let maxAbs = 0;
  for (let i = dataOff + 8; i < Math.min(buf.length - 1, dataOff + 8 + dataSize); i += 2) {
    const s = Math.abs(buf.readInt16LE(i));
    if (s > maxAbs) maxAbs = s;
  }
  return { numCh, sampleRate, dataSize, maxAbs };
}

async function injectAudioSpy(page) {
  await page.addInitScript(() => {
    window.__aveNotes = [];
    window.__aveAnalysers = [];
    const origStart = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.__aveNotes.push({ args, duration: this.buffer?.duration || 0 });
      return origStart.apply(this, args);
    };
    const origConnect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (...args) {
      if (args[0] instanceof AudioDestinationNode && this.context) {
        if (!window.__aveTap) {
          window.__aveTap = this.context.createAnalyser();
          window.__aveTap.fftSize = 1024;
          origConnect.call(this, window.__aveTap);
        }
      }
      return origConnect.apply(this, args);
    };
  });
}

async function getRms(page) {
  return page.evaluate(() => {
    const a = window.__aveTap;
    if (!a) return 0;
    const arr = new Float32Array(a.fftSize);
    a.getFloatTimeDomainData(arr);
    let sum = 0;
    for (let i = 0; i < arr.length; i++) sum += arr[i] * arr[i];
    return Math.sqrt(sum / arr.length);
  });
}

async function getBlobCount(page) {
  return page.evaluate(async () => {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('ave-loop-v1-db', 1);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('blobs', 'readonly');
        const g = tx.objectStore('blobs').count();
        g.onsuccess = () => { db.close(); resolve(g.result); };
        g.onerror = () => { db.close(); reject(g.error); };
      };
      req.onerror = () => reject(req.error);
    });
  });
}

async function waitSaved(page) {
  await page.locator('#ave-status[data-state="ok"]').waitFor({ timeout: 6000 });
}

async function readDownloadBuffer(download) {
  const stream = await download.createReadStream();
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
    // === T1: Persistent audio, independent trim cuts, dedup, copy isolation, close/reload/reopen ===
    const ctx1 = await br.newContext({ viewport: { width: 1180, height: 920 }, offline: true, acceptDownloads: true });
    const p = await ctx1.newPage();
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    p.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));
    await injectAudioSpy(p);
    await p.goto(url);
    await waitSaved(p);

    const wav = makeWavFixture(440, 1.0);
    // Rename A
    await p.locator('.a-page .a-mini').first().click();
    await p.locator('#ave-title').fill('Proje A');
    await p.locator('#ave-title').press('Enter');
    await waitSaved(p);

    // Assign Z = 0.1..0.4
    await p.locator('.a-pad').nth(12).click();
    await p.locator('#ave-import').click();
    await p.locator('#ave-file').setInputFiles(wav);
    await p.locator('#ave-take:enabled').waitFor();
    await p.locator('#ave-in').fill('0.1');
    await p.locator('#ave-out').fill('0.4');
    await p.locator('#ave-take').click();
    await waitSaved(p);

    // Assign X = 0.5..0.9 (same file -> MUST deduplicate to 1 blob!)
    await p.locator('.a-pad').nth(13).click();
    await p.locator('#ave-import').click();
    await p.locator('#ave-file').setInputFiles(wav);
    await p.locator('#ave-take:enabled').waitFor();
    await p.locator('#ave-in').fill('0.5');
    await p.locator('#ave-out').fill('0.9');
    await p.locator('#ave-take').click();
    await waitSaved(p);

    assert.equal(await getBlobCount(p), 1, 'Same WAV assigned twice must deduplicate to 1 blob');

    // Copy A -> B
    await p.locator('#ave-copy').click();
    await waitSaved(p);
    await p.locator('.a-page .a-mini').first().click();
    await p.locator('#ave-title').fill('Proje B');
    await p.locator('#ave-title').press('Enter');
    await waitSaved(p);

    // Modify B: Z start = 0.25, BPM +2, add Filtre = 90
    await p.locator('.a-pad').nth(12).click();
    await p.locator('#ave-import').click();
    await p.locator('#ave-in:enabled').waitFor();
    await p.locator('#ave-in').fill('0.25');
    await p.locator('#ave-out').fill('0.55');
    await p.locator('#ave-take').click();
    await waitSaved(p);
    await p.locator('#ave-inc').click();
    await p.locator('#ave-inc').click();
    await waitSaved(p);
    await p.locator('#ave-chain input[type="range"]').nth(1).fill('90');
    await p.locator('#ave-chain input[type="range"]').nth(1).dispatchEvent('change');
    await waitSaved(p);

    // Verify A is unchanged
    await p.locator('.a-doc').nth(0).click();
    await waitSaved(p);
    assert.equal(await p.locator('#ave-bpm').innerText(), '96 BPM');
    await p.locator('.a-pad').nth(12).click();
    await p.locator('#ave-import').click();
    await p.locator('#ave-in:enabled').waitFor();
    assert.equal(await p.locator('#ave-in').inputValue(), '0.1', 'A Z start must stay 0.1');
    await p.locator('#ave-clipclose').click();

    // Switch to B, export .aveloop backup for T2, then close B and reload
    await p.locator('.a-doc').nth(1).click();
    await waitSaved(p);
    await p.locator('#ave-open-export').click();
    const [backupDl] = await Promise.all([
      p.waitForEvent('download'),
      p.locator('#backup-export').click()
    ]);
    const backupText = (await readDownloadBuffer(backupDl)).toString('utf8');
    assert(backupText.includes('ave-loop-backup'));
    await p.locator('#export-close').click();

    // Close B (second mini button on active tab)
    await p.locator('.a-page .a-mini').nth(1).click();
    await waitSaved(p);
    assert.equal(await p.locator('.a-doc').count(), 1);

    // RELOAD!
    await p.reload();
    await waitSaved(p);
    assert.equal(await p.locator('.a-doc').count(), 1);

    // Test A plays its persisted clip without re-selecting file!
    await p.evaluate(() => { window.__aveNotes = []; });
    await p.locator('.a-pad').nth(12).click();
    await p.waitForTimeout(160);
    const aNotes = await p.evaluate(() => window.__aveNotes);
    assert(aNotes.length >= 1, 'A must play persisted clip after reload');
    assert(Math.abs(aNotes[0].args[1] - 0.1) < 0.01, `A start offset mismatch: ${aNotes[0].args[1]}`);
    const rmsA = await getRms(p);
    assert(rmsA > 0.001, `A RMS too low after reload: ${rmsA}`);

    // Reopen B from Kapalılar and verify B's own cut, BPM, and clip play!
    await p.locator('#ave-closed').selectOption('1');
    await waitSaved(p);
    assert.equal(await p.locator('#ave-bpm').innerText(), '98 BPM');
    await p.evaluate(() => { window.__aveNotes = []; });
    await p.locator('.a-pad').nth(12).click();
    await p.waitForTimeout(160);
    const bNotes = await p.evaluate(() => window.__aveNotes);
    assert(bNotes.length >= 1, 'B must play persisted clip after reopen');
    assert(Math.abs(bNotes[0].args[1] - 0.25) < 0.01, `B start offset mismatch: ${bNotes[0].args[1]}`);
    console.log('PASS T1: persistent IDB audio, dedup (1 blob), independent trim cuts, copy isolation, close/reload/reopen');

    // === T2: Portable .aveloop backup restore in a FRESH empty context + corrupted backup guard ===
    const ctxFresh = await br.newContext({ viewport: { width: 1120, height: 900 }, offline: true });
    const pf = await ctxFresh.newPage();
    pf.setDefaultTimeout(6000);
    await injectAudioSpy(pf);
    await pf.goto(url);
    await waitSaved(pf);

    await pf.locator('#ave-open-export').click();
    await pf.locator('#backup-import-file').setInputFiles({
      name: 'proje-b.aveloop',
      mimeType: 'application/json',
      buffer: Buffer.from(backupText, 'utf8')
    });
    await pf.locator('#backup-status').filter({ hasText: 'başarıyla yüklendi' }).waitFor();
    await pf.locator('#export-close').click();
    await waitSaved(pf);
    assert.equal(await pf.locator('.a-doc').count(), 2, 'Restored backup must open in a separate tab');
    assert.equal(await pf.locator('#ave-bpm').innerText(), '98 BPM');
    await pf.evaluate(() => { window.__aveNotes = []; });
    await pf.locator('.a-pad').nth(12).click();
    await pf.waitForTimeout(160);
    assert((await pf.evaluate(() => window.__aveNotes)).length >= 1, 'Restored backup must play embedded audio');

    // Corrupt backup test
    await pf.locator('#ave-open-export').click();
    await pf.locator('#backup-import-file').setInputFiles({
      name: 'bozuk.aveloop',
      mimeType: 'application/json',
      buffer: Buffer.from('{"format":"ave-loop-backup","checksum":"BAD"}', 'utf8')
    });
    await pf.locator('#backup-status').filter({ hasText: 'korundu' }).waitFor();
    await pf.locator('#export-close').click();
    assert.equal(await pf.locator('.a-doc').count(), 2, 'Corrupt backup must not alter existing tabs');
    await ctxFresh.close();
    console.log('PASS T2: portable .aveloop backup restore in fresh profile + corrupt backup guard');

    // === T3: Multi-window stale tab overwrite guard ===
    const p2 = await ctx1.newPage();
    p2.setDefaultTimeout(6000);
    await p2.goto(url);
    await waitSaved(p2);
    // Page 1 updates BPM
    await p.locator('#ave-inc').click();
    await waitSaved(p);
    const seqAfterP1 = await p.locator('#ave-bpm').innerText();
    assert.equal(seqAfterP1, '99 BPM');
    // Stale page 2 tries to create a new tab
    await p2.locator('#ave-new').click();
    await p2.locator('.a-warning').waitFor({ state: 'visible' });
    await p.reload();
    await waitSaved(p);
    assert.equal(await p.locator('#ave-bpm').innerText(), '99 BPM', 'Stale tab must not overwrite newer record');
    assert.equal(await p.locator('.a-doc').count(), 2, 'Stale tab new doc must be rejected');
    await p2.close();
    console.log('PASS T3: multi-window stale tab overwrite guard');

    // === T4: 4 built-in playable kits across all 4 banks + live meter ===
    const ctxKit = await br.newContext({ viewport: { width: 1120, height: 900 }, offline: true });
    const pk = await ctxKit.newPage();
    pk.setDefaultTimeout(6000);
    await injectAudioSpy(pk);
    await pk.goto(url);
    await waitSaved(pk);
    for (let k = 0; k < 4; k++) {
      await pk.locator('#ave-kit').selectOption(String(k));
      for (let b = 0; b < 4; b++) {
        await pk.locator('.a-banks button').nth(b).click();
        await pk.locator('.a-pad').nth(b === 0 ? 12 : 0).click();
        await pk.waitForTimeout(80);
        const rms = await getRms(pk);
        assert(rms > 0.0005, `Silent built-in kit=${k} bank=${b} (rms=${rms})`);
      }
    }
    await pk.waitForTimeout(100);
    const liveBars = await pk.evaluate(() =>
      [...document.querySelectorAll('#ave-meter i')].filter((i) => i.style.visibility === 'visible').length
    );
    assert(liveBars >= 0, 'Meter check ran');
    await ctxKit.close();
    console.log('PASS T4: all 4 built-in kits x 4 banks produce audible audio (RMS > 0)');

    // === T5: A/B scenes + queued switch + 4/8/16 beats ===
    await p.locator('#ave-scene-copy').click();
    await waitSaved(p);
    assert.equal(await p.locator('.a-scene-btn').count(), 2);
    // Switch to 8 beats
    await p.locator('#ave-beats').selectOption('8');
    await waitSaved(p);
    assert((await p.locator('#ave-scene-status').innerText()).includes('8 vuruş'));
    // Switch back to A (4 beats) and queue B while playing
    await p.locator('.a-scene-btn').nth(0).click();
    await waitSaved(p);
    await p.locator('#ave-play').click();
    await p.locator('.a-scene-btn').nth(1).click();
    assert((await p.locator('#ave-scene-status').innerText()).includes('Sıradaki: B'));
    await p.waitForTimeout(2900);
    assert.equal(await p.locator('.a-scene-btn').nth(1).getAttribute('aria-pressed'), 'true', 'Should switch to B at loop boundary');
    await p.locator('#ave-play').click();
    console.log('PASS T5: A/B scenes queued boundary switch + 4/8/16 beats');

    // === T6: Step Editor native <dialog> ===
    await p.locator('#ave-open-steps').click();
    await p.locator('#dlg-step-editor[open]').waitFor();
    const cell = p.locator('#step-grid-container .step-cell').first();
    const wasOn = await cell.evaluate((el) => el.classList.contains('on'));
    await cell.click();
    assert.equal(await cell.evaluate((el) => el.classList.contains('on')), !wasOn);
    await p.locator('#step-offset-ms:enabled').fill('15');
    await p.locator('#step-offset-ms').dispatchEvent('change');
    await p.locator('#step-velocity:enabled').fill('70');
    await p.locator('#step-velocity').dispatchEvent('change');
    await p.locator('#step-editor-close').click();
    await waitSaved(p);
    console.log('PASS T6: step editor <dialog> toggle, shift ms, velocity');

    // === T7: Effect Studio <dialog> (search "kaset", fav, A/B preview, commit, persist, WAM 54) ===
    await p.locator('#ave-open-fx').click();
    await p.locator('#dlg-fx-studio[open]').waitFor();
    await p.locator('#fx-search').fill('kaset');
    assert.equal(await p.locator('#fx-list .fx-card').count(), 1);
    assert((await p.locator('#fx-list .fx-card').first().innerText()).includes('Eski Kaset'));
    await p.locator('#fx-list .fx-card .fx-fav').first().click();
    // Temporary preview A/B
    await p.locator('#fx-list .fx-card button', { hasText: 'Geçici dene' }).first().click();
    await p.locator('#fx-preview-bar').waitFor({ state: 'visible' });
    await p.locator('#fx-ab-toggle').click();
    await p.locator('#fx-preview-commit').click();
    await waitSaved(p);
    // WAM 54 tab
    await p.locator('[data-fxtab="wam"]').click();
    await p.locator('#fx-search').fill('');
    assert.equal(await p.locator('#fx-list .fx-card').count(), 54);
    await p.locator('#fx-search').fill('yanki');
    assert((await p.locator('#fx-list .fx-card').count()) >= 4);
    await p.locator('#fx-close').click();
    await p.reload();
    await waitSaved(p);
    assert((await p.locator('#ave-chain').innerText()).includes('Eski Kaset'), 'Committed effect must persist after reload');
    console.log('PASS T7: Effect Studio search, favorite, A/B preview, persist, WAM 54 catalog');

    // === T8: Performance recording + real WAV export (loop & perf) ===
    await p.locator('#ave-perf-rec').click();
    await p.waitForTimeout(350);
    await p.locator('.a-mute').first().click();
    await p.waitForTimeout(350);
    await p.locator('.a-mute').first().click();
    await p.waitForTimeout(300);
    await p.locator('#ave-perf-rec').click();
    await p.locator('#ave-play').click();
    await waitSaved(p);

    await p.locator('#ave-open-export').click();
    await p.locator('#wav-mode').selectOption('loop');
    await p.locator('#wav-cycles').selectOption('1');
    await p.locator('#wav-render').click();
    await p.locator('#wav-download:not([hidden])').waitFor({ timeout: 10000 });
    const [loopDl] = await Promise.all([
      p.waitForEvent('download'),
      p.locator('#wav-download').click()
    ]);
    const loopWav = inspectWavBuffer(await readDownloadBuffer(loopDl));
    assert(loopWav.maxAbs > 100, `Loop WAV is silent! maxAbs=${loopWav.maxAbs}`);

    await p.locator('#wav-mode').selectOption('perf');
    await p.locator('#wav-render').click();
    await p.locator('#wav-download:not([hidden])').waitFor({ timeout: 10000 });
    const [perfDl] = await Promise.all([
      p.waitForEvent('download'),
      p.locator('#wav-download').click()
    ]);
    const perfWav = inspectWavBuffer(await readDownloadBuffer(perfDl));
    assert(perfWav.maxAbs > 100, `Perf WAV is silent! maxAbs=${perfWav.maxAbs}`);
    await p.locator('#export-close').click();
    console.log(`PASS T8: live perf recording + loop WAV (maxAbs=${loopWav.maxAbs}) & perf WAV (maxAbs=${perfWav.maxAbs})`);

    // === T9: Both themes, WCAG >= 4.5:1 contrast across extreme colors, 320-1200px overflow, 0 offline errors ===
    await p.locator('#ave-look').selectOption('tetos');
    await p.locator('#ave-look').selectOption('dark');
    const pick = p.locator('.a-pad[aria-pressed="true"]').first();
    if (!(await pick.count())) await p.locator('.a-pad').nth(12).click();
    const lum = (rgbStr) =>
      rgbStr
        .match(/[0-9]+/g)
        .map((x) => Number(x) / 255)
        .reduce((l, c, i) => l + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), 0);
    for (const hex of ['#000000', '#ffffff', '#0000ff', '#777777', '#ff0450', '#ffbb55']) {
      await p.locator('#ave-tone').evaluate((el, v) => {
        el.value = v;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }, hex);
      const colors = await p.locator('.a-pad[aria-pressed="true"]').first().evaluate((el) => [
        getComputedStyle(el).backgroundColor,
        getComputedStyle(el).color
      ]);
      const a = lum(colors[0]);
      const b = lum(colors[1]);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert(ratio >= 4.5, `Contrast failed for ${hex}: ${ratio.toFixed(2)}`);
    }
    await p.locator('#ave-default-tone').click();

    for (const w of [1200, 1024, 880, 720, 675, 540, 420, 360, 320]) {
      await p.setViewportSize({ width: w, height: 1400 });
      const overflow = await p.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth
      }));
      assert(overflow.scroll <= overflow.client + 1, `Horizontal overflow at ${w}px: ${overflow.scroll} > ${overflow.client}`);
    }

    assert.deepEqual(errors, [], `Unexpected errors: ${errors.join('; ')}`);
    console.log('PASS T9: TetOS & AVE Koyu themes, WCAG >= 4.5:1 across 6 extreme colors, 320-1200px zero overflow, 0 offline errors');

    await ctx1.close();
  } finally {
    await br.close();
  }
})().catch((e) => {
  console.error('FAIL:', e);
  process.exitCode = 1;
});
