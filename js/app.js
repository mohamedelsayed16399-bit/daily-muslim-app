(function () {
  'use strict';

  var D = window.DATA;
  var P = window.Prayer;
  var KEYS = { tasbeeh: 'dm.tasbeeh.v1', azkar: 'dm.azkar.v1', prayer: 'dm.prayer.v1', fired: 'dm.fired.v1' };
  var PRAYER_KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var PRAYER_NAMES = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
  var TIME_ROWS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var swReg = null;

  function $(id) { return document.getElementById(id); }

  function askConfirm(msg){return new Promise(function(res){var o=document.createElement('div');o.className='muse-confirm-overlay';o.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:99999;padding:16px;box-sizing:border-box';var b=document.createElement('div');b.setAttribute('role','alertdialog');b.style.cssText='background:#fff;color:#111827;border-radius:16px;padding:20px;max-width:340px;width:100%;text-align:center;box-shadow:0 12px 32px rgba(0,0,0,.35);box-sizing:border-box';var p=document.createElement('p');p.textContent=msg;p.style.cssText='margin:0 0 16px;font-size:16px;line-height:1.6';var row=document.createElement('div');row.style.cssText='display:flex;gap:10px;justify-content:center;flex-wrap:wrap';var y=document.createElement('button');y.textContent='تأكيد';y.style.cssText='min-height:44px;min-width:110px;border:0;border-radius:10px;background:#16a34a;color:#fff;font:inherit;font-weight:700;cursor:pointer;padding:10px 18px';var n=document.createElement('button');n.textContent='إلغاء';n.style.cssText='min-height:44px;min-width:110px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;color:#111827;font:inherit;font-weight:700;cursor:pointer;padding:10px 18px';function done(v){o.remove();res(v);}y.onclick=function(){done(true);};n.onclick=function(){done(false);};o.onclick=function(e){if(e.target===o)done(false);};row.appendChild(y);row.appendChild(n);b.appendChild(p);b.appendChild(row);o.appendChild(b);document.body.appendChild(o);y.focus();});}

  function load(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key));
      return v && typeof v === 'object' ? v : fallback;
    } catch (e) { return fallback; }
  }

  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage blocked or full */ }
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function dayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function clampInt(v, lo, hi) {
    var n = Math.floor(Number(v));
    if (!isFinite(n)) return lo;
    return Math.min(hi, Math.max(lo, n));
  }

  function clearEl(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  function makeEl(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function findPreset(id) {
    for (var i = 0; i < D.DHIKR_PRESETS.length; i++) if (D.DHIKR_PRESETS[i].id === id) return D.DHIKR_PRESETS[i];
    return null;
  }

  function findCity(id) {
    for (var i = 0; i < D.CITIES.length; i++) if (D.CITIES[i].id === id) return D.CITIES[i];
    return null;
  }

  function deviceTz() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return undefined; }
  }

  function showTab(name) {
    document.querySelectorAll('.tab').forEach(function (b) {
      var on = b.getAttribute('data-tab') === name;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.panel').forEach(function (p) {
      p.classList.toggle('active', p.id === 'tab-' + name);
    });
    if (name === 'tasbeeh') renderTasbeeh();
    if (name === 'prayer') renderPrayer();
  }

  /* ---------- Tasbeeh ---------- */

  var tState = load(KEYS.tasbeeh, {});
  var T = {
    sel: findPreset(tState.sel) ? tState.sel : D.DHIKR_PRESETS[0].id,
    free: typeof tState.free === 'string' ? tState.free : '',
    items: tState.items && typeof tState.items === 'object' ? tState.items : {}
  };

  function itemFor(id) {
    var preset = findPreset(id);
    var it = T.items[id];
    if (!it || typeof it !== 'object') {
      it = T.items[id] = { n: 0, target: preset ? preset.target : 0, day: '', today: 0, all: 0 };
    }
    var today = dayKey();
    if (it.day !== today) { it.day = today; it.today = 0; }
    return it;
  }

  function saveTasbeeh() { save(KEYS.tasbeeh, T); }

  function celebrate() {
    var btn = $('tapBtn');
    btn.classList.add('flash');
    setTimeout(function () { btn.classList.remove('flash'); }, 400);
    if (navigator.vibrate) navigator.vibrate(60);
  }

  function changeCount(delta) {
    var it = itemFor(T.sel);
    if (delta > 0) {
      it.n += 1;
      it.today += 1;
      it.all += 1;
      if (it.target > 0 && it.n % it.target === 0) celebrate();
    } else if (it.n > 0) {
      it.n -= 1;
      if (it.today > 0) it.today -= 1;
      if (it.all > 0) it.all -= 1;
    }
    saveTasbeeh();
    renderTasbeeh();
  }

  function renderTasbeeh() {
    var preset = findPreset(T.sel);
    var it = itemFor(T.sel);
    $('dhikrName').textContent = preset.id === 'free' ? (T.free.trim() || 'ذكر حر') : preset.name;
    $('count').textContent = String(it.n);
    if (it.target > 0) {
      var rounds = Math.floor(it.n / it.target);
      var rem = it.n % it.target;
      $('targetText').textContent = 'الهدف ' + it.target + ' · الجولات المكتملة: ' + rounds;
      $('progressBar').style.width = ((it.n > 0 && rem === 0) ? 100 : rem / it.target * 100) + '%';
    } else {
      $('targetText').textContent = 'بدون هدف';
      $('progressBar').style.width = '0%';
    }
    $('todayTotal').textContent = String(it.today);
    $('allTotal').textContent = String(it.all);
    $('undoBtn').disabled = it.n === 0;
  }

  function syncTargetControls() {
    var it = itemFor(T.sel);
    var known = ['0', '33', '99', '100'];
    if (known.indexOf(String(it.target)) >= 0) {
      $('targetSelect').value = String(it.target);
      $('customTargetWrap').hidden = true;
    } else {
      $('targetSelect').value = 'custom';
      $('customTargetWrap').hidden = false;
      $('customTarget').value = String(it.target);
    }
    $('freeNameWrap').hidden = T.sel !== 'free';
    $('freeName').value = T.free;
  }

  function initTasbeeh() {
    var dsel = $('dhikrSelect');
    D.DHIKR_PRESETS.forEach(function (p) {
      var opt = makeEl('option', '', p.name);
      opt.value = p.id;
      dsel.appendChild(opt);
    });
    dsel.value = T.sel;

    dsel.addEventListener('change', function () {
      T.sel = this.value;
      saveTasbeeh();
      syncTargetControls();
      renderTasbeeh();
    });

    $('targetSelect').addEventListener('change', function () {
      var it = itemFor(T.sel);
      if (this.value === 'custom') {
        var v = clampInt($('customTarget').value || 33, 1, 100000);
        it.target = v;
        $('customTarget').value = String(v);
        $('customTargetWrap').hidden = false;
      } else {
        it.target = Number(this.value);
        $('customTargetWrap').hidden = true;
      }
      saveTasbeeh();
      renderTasbeeh();
    });

    $('customTarget').addEventListener('change', function () {
      var it = itemFor(T.sel);
      it.target = clampInt(this.value, 1, 100000);
      this.value = String(it.target);
      saveTasbeeh();
      renderTasbeeh();
    });

    $('freeName').addEventListener('input', function () {
      T.free = this.value.slice(0, 60);
      saveTasbeeh();
      renderTasbeeh();
    });

    $('tapBtn').addEventListener('click', function () { changeCount(1); });
    $('undoBtn').addEventListener('click', function () { changeCount(-1); });
    $('resetBtn').addEventListener('click', async function () {
      if (!await askConfirm('نصفّر العدّاد الحالي؟ الإجمالي هيفضل زي ما هو.')) return;
      itemFor(T.sel).n = 0;
      saveTasbeeh();
      renderTasbeeh();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.code !== 'Space') return;
      if (!$('tab-tasbeeh').classList.contains('active')) return;
      var tag = e.target && e.target.tagName;
      if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      e.preventDefault();
      changeCount(1);
    });

    syncTargetControls();
    renderTasbeeh();
  }

  /* ---------- Azkar ---------- */

  var azkarList = 'morning';
  var AZ = null;

  function getAz() {
    if (!AZ) AZ = load(KEYS.azkar, {});
    if (AZ.day !== dayKey()) AZ = { day: dayKey(), morning: {}, evening: {} };
    AZ.morning = AZ.morning || {};
    AZ.evening = AZ.evening || {};
    return AZ;
  }

  function renderAzkar() {
    var items = azkarList === 'evening' ? D.EVENING : D.MORNING;
    var state = getAz()[azkarList];
    var wrap = $('azkarList');
    clearEl(wrap);
    var doneCount = 0;
    items.forEach(function (z) {
      var n = state[z.id] || 0;
      var done = n >= z.count;
      if (done) doneCount++;
      var card = makeEl('div', 'zikr' + (done ? ' done' : ''));
      card.appendChild(makeEl('p', '', z.text));
      var meta = makeEl('div', 'meta');
      meta.appendChild(makeEl('span', 'num', n + ' من ' + z.count));
      var btn = makeEl('button', 'cnt-btn', done ? 'تم' : 'عدّ');
      btn.type = 'button';
      btn.disabled = done;
      btn.addEventListener('click', function () {
        var s = getAz()[azkarList];
        s[z.id] = Math.min(z.count, (s[z.id] || 0) + 1);
        save(KEYS.azkar, getAz());
        renderAzkar();
      });
      meta.appendChild(btn);
      card.appendChild(meta);
      wrap.appendChild(card);
    });
    $('azkarProgress').textContent = 'أكملت ' + doneCount + ' من ' + items.length;
  }

  function initAzkar() {
    document.querySelectorAll('.seg').forEach(function (b) {
      b.addEventListener('click', function () {
        azkarList = b.getAttribute('data-list');
        document.querySelectorAll('.seg').forEach(function (x) {
          x.classList.toggle('active', x === b);
        });
        renderAzkar();
      });
    });
    $('azkarReset').addEventListener('click', async function () {
      if (!await askConfirm('نبدأ أذكار القايمة دي من الأول؟')) return;
      getAz()[azkarList] = {};
      save(KEYS.azkar, getAz());
      renderAzkar();
    });
    renderAzkar();
  }

  /* ---------- Prayer times ---------- */

  var PR = load(KEYS.prayer, {});
  PR = {
    mode: PR.mode === 'geo' && PR.geo ? 'geo' : 'city',
    city: findCity(PR.city) ? PR.city : D.CITIES[0].id,
    geo: PR.geo && typeof PR.geo === 'object' ? PR.geo : null,
    notify: !!PR.notify
  };

  function savePrayer() { save(KEYS.prayer, PR); }

  function currentPlace() {
    if (PR.mode === 'geo' && PR.geo) {
      return { name: 'موقعك الحالي', lat: PR.geo.lat, lon: PR.geo.lon, tz: PR.geo.tz };
    }
    var c = findCity(PR.city) || D.CITIES[0];
    return { name: c.name, lat: c.lat, lon: c.lon, tz: c.tz };
  }

  function zoneMinutes(date, tz) {
    var f = new Intl.DateTimeFormat('en-GB', { timeZone: tz || undefined, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
    var p = {};
    f.formatToParts(date).forEach(function (x) { p[x.type] = x.value; });
    return (+p.hour) * 60 + (+p.minute);
  }

  function prayersFor(place, now) {
    var d = P.localDate(now, place.tz);
    var off = P.tzOffsetHours(new Date(Date.UTC(d.y, d.m - 1, d.d, 12)), place.tz);
    return {
      date: d,
      key: d.y + '-' + pad(d.m) + '-' + pad(d.d),
      times: P.prayerTimes(d.y, d.m, d.d, place.lat, place.lon, off),
      nowMin: zoneMinutes(now, place.tz)
    };
  }

  function format12(min) {
    if (min === null || min === undefined) return '--:--';
    var h = Math.floor(min / 60), m = min % 60;
    return (h % 12 || 12) + ':' + pad(m) + ' ' + (h < 12 ? 'ص' : 'م');
  }

  function remainingText(mins) {
    var h = Math.floor(mins / 60), m = mins % 60;
    var parts = [];
    if (h > 0) parts.push(h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h + ' ساعات');
    if (m > 0 || h === 0) parts.push(m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : m + ' دقيقة');
    return parts.join(' و');
  }

  function renderPrayer() {
    var place = currentPlace();
    var info = prayersFor(place, new Date());
    var shown = new Date(Date.UTC(info.date.y, info.date.m - 1, info.date.d, 12));
    var dateText = shown.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
    $('placeText').textContent = place.name + ' · ' + dateText;
    try {
      $('hijriText').textContent = '📅 ' + shown.toLocaleDateString('ar-EG-u-ca-islamic', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    } catch (e) { $('hijriText').textContent = ''; }

    var nextKey = null, nextMin = null;
    for (var i = 0; i < PRAYER_KEYS.length; i++) {
      var t = info.times[PRAYER_KEYS[i]];
      if (t !== null && t > info.nowMin) { nextKey = PRAYER_KEYS[i]; nextMin = t; break; }
    }
    var tomorrow = false, remaining;
    if (nextKey) {
      remaining = nextMin - info.nowMin;
    } else {
      nextKey = 'fajr';
      tomorrow = true;
      nextMin = info.times.fajr;
      remaining = nextMin === null ? 0 : 1440 - info.nowMin + nextMin;
    }

    var ul = $('timesList');
    clearEl(ul);
    TIME_ROWS.forEach(function (key) {
      var li = makeEl('li', key === nextKey && !tomorrow ? 'current' : '');
      li.appendChild(makeEl('span', '', PRAYER_NAMES[key]));
      li.appendChild(makeEl('span', 't', format12(info.times[key])));
      ul.appendChild(li);
    });

    $('nextLabel').textContent = tomorrow ? 'الفجر بكرة' : 'الصلاة الجاية';
    $('nextName').textContent = PRAYER_NAMES[nextKey];
    $('nextCountdown').textContent = nextMin === null ? 'مواعيد اليوم مش متاحة للمكان ده' : 'باقي ' + remainingText(remaining);
  }

  function pickGeo() {
    var status = $('placeText');
    if (!navigator.geolocation) { status.textContent = 'المتصفح ده مش بيدعم تحديد الموقع. اختار مدينة من القايمة.'; return; }
    status.textContent = 'بنحدد موقعك...';
    navigator.geolocation.getCurrentPosition(function (pos) {
      PR.mode = 'geo';
      PR.geo = {
        lat: Number(pos.coords.latitude.toFixed(4)),
        lon: Number(pos.coords.longitude.toFixed(4)),
        tz: deviceTz()
      };
      savePrayer();
      initCitySelect();
      renderPrayer();
    }, function () {
      status.textContent = 'مقدرناش نجيب موقعك. اختار مدينة من القايمة.';
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  }

  function initCitySelect() {
    var sel = $('citySelect');
    clearEl(sel);
    if (PR.geo) {
      var g = makeEl('option', '', 'موقعك الحالي');
      g.value = 'geo';
      sel.appendChild(g);
    }
    D.CITIES.forEach(function (c) {
      var o = makeEl('option', '', c.name);
      o.value = c.id;
      sel.appendChild(o);
    });
    sel.value = PR.mode === 'geo' && PR.geo ? 'geo' : PR.city;
  }

  function showNote(title, body, tag) {
    var opts = {
      body: body,
      tag: tag,
      icon: new URL('icons/icon-192.png', location.href).href,
      lang: 'ar',
      dir: 'rtl'
    };
    try {
      if (swReg && swReg.showNotification) swReg.showNotification(title, opts);
      else new Notification(title, opts);
    } catch (e) { /* notifications not available here */ }
  }

  // Fires a reminder once per day, only when the time has just passed (within 10 minutes).
  function checkNotifications() {
    if (!PR.notify || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    var place = currentPlace();
    var info = prayersFor(place, new Date());
    var events = PRAYER_KEYS.map(function (k) {
      return { k: k, t: info.times[k], title: 'وقت صلاة ' + PRAYER_NAMES[k], body: 'حان وقت صلاة ' + PRAYER_NAMES[k] };
    });
    events.push({ k: 'azkar-morning', t: info.times.sunrise, title: 'أذكار الصباح', body: 'ابدأ يومك بأذكار الصباح' });
    events.push({ k: 'azkar-evening', t: info.times.asr, title: 'أذكار المساء', body: 'حان وقت أذكار المساء' });

    var fired = load(KEYS.fired, {});
    var changed = false;
    Object.keys(fired).forEach(function (k) {
      if (k.indexOf(info.key + '|') !== 0) { delete fired[k]; changed = true; }
    });
    events.forEach(function (ev) {
      if (ev.t === null || ev.t === undefined) return;
      var key = info.key + '|' + ev.k;
      if (fired[key]) return;
      var passed = info.nowMin - ev.t;
      if (passed < 0) return;
      fired[key] = true;
      changed = true;
      if (passed <= 10) showNote(ev.title, ev.body, key);
    });
    if (changed) save(KEYS.fired, fired);
  }

  function initPrayer() {
    initCitySelect();
    $('citySelect').addEventListener('change', function () {
      if (this.value === 'geo') { PR.mode = 'geo'; }
      else { PR.mode = 'city'; PR.city = this.value; }
      savePrayer();
      renderPrayer();
    });
    $('geoBtn').addEventListener('click', pickGeo);

    var toggle = $('notifyToggle');
    var status = $('notifyStatus');
    toggle.checked = PR.notify && typeof Notification !== 'undefined' && Notification.permission === 'granted';
    if (typeof Notification === 'undefined') status.textContent = 'المتصفح ده مش بيدعم التنبيهات.';

    toggle.addEventListener('change', async function () {
      if (!this.checked) {
        PR.notify = false;
        savePrayer();
        status.textContent = 'التنبيهات متقفلة.';
        return;
      }
      if (typeof Notification === 'undefined') {
        this.checked = false;
        status.textContent = 'المتصفح ده مش بيدعم التنبيهات.';
        return;
      }
      var perm = Notification.permission;
      if (perm === 'default') {
        try { perm = await Notification.requestPermission(); } catch (e) { perm = 'denied'; }
      }
      if (perm === 'granted') {
        PR.notify = true;
        savePrayer();
        status.textContent = 'التنبيهات شغّالة. هتيجي في وقت كل صلاة وأذكار الصباح والمساء، والتطبيق لازم يكون مفتوح أو في الخلفية.';
        checkNotifications();
      } else {
        this.checked = false;
        PR.notify = false;
        savePrayer();
        status.textContent = 'التنبيهات متقفلة من إعدادات المتصفح. افتحها واسمح بالتنبيهات لهذا الموقع.';
      }
    });

    renderPrayer();
    setInterval(renderPrayer, 30000);
    setInterval(checkNotifications, 15000);
    checkNotifications();
  }

  /* ---------- Install and service worker ---------- */

  function initInstall() {
    var deferred = null;
    var btn = $('installBtn');
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferred = e;
      btn.hidden = false;
    });
    btn.addEventListener('click', function () {
      if (!deferred) return;
      deferred.prompt();
      deferred.userChoice.then(function () { deferred = null; btn.hidden = true; }, function () { deferred = null; });
    });
    window.addEventListener('appinstalled', function () { btn.hidden = true; });
  }

  function registerSw() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) { swReg = reg; }).catch(function () { /* offline cache not available */ });
    });
  }

  /* ---------- Start ---------- */

  document.querySelectorAll('.tab').forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
  });
  initTasbeeh();
  initAzkar();
  initPrayer();
  initInstall();
  registerSw();
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { renderTasbeeh(); renderAzkar(); renderPrayer(); checkNotifications(); }
  });
})();
