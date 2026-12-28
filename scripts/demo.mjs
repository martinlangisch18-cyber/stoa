// Erfundene Naechte zum Testen, gleicher Zufall wie im urspruenglichen Entwurf.
export function demo(count, gaps = false) {
  const TOT = 400, now = new Date(), D = [];
  let s = 20261; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, N = () => (R() + R() + R() - 1.5) / .87;
  for (let i = 0; i < TOT; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (TOT - 1 - i)), we = d.getDay() % 6 == 0;
    const wave = Math.sin(i / 21) * .6 + Math.sin(i / 57 + 1), target = 425 + i * .05 + (we ? 42 : 0) + wave * 10 + N() * 36;
    const seg = []; let t = 0, c = 0; const push = (k, m) => { m = Math.max(2, Math.round(m)); seg.push([k, t, m]); t += m; };
    push(0, 4 + R() * 10);
    while (t < target) { push(2, 14 + R() * 14); push(3, Math.max(5, 40 - c * 11 + N() * 7)); push(2, 18 + R() * 16); push(1, 9 + c * 8 + N() * 4); if (R() < .55) push(0, 2 + R() * 7); c++; }
    const ph = [0, 0, 0, 0]; seg.forEach(x => ph[x[0]] += x[2]);
    const sleep = ph[1] + ph[2] + ph[3], bed = Math.round((we ? 1425 : 1390) + N() * 24);
    D.push({ d: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, seg, ph, sleep, bed, len: t,
      hrv: Math.round(46 + i * .012 + wave * 3 + (sleep - 440) * .045 + N() * 5), rhr: Math.round(61 - i * .008 - wave * 1.2 - (sleep - 440) * .012 + N() * 1.6),
      ox: 95.8 + N() * .6, br: 14.3 + N() * .5, te: N() * .22 });
  }
  // Puls mit eigenem Zufall, damit die uebrigen Beispielwerte gleich bleiben
  let z = 77; const Q = () => { z = (z * 16807) % 2147483647; return z / 2147483647; };
  for (const x of D) { let v = x.rhr + 4; x.hr = Array.from({ length: Math.ceil(x.len / 2) }, (_, i) => {
    const k = x.seg.find(q => i * 2 < q[1] + q[2])?.[0] ?? 0;
    v += (x.rhr + [13, 3, -2, -5][k] - v) * .3 + (Q() - .5) * 4; return Math.round(v + (Q() < .02 ? 9 : 0)); }); }
  const out = count > 0 ? D.slice(-count) : [];
  if (gaps) out.forEach((x, i) => {
    const k = out.length - 1 - i;
    if (k % 9 == 2 || k % 9 == 3) for (const f in x) { if (f != 'd') x[f] = null; } // Band nicht getragen
    if (k % 9 == 5) x.hrv = x.te = null;                                              // Einzelwerte fehlen
    if (k % 9 == 0) {                                                                 // lange wach, dann weitergeschlafen
      const j = Math.floor(x.seg.length * .7), t = x.seg[j][1], w = 170;
      x.seg = [...x.seg.slice(0, j), [0, t, w], ...x.seg.slice(j).map(([p, s, m]) => [p, s + w, m])]; x.ph[0] += w; x.len += w;
      x.hr.splice(Math.round(t / 2), 0, ...Array.from({ length: w / 2 }, (_, i) => x.rhr + 12 + i % 5));
    }
    if (k % 9 == 1 && x.hr) x.hr.fill(null, 60, 110);                                 // Pulsluecke
    if (k % 9 == 7) x.hr = null;                                                      // kein Puls
    if (k % 9 == 6) x.seg = x.ph = null;                                              // keine Phasen erkannt
  });
  return { updated: new Date().toISOString(), demo: true, nights: out };
}
