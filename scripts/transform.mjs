// Reine Umrechnung: Antworten der Google Health API -> Naechte im Format der App (siehe HANDOFF.md).
// Unterschiede zu den Beispieldaten: d ist 'JJJJ-MM-TT', fehlende Werte sind null, rec berechnet die App.
const PHASE = { AWAKE: 0, REM: 1, LIGHT: 2, DEEP: 3 };
export const HR_STEP = 2;
const MIN = 60_000, DAY = 86_400_000;
export const DAILY = {
  'daily-heart-rate-variability': ['dailyHeartRateVariability', v => ({ hrv: round(v.averageHeartRateVariabilityMilliseconds) })],
  'daily-resting-heart-rate': ['dailyRestingHeartRate', v => ({ rhr: round(v.beatsPerMinute) })],
  'daily-oxygen-saturation': ['dailyOxygenSaturation', v => ({ ox: num(v.averagePercentage) })],
  'daily-respiratory-rate': ['dailyRespiratoryRate', v => ({ br: num(v.breathsPerMinute) })],
  'daily-sleep-temperature-derivations': ['dailySleepTemperatureDerivations', v => {
    const n = num(v.nightlyTemperatureCelsius), b = num(v.baselineTemperatureCelsius);
    return { te: n == null || b == null ? null : Math.round((n - b) * 100) / 100 };
  }],
};
// Google schickt Zahlen teils als Text und fehlende Vergleichswerte als "NaN".
function num(v) { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; }
function round(v) { const n = num(v); return n == null ? null : Math.round(n); }
const local = (t, off) => Date.parse(t) + (parseFloat(off) || 0) * 1000;
const iso = ms => new Date(ms).toISOString().slice(0, 10);
const pad = n => String(n).padStart(2, '0');
const empty = d => ({ d, seg: null, ph: null, sleep: null, bed: null, len: null, hrv: null, rhr: null, ox: null, br: null, te: null, hr: null });

export function night(s) {
  const { startTime, startUtcOffset, endTime, endUtcOffset } = s.interval;
  const t0 = Date.parse(startTime), at = t => Math.round((Date.parse(t) - t0) / MIN);
  const d = iso(local(endTime, endUtcOffset));
  const out = { d, seg: null, ph: null, sleep: round(s.summary?.minutesAsleep), len: at(endTime),
    bed: Math.round((local(startTime, startUtcOffset) - (Date.parse(d) - DAY)) / MIN) };
  if (s.hr) {
    // Puls im Schlaf: ein Mittelwert je HR_STEP Minuten ab Einschlafbeginn, null bei Luecken.
    const hr = Array(Math.ceil(out.len / HR_STEP)).fill(null);
    for (const p of s.hr) { const i = Math.round((Date.parse(p.startTime) - t0) / MIN / HR_STEP); if (i >= 0 && i < hr.length) hr[i] = round(p.heartRate?.beatsPerMinuteAvg); }
    out.hr = hr.some(v => v != null) ? hr : null;
  }
  const st = [...(s.stages ?? [])].sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
  if (st.length && st.every(x => x.type in PHASE)) {
    out.seg = []; out.ph = [0, 0, 0, 0];
    for (const x of st) {
      const k = PHASE[x.type], a = at(x.startTime), m = at(x.endTime) - a, last = out.seg.at(-1);
      if (m <= 0) continue;
      if (last && last[0] === k && last[1] + last[2] === a) last[2] += m; else out.seg.push([k, a, m]);
      out.ph[k] += m;
    }
    out.sleep = out.ph[1] + out.ph[2] + out.ph[3];
  }
  return out;
}

// Nickerchen zaehlen nicht als Nacht. Ohne Kennzeichnung gilt Schlaf ab 3 Stunden als Nacht.
export const isNight = s => s.metadata?.mainSleep === true || (s.metadata?.mainSleep == null && !s.metadata?.nap && num(s.summary?.minutesAsleep) >= 180);

// Wer nachts lange wach liegt, bekommt von Google mehrere Abschnitte, die spaeteren als Nickerchen markiert.
// Abschnitte mit hoechstens 4 Stunden Abstand, die zwischen 20 und 12 Uhr beginnen, gehoeren zu einer Nacht. Die Pause zaehlt als wach.
const PAUSE = 240, S0 = s => Date.parse(s.interval.startTime), S1 = s => Date.parse(s.interval.endTime);
const nachts = s => { const h = new Date(local(s.interval.startTime, s.interval.startUtcOffset)).getUTCHours(); return h >= 20 || h < 12; };
export const nightDay = s => iso(local(s.interval.endTime, s.interval.endUtcOffset));
function join(a, b) {
  const st = s => s.stages?.length && s.stages.every(x => x.type in PHASE) ? s.stages : null, x = st(a), y = st(b);
  return { ...a, interval: { ...a.interval, endTime: b.interval.endTime, endUtcOffset: b.interval.endUtcOffset }, metadata: { ...a.metadata, mainSleep: true, nap: false },
    stages: x && y ? [...x, { type: 'AWAKE', startTime: a.interval.endTime, endTime: b.interval.startTime }, ...y] : [],
    summary: { minutesAsleep: (num(a.summary?.minutesAsleep) ?? 0) + (num(b.summary?.minutesAsleep) ?? 0) } };
}
/** Schlafdatenpunkte -> ein Datenpunkt je Nacht, zusammengehoerige Abschnitte verbunden. */
export function nights(points) {
  const all = points.map(p => p.sleep).filter(Boolean).sort((a, b) => S0(a) - S0(b)), main = new Map();
  for (const s of all) if (isNight(s) && night(s).sleep > (main.has(nightDay(s)) ? night(main.get(nightDay(s))).sleep : 0)) main.set(nightDay(s), s);
  const taken = new Set(main.values());
  return [...main.values()].map(m => {
    let n = m; const i = all.indexOf(m), fits = (a, b) => S0(b) >= S1(a) && S0(b) - S1(a) <= PAUSE * MIN;
    for (let k = i + 1; k < all.length && !taken.has(all[k]) && nachts(all[k]) && fits(n, all[k]); k++) { taken.add(all[k]); n = join(n, all[k]); }
    for (let k = i - 1; k >= 0 && !taken.has(all[k]) && nachts(all[k]) && fits(all[k], n); k--) { taken.add(all[k]); n = join(all[k], n); }
    return { sleep: n };
  });
}

/** old: bisherige Naechte, raw: { Datentyp: [Datenpunkte] }. Neue Werte ersetzen alte, fehlende loeschen nichts. */
export function merge(old, raw) {
  const days = new Map(old.map(x => [x.d, { ...empty(x.d), ...x }]));
  const put = (d, v) => days.set(d, { ...(days.get(d) ?? empty(d)), ...v });
  for (const p of nights(raw.sleep ?? [])) { const n = night(p.sleep); put(n.d, n); }
  for (const [type, [key, f]] of Object.entries(DAILY)) for (const p of raw[type] ?? []) {
    const v = p[key]; if (!v?.date) continue;
    const got = Object.fromEntries(Object.entries(f(v)).filter(([, x]) => x != null));
    if (Object.keys(got).length) put(`${v.date.year}-${pad(v.date.month)}-${pad(v.date.day)}`, got);
  }
  const keys = [...days.keys()].sort(), out = [];
  if (keys.length) for (let t = Date.parse(keys[0]); t <= Date.parse(keys.at(-1)); t += DAY) out.push(days.get(iso(t)) ?? empty(iso(t)));
  return out;
}
