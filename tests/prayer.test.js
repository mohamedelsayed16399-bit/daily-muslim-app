// Run with: node --test tests/
// Reference values from Aladhan (method 5, school 0) for Cairo. Local calc must match within 1 minute.
const test = require('node:test');
const assert = require('node:assert');
const P = require('../js/prayer.js');
const CAIRO = { lat: 30.0444, lon: 31.2357, tz: 'Africa/Cairo' };

function hm(s) { const [h, m] = s.split(':').map(Number); return h * 60 + m; }

function timesFor(y, m, d) {
  const off = P.tzOffsetHours(new Date(Date.UTC(y, m - 1, d, 12)), CAIRO.tz);
  return P.prayerTimes(y, m, d, CAIRO.lat, CAIRO.lon, off);
}

test('Cairo 2026-12-02 matches Aladhan within 1 minute', () => {
  const t = timesFor(2026, 12, 2);
  const ref = { fajr: '05:02', sunrise: '06:34', dhuhr: '11:44', asr: '14:36', maghrib: '16:55', isha: '18:17' };
  for (const k of Object.keys(ref)) {
    assert.ok(Math.abs(t[k] - hm(ref[k])) <= 1, k + ' expected ' + ref[k] + ' got ' + P.formatMinutes(t[k]));
  }
});

test('Cairo 2026-06-21 is in the expected range', () => {
  const t = timesFor(2026, 6, 21);
  assert.ok(Math.abs(t.fajr - hm('04:08')) <= 1, 'fajr ' + P.formatMinutes(t.fajr));
  assert.ok(Math.abs(t.dhuhr - hm('12:57')) <= 1, 'dhuhr ' + P.formatMinutes(t.dhuhr));
  assert.ok(Math.abs(t.maghrib - hm('19:59')) <= 1, 'maghrib ' + P.formatMinutes(t.maghrib));
  assert.ok(Math.abs(t.isha - hm('21:33')) <= 1, 'isha ' + P.formatMinutes(t.isha));
});

test('Cairo 2026-03-20 Asr matches Aladhan within 1 minute', () => {
  const t = timesFor(2026, 3, 20);
  assert.ok(Math.abs(t.asr - hm('15:29')) <= 1, 'asr ' + P.formatMinutes(t.asr));
});

test('prayer order is fajr < sunrise < dhuhr < asr < maghrib < isha', () => {
  const t = timesFor(2026, 9, 10);
  const order = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map((k) => t[k]);
  for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1]);
});

test('formatMinutes pads and converts digits', () => {
  assert.strictEqual(P.formatMinutes(65), '01:05');
  assert.strictEqual(P.formatMinutes(65, true), '٠١:٠٥');
  assert.strictEqual(P.formatMinutes(null), '--:--');
});

test('localDate uses the given time zone', () => {
  // 23:30 UTC on Dec 1 is already Dec 2 in Cairo (UTC+2).
  const d = new Date(Date.UTC(2026, 11, 1, 23, 30));
  assert.deepStrictEqual(P.localDate(d, 'Africa/Cairo'), { y: 2026, m: 12, d: 2 });
  assert.deepStrictEqual(P.localDate(d, 'UTC'), { y: 2026, m: 12, d: 1 });
});
