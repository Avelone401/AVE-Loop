const fs = require('node:fs');
const path = require('node:path');

const appDir = __dirname;
const rootDir = path.resolve(appDir, '..');
const srcDir = path.join(appDir, 'src');
const outFile = path.join(rootDir, 'AVE-Loop-Studyo.html');

const jsOrder = [
  'data.js',
  'scales.js',
  'storage.js',
  'kits.js',
  'effects.js',
  'audio-engine.js',
  'live-fx.js',
  'mic-slice.js',
  'wav-export.js',
  'step-editor.js',
  'perf-recorder.js',
  'perf-log-modal.js',
  'synth-maker.js',
  'app.js',
];

const read = (p) => fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');

const template = read(path.join(srcDir, 'template.html'));
const styles = read(path.join(srcDir, 'styles.css'));
const wamPath = path.join(rootDir, 'Kaynak', 'wam-adaylari.json');
const wamJson = read(wamPath);
JSON.parse(wamJson); // validate

const jsParts = jsOrder.map((name) => {
  const code = read(path.join(srcDir, name));
  return `\n/* === ${name} === */\n${code}\n`;
});

const safeScript = (s) => s.replace(/<\/script/gi, '<\\/script');
const safeStyle = (s) => s.replace(/<\/style/gi, '<\\/style');

const bundleJs = `(() => {\n'use strict';\nconst WAM_CANDIDATES_RAW = ${wamJson.trim()};\n${jsParts.join('\n')}\n})();`;

let html = template;
if (!html.includes('/*__AVE_STYLES__*/') || !html.includes('/*__AVE_SCRIPT__*/')) {
  throw new Error('template.html is missing bundle placeholders');
}
html = html.replace('/*__AVE_STYLES__*/', () => safeStyle(styles));
html = html.replace('/*__AVE_SCRIPT__*/', () => safeScript(bundleJs));

fs.writeFileSync(outFile, html, 'utf8');
const bytes = Buffer.byteLength(html, 'utf8');
console.log(`Built ${path.basename(outFile)} (${(bytes / 1024).toFixed(1)} KB, ${jsOrder.length} modules)`);
