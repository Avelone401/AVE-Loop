const fs = require('node:fs');
const path = require('node:path');

const appDir = __dirname;
const rootDir = path.resolve(appDir, '..');
const srcDir = path.join(appDir, 'src');
const serbestDir = path.join(appDir, 'serbest');
const outFile = path.join(rootDir, 'AVE-Loop-Serbest.html');

const read = (p) => fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
const safeScript = (s) => s.replace(/<\/script/gi, '<\\/script');
const safeStyle = (s) => s.replace(/<\/style/gi, '<\\/style');

const template = read(path.join(serbestDir, 'template.html'));
const styles = read(path.join(serbestDir, 'styles.css'));

const jsOrder = [
  path.join(srcDir, 'scales.js'),
  path.join(srcDir, 'kits.js'),
  path.join(srcDir, 'effects.js'),
  path.join(serbestDir, 'storage-serbest.js'),
  path.join(serbestDir, 'mixer-engine.js'),
  path.join(serbestDir, 'perf-log.js'),
  path.join(serbestDir, 'serbest.js'),
];

const jsParts = jsOrder.map((p) => `\n/* === ${path.basename(p)} === */\n${read(p)}\n`);
const bundleJs = `(() => {\n'use strict';\n${jsParts.join('\n')}\n})();`;

let html = template;
if (!html.includes('/*__SERBEST_STYLES__*/') || !html.includes('/*__SERBEST_SCRIPT__*/')) {
  throw new Error('serbest/template.html is missing placeholders');
}
html = html.replace('/*__SERBEST_STYLES__*/', () => safeStyle(styles));
html = html.replace('/*__SERBEST_SCRIPT__*/', () => safeScript(bundleJs));

fs.writeFileSync(outFile, html, 'utf8');
console.log(`Built ${path.basename(outFile)} (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB)`);
