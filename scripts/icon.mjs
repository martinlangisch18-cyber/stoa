// Zeichnet das App-Symbol mit der Saeule aus index.html: node scripts/icon.mjs   (braucht Edge, nur bei Aenderungen noetig)
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '..'), html = readFileSync(join(root, 'index.html'), 'utf8');
const a = html.indexOf('const LEAF='), b = html.indexOf('/* Leerer Platz');
const column = new Function(html.slice(a, b) + ';return column')();
const defs = '<linearGradient id="mOn"><stop stop-color="#fff0cd"/><stop offset=".45" stop-color="#e2cb9b"/><stop offset="1" stop-color="#8c7248"/></linearGradient><linearGradient id="bg" x2="0" y2="1"><stop stop-color="#1a231d"/><stop offset="1" stop-color="#0a0e10"/></linearGradient><linearGradient id="moon" x2="1" y2="1"><stop stop-color="#3b4238"/><stop offset="1" stop-color="#1c241e"/></linearGradient>';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>${defs}</defs><rect width="512" height="512" fill="url(#bg)"/><circle cx="256" cy="236" r="168" fill="url(#moon)"/><rect x="193" y="143" width="126" height="12" fill="#b99c67"/>${column(256, 424, 336, 150, 92, true, 5)}</svg>`;
const dir = mkdtempSync(join(tmpdir(), 'stoa-icon-')), edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
for (const s of [180, 192, 512]) {
  const f = join(dir, `${s}.html`);
  writeFileSync(f, `<style>html,body{margin:0;overflow:hidden}svg{display:block;width:${s}px;height:${s}px}</style>${svg}`);
  execFileSync(edge, ['--headless', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(dir, 'p')}`, '--force-device-scale-factor=1', `--window-size=${s},${s}`, `--screenshot=${join(root, 'icons', s + '.png')}`, pathToFileURL(f).href], { timeout: 25_000, stdio: 'ignore' });
}
console.log('Symbole geschrieben.');
