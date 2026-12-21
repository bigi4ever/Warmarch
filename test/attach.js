// Every unit model: no part may float. Each part must touch another part that moves with it
// (same animation group), or the body for the body's own parts. Run: node test/attach.js
// Needs Playwright with Chromium. Serves the folder itself on a free port.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
// single-part groups that hang off the body on purpose (plumes, capes, wheels, thrown stones); tails are checked
const ALLOWED = new Set(['plume', 'cape', 'spin', 'throw']);

const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

server.listen(0, async () => {
  const port = server.address().port;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 800, height: 400 } });
  const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.goto(`http://localhost:${port}/index.html?nosw=1`);
  await pg.waitForFunction(() => window.WM && WM.R3 && WM.R3._model && WM.R3._GEO && WM.R3._GEO.box, null, { timeout: 20000 });
  const bad = await pg.evaluate((allowed) => {
    allowed = new Set(allowed);
    // is local point p inside the unit shape of this geometry (grown by e)?
    const inside = (geo, [x, y, z], e) => {
      const ay = Math.abs(y);
      switch (geo) {
        case 'sph': case 'head': case 'gem': case 'oct': return Math.hypot(x, y, z) <= 0.5 + e;
        case 'cyl': case 'disc': return ay <= 0.5 + e && Math.hypot(x, z) <= 0.5 + e;
        case 'torso': return ay <= 0.5 + e && Math.hypot(x, z) <= 0.36 + 0.14 * (y + 0.5) + e;
        case 'cone': case 'pyr': return ay <= 0.5 + e && Math.hypot(x, z) <= 0.5 * (0.5 - y) * (geo === 'pyr' ? 1.42 : 1) + e;
        case 'cap': { const yy = 2 * y, cy = Math.max(-0.5, Math.min(0.5, yy)); return Math.hypot(x, yy - cy, z) <= 0.5 + e; }
        default: return Math.max(Math.abs(x), ay, Math.abs(z)) <= 0.5 + e;
      }
    };
    const xf = (e, [x, y, z]) => [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
    const out = [];
    for (const t of Object.keys(WM.UNITS)) {
      const parts = WM.R3._model(t).parts;
      const inv = parts.map((p) => p.m.clone().invert().elements);
      // sample each part: its mesh corners and points along its three middle lines
      const pts = parts.map((p) => {
        const g = WM.R3._GEO[p.geo], a = g.attributes.position, e = p.m.elements, vs = [];
        for (let i = 0; i < a.count; i++) vs.push(xf(e, [a.getX(i), a.getY(i), a.getZ(i)]));
        for (let k = -5; k <= 5; k++) for (const lp of [[k / 10, 0, 0], [0, k / 10, 0], [0, 0, k / 10]]) vs.push(xf(e, lp));
        return vs;
      });
      const touch = (i, j) => pts[i].some((v) => inside(parts[j].geo, xf(inv[j], v), 0.12));
      const grp = (p) => p.anim || 'body';
      const rigid = (g) => g === 'body' || g === 'bob';
      parts.forEach((p, i) => {
        if (p.kind === 'glow' && p.anim === 'bob') return; // the level gem floats on purpose
        let own = false, any = false;
        parts.forEach((q, j) => {
          if (i === j || !(touch(i, j) || touch(j, i))) return;
          any = true;
          if (grp(q) === grp(p) || (rigid(grp(q)) && rigid(grp(p)))) own = true;
        });
        const at = [...p.m.elements.slice(12, 15)].map((v) => v.toFixed(2)).join(',');
        if (!any) out.push(`${t}: ${p.geo} on ${grp(p)} floats at (${at})`);
        else if (!own && !allowed.has(grp(p))) out.push(`${t}: ${p.geo} on ${grp(p)} touches only parts that move differently, at (${at})`);
      });
    }
    return out;
  }, [...ALLOWED]);
  await b.close(); server.close();
  if (errs.length) console.log('page errors:\n  ' + errs.join('\n  '));
  if (bad.length) { console.log('loose parts:\n  ' + bad.join('\n  ')); process.exit(1); }
  console.log('all parts attached');
});
