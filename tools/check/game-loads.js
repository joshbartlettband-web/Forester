// Browser check: `node tools/check/game-loads.js`
// Opens the game pages in headless Chromium and fails (exit 1) on any script error, console error,
// or missing local file. Needs Playwright: `playwright` or `playwright-core` (CI installs playwright-core
// and uses the runner's Chrome). Set CHROME_PATH to point at a browser if Playwright has none of its own.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('playwright-core')); }

const ROOT = path.resolve(__dirname, '..', '..');
const PAGES = ['prototypes/sitting/sitting.html', 'prototypes/survey/survey.html', 'prototypes/collision/collision.html', 'prototypes/collision/guide.html'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  let body = fs.readFileSync(file);
  // the pages are written as fragments (published inside a skeleton with a doctype and utf-8); add the doctype so the browser renders in standards mode
  if (file.endsWith('.html') && !/^\s*<!doctype/i.test(body.toString('utf8', 0, 64))) body = Buffer.concat([Buffer.from('<!doctype html>\n'), body]);
  res.end(body);
});

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const problems = [], warnings = [];
  for (const rel of PAGES) {
    if (!fs.existsSync(path.join(ROOT, rel))) continue;
    const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
    page.on('pageerror', e => problems.push(`${rel}: script error: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`${rel}: console error: ${m.text()}`); });
    page.on('response', r => { if (r.url().startsWith(base) && r.status() >= 400) problems.push(`${rel}: missing file ${r.url().slice(base.length)}`); });
    page.on('requestfailed', r => { (r.url().startsWith(base) ? problems : warnings).push(`${rel}: could not load ${r.url()}`); });
    try { await page.goto(base + rel, { waitUntil: 'load', timeout: 30000 }); await page.waitForTimeout(1500); }
    catch (e) { problems.push(`${rel}: did not load: ${e.message}`); }
    console.log(`${rel}: opened`);
    await page.close();
  }
  await browser.close(); server.close();
  for (const w of warnings) console.warn(`warning (outside the repo): ${w}`);
  if (problems.length) { console.error(`\n${problems.length} problem${problems.length > 1 ? 's' : ''}:`); for (const p of problems) console.error(`  - ${p}`); process.exit(1); }
  console.log('\nAll pages loaded without errors.');
})().catch(e => { console.error(e); server.close(); process.exit(1); });
