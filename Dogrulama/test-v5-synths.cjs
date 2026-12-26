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
  await page.locator('#ave-status[data-state="ok"]').waitFor({ timeout: 8000 });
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

async function waitAudible(page, label) {
  let rms = 0;
  for (let i = 0; i < 6 && rms <= 0.0005; i++) {
    await page.waitForTimeout(70);
    rms = Math.max(rms, await getRms(page));
  }
  assert(rms > 0.0005, `Silent ${label} (rms=${rms})`);
  return rms;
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

async function checkElementOverflow(page, label) {
  const res = await page.evaluate(() => {
    const docOv = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
    const clipped = [];
    document.querySelectorAll('#ave-loop-desk button, #ave-loop-desk select, #ave-loop-desk .a-track, #ave-loop-desk .a-panel').forEach((el) => {
      if (el.offsetParent === null) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (el.scrollWidth > el.clientWidth + 2) {
        clipped.push(`${el.tagName}#${el.id || el.className}(${el.scrollWidth}>${el.clientWidth})`);
      }
    });
    return { docOv, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, clipped };
  });
  assert(!res.docOv, `${label}: horizontal overflow ${res.sw} > ${res.cw}`);
  assert.deepEqual(res.clipped, [], `${label}: clipped elements: ${res.clipped.join(', ')}`);
}

(async () => {
  const br = await chromium.launch({
    executablePath: BRAVE,
    headless: true,
    args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required']
  });
  try {
    const ctx = await br.newContext({ viewport: { width: 1200, height: 960 }, offline: true, acceptDownloads: true });
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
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

    // === M1: Full 16-pad Çan (Bell) pitched keyboard ===
    assert.equal(await p.locator('.a-banks button').count(), 7, 'Expected 7 sound banks');
    await p.locator('.a-banks button').nth(4).click(); // Çan
    const bellPad0 = await p.locator('.a-pad').nth(0).innerText();
    assert(bellPad0.includes('Do'), `Expected pitched bell pad label containing Do, got: ${bellPad0}`);
    await p.locator('#ave-oct-up').click();
    const bellPad0Up = await p.locator('.a-pad').nth(0).innerText();
    assert(bellPad0Up !== bellPad0 && bellPad0Up.includes('5'), `Expected octave-shifted bell label (5), got: ${bellPad0Up}`);
    await p.locator('#ave-oct-down').click(); // back to Okt 0
    for (const k of ['0', '8', '10']) {
      await p.locator('#ave-kit').selectOption(k);
      await p.locator('.a-pad').nth(0).click();
      await waitAudible(p, `Çan kit=${k}`);
    }
    // Verify step editor also shows Çan, 808, Synth options
    await p.locator('#ave-open-steps').click();
    assert.equal(await p.locator('#step-sound-select option').count(), 7, 'Step editor should list all 7 sound banks');
    await p.locator('#step-sound-select').selectOption('4'); // Çan
    await p.locator('.step-row').nth(1).locator('.step-cell').nth(0).click();
    await p.locator('#step-editor-close').click();
    console.log('PASS M1: Full 16-pad Çan keyboard (pitched labels, octave shift, audible across Akustik/Phonk/Ambient, step editor)');

    // === M2: Full 16-pad 808 pitched keyboard ===
    await p.locator('.a-banks button').nth(5).click(); // 808
    const b808Pad0 = await p.locator('.a-pad').nth(0).innerText();
    assert(b808Pad0.includes('Do'), `Expected pitched 808 label containing Do, got: ${b808Pad0}`);
    await p.locator('#ave-oct-down').click(); // Okt -1
    const b808Pad0Down = await p.locator('.a-pad').nth(0).innerText();
    assert(b808Pad0Down.includes('1'), `Expected low octave 808 label (Do1), got: ${b808Pad0Down}`);
    await p.locator('#ave-oct-up').click(); // back to Okt 0
    for (const k of ['2', '8', '9']) {
      await p.locator('#ave-kit').selectOption(k);
      await p.locator('.a-pad').nth(0).click();
      await waitAudible(p, `808 kit=${k}`);
    }
    await p.locator('.a-track .a-name').nth(1).click(); // layer 2
    await p.locator('#ave-open-steps').click();
    await p.locator('#step-sound-select').selectOption('5'); // 808
    await p.locator('.step-row').nth(1).locator('.step-cell').nth(4).click();
    await p.locator('#step-editor-close').click();
    console.log('PASS M2: Full 16-pad 808 keyboard (low register, octave shift, audible across 808/Phonk/Trap)');

    // === M3: 14 diverse sound profiles (8..13 all audible + persisted) ===
    assert.equal(await p.locator('#ave-kit option').count(), 14, 'Expected 14 kits in #ave-kit');
    assert.equal(await p.locator('#ave-layer-kit option').count(), 15, 'Expected 15 options (Proje seti + 14 kits) in #ave-layer-kit');
    for (let k = 8; k < 14; k++) {
      await p.locator('#ave-kit').selectOption(String(k));
      for (const b of [0, 1, 2, 4, 5]) {
        await p.locator('.a-banks button').nth(b).click();
        await p.locator('.a-pad').nth(b === 0 ? 12 : 0).click();
        await waitAudible(p, `kit=${k} bank=${b}`);
      }
    }
    await p.locator('#ave-kit').selectOption('8'); // Phonk
    await p.locator('#ave-layer-kit').selectOption('11'); // Acid override on layer 2
    await waitSaved(p);
    await p.reload();
    await waitSaved(p);
    assert.equal(await p.locator('#ave-kit').inputValue(), '8', 'Global kit Phonk must persist');
    assert.equal(await p.locator('#ave-layer-kit').inputValue(), '11', 'Layer kit Acid must persist');
    console.log('PASS M3: 14 sound profiles (6 new kits 8..13 audible across Davul/Bas/Melodi/Çan/808) + reload persistence');

    // === M4: Synth Yapma Makinesi end-to-end ===
    await p.locator('#ave-open-synth').click();
    await p.locator('#dlg-synth[open]').waitFor();
    assert.equal(await p.locator('#sy-patch-select option').count(), 8, 'Expected 8 starter synth presets');
    await p.locator('#sy-new').click();
    await p.locator('#sy-name').fill('Test Synthim');
    await p.locator('#sy-osc1-type').selectOption('sawtooth');
    await p.locator('#sy-fm-amount').fill('48');
    await p.locator('#sy-fm-amount').dispatchEvent('input');
    await p.locator('#sy-cutoff').fill('3200');
    await p.locator('#sy-cutoff').dispatchEvent('input');
    await p.locator('#sy-pitch-drop').fill('30');
    await p.locator('#sy-pitch-drop').dispatchEvent('input');
    await p.locator('#sy-drive').fill('40');
    await p.locator('#sy-drive').dispatchEvent('input');
    await p.locator('#sy-save').click();
    await p.locator('[data-sy-note="0"]').click();
    await waitAudible(p, 'Synth audition Do');
    await p.locator('[data-sy-note="chord"]').click();
    await waitAudible(p, 'Synth audition Akor');
    // Check dialog overflow at 1180px and 360px
    await p.setViewportSize({ width: 360, height: 900 });
    await p.waitForTimeout(60);
    await checkElementOverflow(p, 'dlg-synth@360px');
    await p.setViewportSize({ width: 1200, height: 960 });
    // Test randomizer then save name back & use patch
    await p.locator('#sy-random').click();
    await waitAudible(p, 'Synth randomizer');
    await p.locator('#sy-name').fill('Test Synthim');
    await p.locator('#sy-use-btn').click();
    assert.equal(await p.locator('#dlg-synth[open]').count(), 0, '#dlg-synth should close after Bu Synth ile Çal');
    assert.equal(await p.locator('.a-banks button').nth(6).getAttribute('aria-pressed'), 'true', 'Synth bank should be active');
    assert(!(await p.locator('#ave-synth-bar').isHidden()), '#ave-synth-bar should be visible');
    assert.equal(await p.locator('#ave-synth-select option:checked').innerText(), 'Test Synthim');

    // Add a custom synth note in Step Editor onto layer 3
    await p.locator('.a-track .a-name').nth(2).click();
    await p.locator('#ave-open-steps').click();
    await p.locator('#step-sound-select').selectOption('6'); // Synth
    await p.locator('.step-row').nth(1).locator('.step-cell').nth(2).click();
    await p.locator('#step-editor-close').click();
    await waitSaved(p);

    // Verify IDB persisted custom synth patch + ev.sy
    const ws = await readWorkspaceFromIDB(p);
    const savedDoc = ws.docs[0];
    assert(savedDoc.synthPatches.some((x) => x.name === 'Test Synthim'), 'Custom synth must persist in IDB');
    const syEv = savedDoc.scenes[0].layers[2].events.find((e) => e.b === 6);
    assert(syEv && syEv.sy, 'Custom synth step event must preserve b=6 and sy patch id');

    // Reload and verify UI remembers custom synth
    await p.reload();
    await waitSaved(p);
    assert.equal(await p.locator('.a-banks button').nth(6).getAttribute('aria-pressed'), 'true');
    assert.equal(await p.locator('#ave-synth-select option:checked').innerText(), 'Test Synthim');

    // Export WAV containing Çan + 808 + Custom Synth + Phonk/Acid layers
    await p.locator('#ave-open-export').click();
    await p.locator('#wav-mode').selectOption('loop');
    await p.locator('#wav-cycles').selectOption('1');
    await p.locator('#wav-render').click();
    await p.locator('#wav-download:not([hidden])').waitFor({ timeout: 10000 });
    const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#wav-download').click()]);
    const wav = inspectWavBuffer(await readDownloadBuffer(dl));
    assert(wav.maxAbs > 100, `V5 WAV silent: maxAbs=${wav.maxAbs}`);
    await p.locator('#export-close').click();
    console.log(`PASS M4: Synth Yapma Makinesi end-to-end (presets, edit, audition, randomize, persist, ev.sy, WAV maxAbs=${wav.maxAbs})`);

    // === M5: Strict responsive element-level overflow + dark mode + shortcut '.' ===
    for (const w of [1200, 880, 675, 420, 360, 320]) {
      await p.setViewportSize({ width: w, height: 1500 });
      await p.waitForTimeout(40);
      await checkElementOverflow(p, `studio@${w}px`);
    }
    await p.setViewportSize({ width: 1200, height: 960 });
    await p.locator('#ave-look').selectOption('dark');
    await p.keyboard.press('.');
    await p.locator('#dlg-synth[open]').waitFor();
    await p.keyboard.press('Escape');
    assert.deepEqual(errors, [], `Errors: ${errors.join('; ')}`);
    console.log('PASS M5: strict 320-1200px zero overflow + dark mode + "." shortcut + 0 errors');

    await ctx.close();
  } finally {
    await br.close();
  }
})();
