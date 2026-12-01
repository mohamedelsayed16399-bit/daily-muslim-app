(function (root) {
  'use strict';

  var RAD = Math.PI / 180;

  // Egyptian General Authority of Survey: Fajr 19.5 degrees, Isha 17.5 degrees, Asr with shadow factor 1.
  var EGYPT_METHOD = { fajr: 19.5, isha: 17.5, asrFactor: 1 };

  function norm360(x) {
    x = x % 360;
    return x < 0 ? x + 360 : x;
  }

  function julianDay(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var a = Math.floor(y / 100);
    var b = 2 - a + Math.floor(a / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + b - 1524.5;
  }

  // Sun declination and equation of time (degrees) for a Julian day at 12h UT.
  function sunData(jd) {
    var D = jd - 2451545.0;
    var g = norm360(357.529 + 0.98560028 * D);
    var q = norm360(280.459 + 0.98564736 * D);
    var L = norm360(q + 1.915 * Math.sin(g * RAD) + 0.020 * Math.sin(2 * g * RAD));
    var e = 23.439 - 0.00000036 * D;
    var ra = Math.atan2(Math.cos(e * RAD) * Math.sin(L * RAD), Math.cos(L * RAD)) / RAD;
    var decl = Math.asin(Math.sin(e * RAD) * Math.sin(L * RAD)) / RAD;
    var eot = norm360(q - ra + 180) - 180;
    return { decl: decl, eot: eot };
  }

  // Hour angle in degrees for the sun reaching altitude alt, or null when it never does that day.
  function hourAngle(lat, decl, alt) {
    var c = (Math.sin(alt * RAD) - Math.sin(lat * RAD) * Math.sin(decl * RAD)) /
            (Math.cos(lat * RAD) * Math.cos(decl * RAD));
    if (c > 1 || c < -1) return null;
    return Math.acos(c) / RAD;
  }

  function asrAltitude(lat, decl, factor) {
    return Math.atan(1 / (factor + Math.tan(Math.abs(lat - decl) * RAD))) / RAD;
  }

  function toMinutes(hours) {
    var m = Math.round(hours * 60);
    return ((m % 1440) + 1440) % 1440;
  }

  // Returns local minutes after midnight for each prayer on the given calendar date.
  // tzHours is the UTC offset of the place on that date (for example 2 for Cairo in winter).
  function prayerTimes(y, m, d, lat, lon, tzHours, method) {
    var mt = method || EGYPT_METHOD;
    var sun = sunData(julianDay(y, m, d) + 0.5);
    var noon = 12 - lon / 15 - sun.eot / 15 + tzHours;
    var decl = sun.decl;

    function at(alt, before) {
      var h = hourAngle(lat, decl, alt);
      if (h === null) return null;
      return toMinutes(before ? noon - h / 15 : noon + h / 15);
    }

    return {
      fajr: at(-mt.fajr, true),
      sunrise: at(-0.833, true),
      dhuhr: toMinutes(noon),
      asr: at(asrAltitude(lat, decl, mt.asrFactor), false),
      maghrib: at(-0.833, false),
      isha: at(-mt.isha, false)
    };
  }

  // UTC offset in hours of an IANA time zone at a given instant.
  function tzOffsetHours(date, tz) {
    if (!tz) return -date.getTimezoneOffset() / 60;
    var f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric'
    });
    var p = {};
    f.formatToParts(date).forEach(function (x) { p[x.type] = x.value; });
    var asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    var base = Math.floor(date.getTime() / 1000) * 1000;
    return (asUtc - base) / 3600000;
  }

  // Calendar date (y, m, d) of an instant as seen in a time zone.
  function localDate(date, tz) {
    var f = new Intl.DateTimeFormat('en-CA', { timeZone: tz || undefined, year: 'numeric', month: '2-digit', day: '2-digit' });
    var parts = f.formatToParts(date);
    var out = {};
    parts.forEach(function (x) { out[x.type] = x.value; });
    return { y: +out.year, m: +out.month, d: +out.day };
  }

  function formatMinutes(min, arabicDigits) {
    if (min === null || min === undefined) return '--:--';
    var h = Math.floor(min / 60), mm = min % 60;
    var s = (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
    return arabicDigits ? s.replace(/\d/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'[+c]; }) : s;
  }

  var api = {
    EGYPT_METHOD: EGYPT_METHOD,
    julianDay: julianDay,
    prayerTimes: prayerTimes,
    tzOffsetHours: tzOffsetHours,
    localDate: localDate,
    formatMinutes: formatMinutes
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Prayer = api;
})(typeof self !== 'undefined' ? self : this);
