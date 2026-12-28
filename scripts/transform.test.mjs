import test from 'node:test';
import assert from 'node:assert/strict';
import { merge, night } from './transform.mjs';

const T = (s, m) => new Date(Date.parse(s) + m * 60_000).toISOString();
function sleep(start, parts, { off = '3600s', offEnd = off, main = true } = {}) {
  let m = 0;
  const stages = parts.map(([type, d]) => ({ type, startTime: T(start, m), endTime: T(start, m += d) }));
  return { sleep: { interval: { startTime: start, startUtcOffset: off, endTime: T(start, m), endUtcOffset: offEnd }, stages,
    metadata: main == null ? {} : { mainSleep: main },
    summary: { minutesAsleep: String(Math.round(parts.filter(p => p[0] !== 'AWAKE').reduce((a, p) => a + p[1], 0))) } } };
}
const N = [['AWAKE', 10], ['LIGHT', 200], ['DEEP', 90], ['REM', 100]];
const D = (y, m, d) => ({ year: y, month: m, day: d });

test('Nacht ueber Mitternacht', () => {
  const n = night(sleep('2026-01-10T22:30:00Z', N).sleep);
  assert.deepEqual(n, { d: '2026-01-11', seg: [[0, 0, 10], [2, 10, 200], [3, 210, 90], [1, 300, 100]], ph: [10, 100, 200, 90], sleep: 390, len: 400, bed: 1410 });
});
test('Einschlafen nach Mitternacht ergibt bed ueber 1440', () =>
  assert.equal(night(sleep('2026-01-11T00:15:00Z', N).sleep).bed, 1515));
test('Zeitumstellung: Bettzeit nach Ortszeit, Laenge nach echter Dauer', () => {
  const n = night(sleep('2026-03-28T22:00:00Z', N, { off: '3600s', offEnd: '7200s' }).sleep);
  assert.deepEqual([n.d, n.bed, n.len], ['2026-03-29', 1380, 400]);
});
test('halbe Minuten bleiben lueckenlos', () => {
  const n = night(sleep('2026-01-10T22:00:00Z', [['LIGHT', 10.5], ['AWAKE', .2], ['LIGHT', 20.5], ['DEEP', 30.5], ['REM', 9.3]]).sleep);
  let t = 0; for (const [, a, m] of n.seg) { assert.equal(a, t); t += m; }
  assert.equal(t, n.len); assert.equal(n.ph.reduce((a, b) => a + b), n.len);
});
test('Schlaf ohne Phasen behaelt die Dauer', () => {
  const n = night(sleep('2026-01-10T22:00:00Z', [['ASLEEP', 400]]).sleep);
  assert.deepEqual([n.seg, n.ph, n.sleep], [null, null, 400]);
});
test('Weiterschlafen nach langer Wachphase gehoert zur Nacht', () => {
  const nap = (t, p) => { const s = sleep(t, p, { main: null }); s.sleep.metadata = { nap: true }; return s; };
  const a = sleep('2026-01-10T21:10:00Z', [['LIGHT', 300], ['DEEP', 110]]), b = nap('2026-01-11T06:50:00Z', [['LIGHT', 60], ['REM', 30]]);
  for (const l of [[a, b], [b, a]]) {
    const r = merge([], { sleep: l }); assert.equal(r.length, 1);
    assert.deepEqual([r[0].sleep, r[0].len, r[0].ph], [500, 670, [170, 30, 360, 110]]);
    assert.deepEqual(r[0].seg.map(x => x[0]), [2, 3, 0, 2, 1]);
  }
  assert.equal(merge([], { sleep: [a, nap('2026-01-11T12:00:00Z', [['LIGHT', 60]])] })[0].sleep, 410); // Mittagsschlaf
  assert.equal(merge([], { sleep: [a, nap('2026-01-11T08:30:00Z', [['LIGHT', 60]])] })[0].sleep, 410); // mehr als 4 Stunden wach
  const c = merge([], { sleep: [a, nap('2026-01-11T06:50:00Z', [['ASLEEP', 90]])] })[0]; assert.deepEqual([c.sleep, c.seg], [500, null]);
});
test('kurzer Abschnitt vor Mitternacht zaehlt zur folgenden Nacht', () => {
  const r = merge([], { sleep: [sleep('2026-01-10T20:00:00Z', [['LIGHT', 100]], { main: null }), sleep('2026-01-11T00:00:00Z', N)] });
  assert.deepEqual([r.length, r[0].d, r[0].bed, r[0].sleep], [1, '2026-01-11', 1260, 490]);
});
test('Nickerchen zaehlen nicht, laengste Nacht gewinnt', () => {
  const r = merge([], { sleep: [sleep('2026-01-11T13:00:00Z', [['LIGHT', 200]], { main: false }), sleep('2026-01-11T15:00:00Z', [['LIGHT', 40]], { main: null }),
    sleep('2026-01-10T22:00:00Z', N), sleep('2026-01-11T07:00:00Z', [['LIGHT', 30]])] });
  assert.equal(r.length, 1); assert.equal(r[0].sleep, 420);
});
test('Luecken werden mit leeren Tagen gefuellt', () => {
  const r = merge([], { sleep: [sleep('2026-01-10T22:00:00Z', N), sleep('2026-01-13T22:00:00Z', N)] });
  assert.deepEqual(r.map(x => x.d), ['2026-01-11', '2026-01-12', '2026-01-13', '2026-01-14']);
  assert.equal(r[1].sleep, null);
});
test('NaN und Text: te bleibt null, spaeter Abweichung', () => {
  const t = b => ({ 'daily-sleep-temperature-derivations': [{ dailySleepTemperatureDerivations: { date: D(2026, 1, 11), nightlyTemperatureCelsius: 34.5, baselineTemperatureCelsius: b } }],
    'daily-resting-heart-rate': [{ dailyRestingHeartRate: { date: D(2026, 1, 11), beatsPerMinute: '58' } }] });
  const a = merge([], t('NaN')); assert.deepEqual([a[0].te, a[0].rhr], [null, 58]);
  assert.equal(merge(a, t(34.2))[0].te, .3);
});
test('Nachtrag ersetzt alte Werte, fehlende Antworten loeschen nichts', () => {
  const a = merge([], { sleep: [sleep('2026-01-10T22:00:00Z', N)] });
  assert.deepEqual(merge(a, {}), a);
  const b = merge(a, { sleep: [sleep('2026-01-10T22:00:00Z', [...N, ['LIGHT', 30]])] });
  assert.equal(b[0].sleep, 420); assert.equal(b.length, 1);
});
test('Puls: Reihenfolge egal, Luecken null, Nachtrag ohne Puls behaelt ihn', () => {
  const s = sleep('2026-01-10T22:00:00Z', [['LIGHT', 9]]), p = (m, v) => ({ startTime: T('2026-01-10T22:00:00Z', m), heartRate: { beatsPerMinuteAvg: v } });
  s.sleep.hr = [p(8, 61.6), p(2, 55.2), p(0, 58), p(400, 99)];
  const a = merge([], { sleep: [s] }); assert.deepEqual(a[0].hr, [58, 55, null, null, 62]);
  assert.deepEqual(merge(a, { sleep: [sleep('2026-01-10T22:00:00Z', [['LIGHT', 9]])] })[0].hr, a[0].hr);
  s.sleep.hr = []; assert.equal(merge([], { sleep: [s] })[0].hr, null);
});
test('ohne Daten leer', () => assert.deepEqual(merge([], {}), []));
