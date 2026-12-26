const { chromium } = require('playwright');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const url = pathToFileURL(path.join(root, 'AVE-Loop-Studyo.html')).href;
const BRAVE = 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe';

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

async function readDownloadBuffer(download) {
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return Buffer.concat(chunks);
}

async function waitSaved(page) {
  await page.locator('#ave-status[data-state="ok"]').waitFor({ timeout: 6000 });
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

async function readWorkspaceFromIDB(page) {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('ave-loop-v1-db', 1);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('projects', 'readonly');
      const g = tx.objectStore('projects').get('workspace');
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
    const ctx = await br.newContext({ viewport: { width: 1180, height: 960 }, offline: true, acceptDownloads: true });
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

    // === T16: Default theme is TetOS 4.1; dark persists after reload ===
    assert.equal(await p.locator('#ave-look').inputValue(), 'tetos', 'Default theme must be tetos');
    assert.equal(await p.locator('#ave-loop-desk').getAttribute('data-look'), 'tetos');
    await p.locator('#ave-look').selectOption('dark');
    await waitSaved(p);
    await p.reload();
    await waitSaved(p);
    assert.equal(await p.locator('#ave-look').inputValue(), 'dark', 'Selected dark theme must persist');
    await p.locator('#ave-look').selectOption('tetos');
    await waitSaved(p);
    console.log('PASS T16: default theme is TetOS 4.1, dark persists across reload');

    // === T17: Opt-in Uzun tut (sustain) mode (OFF by default) + short vs long note duration + Step Editor duration slider ===
    assert.equal(await p.locator('#ave-sustain').getAttribute('aria-pressed'), 'false', 'Uzun tut must be OFF by default');
    await p.locator('.a-banks button').nth(2).click(); // Melodi
    // Enable Uzun tut and verify persistence
    await p.locator('#ave-sustain').click();
    await waitSaved(p);
    assert.equal(await p.locator('#ave-sustain').getAttribute('aria-pressed'), 'true');
    await p.reload();
    await waitSaved(p);
    assert.equal(await p.locator('#ave-sustain').getAttribute('aria-pressed'), 'true', 'Uzun tut setting must persist');
    await p.locator('.a-banks button').nth(2).click(); // Melodi
    await p.locator('.a-track .a-name').nth(2).click(); // select empty layer 3
    // Live sustain check: hold 'z' for 420ms and verify RMS > 0 while held
    await p.keyboard.down('z');
    let sustainedRms = 0;
    for (let i = 0; i < 6; i++) {
      await p.waitForTimeout(80);
      const r = await getRms(p);
      if (i >= 3) sustainedRms = Math.max(sustainedRms, r);
    }
    assert(sustainedRms > 0.001, `Sustained key hold should keep producing audio at t>=320ms (rms=${sustainedRms})`);
    await p.keyboard.up('z');
    await p.waitForTimeout(150);

    // Record short (~65ms) and long (~520ms) note
    await p.locator('#ave-rec').click();
    await p.keyboard.down('z');
    await p.waitForTimeout(65);
    await p.keyboard.up('z');
    await p.waitForTimeout(150);
    await p.keyboard.down('x');
    await p.waitForTimeout(520);
    await p.keyboard.up('x');
    await p.waitForTimeout(250);
    await p.locator('#ave-play').click();
    await waitSaved(p);

    const ws = await readWorkspaceFromIDB(p);
    const melEvents = ws.docs[0].scenes[0].layers[2].events;
    assert(melEvents.length >= 2, `Expected >=2 recorded melody notes, got ${melEvents.length}`);
    const shortD = melEvents[0].d;
    const longD = melEvents[1].d;
    assert(shortD != null && longD != null, `Expected event durations d to be recorded: ${JSON.stringify(melEvents)}`);
    assert(longD > shortD * 2.0, `Long press (${longD}) must be >2x short press (${shortD})`);

    // Step Editor duration slider check
    await p.locator('#ave-open-steps').click();
    await p.locator('#dlg-step-editor[open]').waitFor();
    const durSlider = p.locator('#step-duration');
    assert.equal(await durSlider.count(), 1);
    await p.locator('#step-editor-close').click();
    console.log(`PASS T17: press/release sustain (rms=${sustainedRms.toFixed(4)}) + recorded short=${shortD} vs long=${longD} steps + step duration slider`);

    // === T18: Real Looping phrases + Loop Tut latch ===
    await p.locator('.a-banks button').nth(3).click(); // Looplar
    await p.locator('#ave-loop-latch').click();
    assert.equal(await p.locator('#ave-loop-latch').getAttribute('aria-pressed'), 'true');
    const davulLoop = p.locator('.a-pad').nth(12);
    const gitarLoop = p.locator('.a-pad').nth(8);
    await davulLoop.click();
    await gitarLoop.click();
    assert(await davulLoop.evaluate((el) => el.classList.contains('latched')), 'Davul loop must be latched');
    assert(await gitarLoop.evaluate((el) => el.classList.contains('latched')), 'Gitar loop must be latched');
    await p.waitForTimeout(600);
    const loopRms = await getRms(p);
    assert(loopRms > 0.0005, `Latched loop must keep playing audio after 600ms (rms=${loopRms})`);
    await davulLoop.click(); // toggle off
    assert(!(await davulLoop.evaluate((el) => el.classList.contains('latched'))), 'Davul loop should unlatch on 2nd click');
    await p.keyboard.press('Escape'); // panic stop all latched loops
    assert(!(await gitarLoop.evaluate((el) => el.classList.contains('latched'))), 'Escape should stop latched loops');
    await p.locator('#ave-loop-latch').click();
    console.log(`PASS T18: real loop phrases + Loop Tut latch (rms=${loopRms.toFixed(4)}) + unlatch + Escape panic`);

    // === T19: >=8 kits (including Synthwave, Orkestra, 8-Bit, Anadolu) + per-layer kit persistence ===
    const totalKits = await p.locator('#ave-kit option').count();
    assert(totalKits >= 8, `Expected >=8 kits, got ${totalKits}`);
    for (let k = 4; k < 8; k++) {
      await p.locator('#ave-kit').selectOption(String(k));
      for (let b = 0; b < 4; b++) {
        await p.locator('.a-banks button').nth(b).click();
        await p.locator('.a-pad').nth(b === 0 ? 12 : 0).click();
        let rms = 0;
        for (let t = 0; t < 5 && rms <= 0.0005; t++) { await p.waitForTimeout(70); rms = Math.max(rms, await getRms(p)); }
        assert(rms > 0.0005, `Silent new kit=${k} bank=${b} (rms=${rms})`);
      }
    }
    await p.locator('.a-banks button').nth(2).click(); // Melodi
    await p.locator('#ave-layer-kit').selectOption('7'); // Anadolu override on Melodi
    await waitSaved(p);
    await p.reload();
    await waitSaved(p);
    assert.equal(await p.locator('#ave-layer-kit').inputValue(), '7', 'Per-layer kit override must persist');
    console.log(`PASS T19: ${totalKits} kits (kits 4..7 all audible across 4 banks) + per-layer kit persisted`);

    // === T20: WAV export with sustained notes + 8 kits + 320-1200px overflow ===
    await p.locator('#ave-open-export').click();
    await p.locator('#wav-mode').selectOption('loop');
    await p.locator('#wav-cycles').selectOption('1');
    await p.locator('#wav-render').click();
    await p.locator('#wav-download:not([hidden])').waitFor({ timeout: 10000 });
    const [dl] = await Promise.all([
      p.waitForEvent('download'),
      p.locator('#wav-download').click()
    ]);
    const wav = inspectWavBuffer(await readDownloadBuffer(dl));
    assert(wav.maxAbs > 100, `V3 WAV silent: maxAbs=${wav.maxAbs}`);
    await p.locator('#export-close').click();

    for (const w of [1200, 1024, 880, 720, 675, 540, 420, 360, 320]) {
      await p.setViewportSize({ width: w, height: 1500 });
      const ov = await p.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth
      }));
      assert(ov.scroll <= ov.client + 1, `Horizontal overflow at ${w}px: ${ov.scroll} > ${ov.client}`);
    }
    await p.setViewportSize({ width: 1180, height: 960 });
    console.log(`PASS T20: V3 WAV export (maxAbs=${wav.maxAbs}) + 320-1200px zero overflow`);

    // === T21: BPM mouse-wheel scroll + non-conflicting keyboard shortcuts ===
    const bpm0 = parseInt(await p.locator('#ave-bpm').innerText(), 10);
    await p.locator('.a-speed').dispatchEvent('wheel', { deltaY: -100, shiftKey: false, bubbles: true, cancelable: true });
    assert.equal(parseInt(await p.locator('#ave-bpm').innerText(), 10), bpm0 + 1, 'Scroll up should +1 BPM');
    await p.locator('.a-speed').dispatchEvent('wheel', { deltaY: -100, shiftKey: true, bubbles: true, cancelable: true });
    assert.equal(parseInt(await p.locator('#ave-bpm').innerText(), 10), bpm0 + 6, 'Shift+Scroll up should +5 BPM');
    await p.locator('.a-speed').dispatchEvent('wheel', { deltaY: 100, shiftKey: true, bubbles: true, cancelable: true });
    assert.equal(parseInt(await p.locator('#ave-bpm').innerText(), 10), bpm0 + 1, 'Shift+Scroll down should -5 BPM');

    // Keyboard shortcuts
    await p.keyboard.press('6'); // Bas sound palette
    assert.equal(await p.locator('.a-banks button').nth(1).getAttribute('aria-pressed'), 'true');
    await p.locator('.a-track .a-name').nth(1).click(); // select decoupled layer 2
    await p.keyboard.press('m'); // Mute layer 2
    assert.equal(await p.locator('.a-track').nth(1).getAttribute('data-muted'), 'true');
    await p.keyboard.press('m'); // Unmute layer 2
    assert.equal(await p.locator('.a-track').nth(1).getAttribute('data-muted'), 'false');
    await p.keyboard.press('h'); // Chord mode toggle
    assert.equal(await p.locator('#ave-chord').getAttribute('aria-pressed'), 'true');
    await p.keyboard.press(','); // Uzun tut toggle
    assert.equal(await p.locator('#ave-sustain').getAttribute('aria-pressed'), 'false');
    await p.keyboard.press(','); // back on
    assert.equal(await p.locator('#ave-sustain').getAttribute('aria-pressed'), 'true');
    await p.keyboard.press('l'); // Loop Tut toggle
    assert.equal(await p.locator('#ave-loop-latch').getAttribute('aria-pressed'), 'true');
    await p.keyboard.press('t'); // Metronome
    assert.equal(await p.locator('#ave-metronome').getAttribute('aria-pressed'), 'true');
    await p.keyboard.press('u'); // Wave view
    assert.equal(await p.locator('#ave-wave').getAttribute('aria-pressed'), 'true');
    await p.keyboard.press('u'); // Grid view
    assert.equal(await p.locator('#ave-grid').getAttribute('aria-pressed'), 'true');
    await p.keyboard.press('i'); // XY panel
    await p.locator('#ave-xy-panel').waitFor({ state: 'visible' });
    await p.keyboard.press('i');
    await p.keyboard.press('o'); // FX Studio modal
    await p.locator('#dlg-fx-studio[open]').waitFor();
    await p.keyboard.press('Escape');
    await p.keyboard.press('n'); // Step Editor modal
    await p.locator('#dlg-step-editor[open]').waitFor();
    await p.keyboard.press('Escape');
    await p.keyboard.press('Control+s'); // Export modal
    await p.locator('#dlg-export[open]').waitFor();
    await p.keyboard.press('Escape');
    const lastKitIdx = String((await p.locator('#ave-kit option').count()) - 1);
    await p.locator('#ave-kit').selectOption(lastKitIdx);
    await p.keyboard.press(']'); // Next kit wraps last -> 0
    assert.equal(await p.locator('#ave-kit').inputValue(), '0');
    await p.keyboard.press('['); // Prev kit wraps 0 -> last
    assert.equal(await p.locator('#ave-kit').inputValue(), lastKitIdx);

    // Verify 16 pad keys don't trigger shortcuts conflict
    await p.keyboard.press('7'); // Melodi
    assert.equal(await p.locator('.a-banks button').nth(2).getAttribute('aria-pressed'), 'true');

    assert.deepEqual(errors, [], `Errors: ${errors.join('; ')}`);
    console.log('PASS T21: BPM scroll (±1, Shift ±5) + full non-conflicting keyboard shortcuts + 0 errors');
    await ctx.close();
  } finally {
    await br.close();
  }
})().catch((e) => {
  console.error('FAIL:', e);
  process.exitCode = 1;
});
