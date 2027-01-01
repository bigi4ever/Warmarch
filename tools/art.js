// The list of fingerprints of the detailed look's files (src/art.js). Run after any change under assets/models or assets/world.
//   node tools/art.js          writes it
//   node tools/art.js --check  only says whether it is up to date
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), out = path.join(root, 'src/art.js'), list = {};
const hash = (files) => { const h = crypto.createHash('sha1'); for (const f of files) h.update(path.basename(f)).update(fs.readFileSync(f)); return h.digest('hex').slice(0, 8); };
for (const d of fs.readdirSync(path.join(root, 'assets/models')).sort()) {
  const dir = path.join(root, 'assets/models', d); list['models/' + d] = hash([d + '.bin', 'color.webp', 'mix.webp', 'normal.webp'].map((f) => path.join(dir, f)));
}
for (const f of fs.readdirSync(path.join(root, 'assets/world')).sort()) list['world/' + f] = hash([path.join(root, 'assets/world', f)]);
const text = `// made by tools/art.js, not by hand: a fingerprint of each file of the detailed look. It is part of the
// address, so a phone keeps what it has and fetches only what changed
WM.ART = ${JSON.stringify(list, null, 1)};
WM.art = (p) => 'assets/' + p + '?h=' + (WM.ART[p] || WM.ART[p.slice(0, p.lastIndexOf('/'))]);
`;
if (process.argv.includes('--check')) { const ok = fs.existsSync(out) && fs.readFileSync(out, 'utf8') === text; console.log(ok ? 'all passed' : 'src/art.js is out of date: run node tools/art.js'); process.exit(ok ? 0 : 1); }
fs.writeFileSync(out, text); console.log(Object.keys(list).length + ' entries');
