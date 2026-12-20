/* check.js — الفحص الذاتي وشاشة التقرير. بدون أي مكتبة، ES5، بيتحمّل قبل التطبيق.
   الاستخدام:
     Fahs.init({app:'Door', ver:window.DOOR_VER});
     Fahs.add('اسم البند', function () { return {ok:true, note:''} ; });   // أو Promise
     Fahs.ready();        // بعد ما التطبيق يجهز — يشغّل فحص النهاردة لو لسه ما اشتغلش
     Fahs.open();         // يفتح الشاشة
   قاعدة الخصوصية: البنود بتطلع اسم الحالة بس، ومفيش أي رقم موبايل ولا سعر ولا مبلغ.
   safe() بيمسح أي حاجة شبه كده قبل ما تتحط في التقرير اللي بيتنسخ. */
(function () {
  var LS = 'fahs.v1', CFG = { app: 'التطبيق', ver: '', banner: true,
    theme: { head: '#0E3B2E', headText: '#F3E3B8', accent: '#0E3B2E', accentText: '#F3E3B8' } }, items = [], checks = [];
  var running = false, last = null;

  /* ---------- أدوات ---------- */
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function dayKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function when(d) {
    var h = d.getHours(), m = pad(d.getMinutes()), ap = h < 12 ? 'ص' : 'م', h12 = h % 12; if (h12 === 0) h12 = 12;
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() + ' · ' + h12 + ':' + m + ' ' + ap;
  }
  /* أي حاجة ممكن تكون خاصة بتتشال قبل ما تدخل التقرير */
  function safe(s) {
    s = String(s == null ? '' : s);
    s = s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, 'بريد');
    s = s.replace(/https?:\/\/[^\s]+/g, function (u) { try { return new URL(u).hostname; } catch (e) { return 'لينك'; } });
    s = s.replace(/\b\d{7,}\b/g, '•••');
    s = s.replace(/\s+/g, ' ').replace(/^ | $/g, '');
    return s.length > 140 ? s.slice(0, 140) + '…' : s;
  }
  function readJSON(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }

  /* ---------- الفحوصات العامة (كل تطبيق بياخدها) ---------- */
  function generic() {
    checks.push({ l: 'التطبيق بيفتح', f: function () { return { ok: true }; } });

    if (CFG.ver) {
      checks.push({ l: 'النسخة مقروءة', f: function () {
        var v = typeof CFG.ver === 'function' ? CFG.ver() : CFG.ver;
        return { ok: !!v, note: v ? '' : 'رقم النسخة مش مقروء — التطبيق ممكن يكون ناقص ملف' };
      } });
    }

    checks.push({ l: 'البيانات بتتقرا وتتكتب', f: function () {
      try {
        var k = '__fahs_probe__', v = 'ok' + Date.now();
        localStorage.setItem(k, v);
        var back = localStorage.getItem(k);
        localStorage.removeItem(k);
        return back === v ? { ok: true } : { ok: false, note: 'الكتابة في ذاكرة الجهاز مش راجعة زي ما هي' };
      } catch (e) { return { ok: false, note: 'ذاكرة الجهاز مليانة أو مقفولة' }; }
    } });

    checks.push({ l: 'مساحة التخزين', f: function () {
      if (!navigator.storage || !navigator.storage.estimate) return { ok: true };
      return navigator.storage.estimate().then(function (e) {
        if (!e || !e.quota) return { ok: true };
        var pct = Math.round((e.usage || 0) / e.quota * 100);
        return pct >= 90 ? { ok: false, note: 'المساحة على الجهاز قربت تخلص' } : { ok: true };
      }, function () { return { ok: true }; });
    } });

    checks.push({ l: 'آخر خطأ', f: function () {
      var log = readJSON('diag.log.v1');
      if (!log || !log.errors || !log.errors.length) return { ok: true };
      var lastErr = log.errors[log.errors.length - 1] || {};
      var t = lastErr.at ? new Date(lastErr.at) : null;
      var fresh = t && !isNaN(t) && (Date.now() - t.getTime() < 3 * 86400000);
      if (!fresh) return { ok: true, note: 'فيه أخطاء قديمة متسجلة، آخرها مش حديث' };
      return { ok: false, note: 'حصل خطأ ' + when(t) + ' (المرة ' + log.errors.length + ')' };
    } });

    checks.push({ l: 'الاتصال', f: function () {
      var on = (typeof navigator.onLine === 'boolean') ? navigator.onLine : true;
      return on ? { ok: true } : { ok: true, note: 'من غير نت دلوقتي — التطبيق شغال باللي على الجهاز' };
    } });
  }

  /* ---------- الشكل ---------- */
  var CSS = [
    '#fahsScreen{position:fixed;inset:0;z-index:9000;background:#f4efec;color:#22302b;display:flex;flex-direction:column;font-family:inherit;direction:rtl}',
    '#fahsScreen[hidden]{display:none}',
    '.fahs-head{flex:0 0 auto;background:var(--fahs-head,#0E3B2E);color:var(--fahs-head-tx,#F3E3B8);padding:14px 56px 12px 16px;position:relative}',
    '.fahs-title{font-size:19px;font-weight:700;margin:0 0 3px}',
    '.fahs-sub{font-size:12px;opacity:.75;margin:0}',
    '.fahs-x{position:absolute;inset-inline-end:12px;inset-block-start:12px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:transparent;color:var(--fahs-head-tx,#F3E3B8);font-size:19px;line-height:1;cursor:pointer;font-family:inherit}',
    '.fahs-body{flex:1 1 auto;overflow:auto;padding:14px 14px 100px}',
    '.fahs-sum{border-radius:16px;padding:14px 16px;margin:0 0 12px;font-size:15px;font-weight:700;line-height:1.5}',
    '.fahs-sum.good{background:#e3f1e7;color:#14532d;border:1px solid #b6ddc3}',
    '.fahs-sum.bad{background:#fdeaea;color:#8a1c1c;border:1px solid #f3c2c2}',
    '.fahs-sum small{display:block;font-weight:400;font-size:12px;margin-top:4px;opacity:.85}',
    '.fahs-list{background:#fff;border:1px solid #e6ded7;border-radius:16px;overflow:hidden}',
    '.fahs-row{display:flex;gap:10px;align-items:flex-start;padding:11px 14px;border-bottom:1px solid #f0eae4}',
    '.fahs-row:last-child{border-bottom:0}',
    '.fahs-dot{flex:0 0 auto;width:20px;height:20px;border-radius:50%;margin-top:1px;display:flex;align-items:center;justify-content:center;font-size:12px;color:#fff;font-weight:700}',
    '.fahs-dot.ok{background:#1f8a4c}',
    '.fahs-dot.no{background:#c0392b}',
    '.fahs-lab{font-size:14px;line-height:1.45}',
    '.fahs-note{font-size:12px;color:#6b625c;margin-top:3px;line-height:1.45}',
    '.fahs-foot{position:absolute;inset-inline:0;bottom:0;display:flex;gap:8px;padding:10px 14px 14px;background:linear-gradient(to top,#f4efec 70%,rgba(244,239,236,0))}',
    '.fahs-foot button{flex:1;border-radius:14px;padding:13px 10px;font-family:inherit;font-size:14px;font-weight:700;cursor:pointer;border:1px solid var(--fahs-accent,#0E3B2E)}',
    '.fahs-again{background:#fff;color:var(--fahs-accent,#0E3B2E)}',
    '.fahs-copy{background:var(--fahs-accent,#0E3B2E);color:var(--fahs-accent-tx,#F3E3B8)}',
    '.fahs-msg{margin:10px 2px 0;font-size:12.5px;color:#14532d}',
    '.fahs-txt{width:100%;min-height:150px;margin-top:10px;border-radius:12px;border:1px solid #d9d0c8;padding:10px;font-family:inherit;font-size:13px;direction:rtl}',
    '.fahs-band{position:fixed;inset-inline:10px;bottom:78px;z-index:8500;background:#fdeaea;border:1px solid #f3c2c2;color:#8a1c1c;border-radius:14px;padding:10px 12px;display:flex;gap:8px;align-items:center;box-shadow:0 6px 18px rgba(0,0,0,.12);font-family:inherit}',
    '.fahs-band[hidden]{display:none}',
    '.fahs-band p{margin:0;flex:1;font-size:13px;line-height:1.45}',
    '.fahs-band button{font-family:inherit;font-size:12.5px;border-radius:10px;padding:7px 10px;cursor:pointer}',
    '.fahs-band .go{background:#8a1c1c;color:#fff;border:0;font-weight:700}',
    '.fahs-band .no{background:transparent;border:1px solid #d9a3a3;color:#8a1c1c}'
  ].join('\n');

  function injectCSS() {
    if (document.getElementById('fahsCSS')) return;
    var s = el('style'); s.id = 'fahsCSS'; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function screen() {
    var sc = document.getElementById('fahsScreen');
    if (sc) return sc;
    injectCSS();
    sc = el('div'); sc.id = 'fahsScreen'; sc.hidden = true;
    var head = el('div', 'fahs-head');
    var x = el('button', 'fahs-x', '×'); x.setAttribute('aria-label', 'قفل');
    head.appendChild(x);
    head.appendChild(el('div', 'fahs-title', 'فحص ' + CFG.app));
    head.appendChild(el('div', 'fahs-sub', 'بيتشيّك على التطبيق ويقولك فيه حاجة غلط ولا لأ'));
    sc.appendChild(head);
    var body = el('div', 'fahs-body');
    body.appendChild(el('div', 'fahs-sum good', '…')).id = 'fahsSum';
    var list = el('div', 'fahs-list'); list.id = 'fahsList'; body.appendChild(list);
    var msg = el('p', 'fahs-msg'); msg.id = 'fahsMsg'; body.appendChild(msg);
    sc.appendChild(body);
    var foot = el('div', 'fahs-foot');
    var again = el('button', 'fahs-again', 'إعادة الفحص'); again.id = 'fahsAgain';
    var cp = el('button', 'fahs-copy', 'انسخ التقرير'); cp.id = 'fahsCopy';
    foot.appendChild(again); foot.appendChild(cp); sc.appendChild(foot);
    document.body.appendChild(sc);
    x.onclick = function () { close(); };
    again.onclick = function () { run(true); };
    cp.onclick = function () { copyReport(); };
    return sc;
  }

  function applyTheme() {
    var t = CFG.theme || {};
    var root = document.documentElement.style;
    if (t.head) root.setProperty('--fahs-head', t.head);
    if (t.headText) root.setProperty('--fahs-head-tx', t.headText);
    if (t.accent) root.setProperty('--fahs-accent', t.accent);
    if (t.accentText) root.setProperty('--fahs-accent-tx', t.accentText);
  }

  function paint(res) {
    var sc = screen();
    applyTheme();
    var sum = document.getElementById('fahsSum');
    var list = document.getElementById('fahsList');
    var fails = res.items.filter(function (i) { return !i.ok; });
    sum.className = 'fahs-sum ' + (fails.length ? 'bad' : 'good');
    sum.textContent = fails.length
      ? (fails.length === 1 ? 'فيه بند واحد محتاج مراجعة' : 'فيه ' + fails.length + ' بنود محتاجة مراجعة')
      : 'كل حاجة تمام';
    var small = el('small', null, (res.items.length - fails.length) + ' تمام · ' + fails.length + ' مشكلة · ' + when(new Date(res.at)));
    sum.appendChild(small);
    list.innerHTML = '';
    res.items.forEach(function (i) {
      var row = el('div', 'fahs-row');
      row.appendChild(el('span', 'fahs-dot ' + (i.ok ? 'ok' : 'no'), i.ok ? '✓' : '!'));
      var box = el('div');
      box.appendChild(el('div', 'fahs-lab', i.l));
      if (i.note) box.appendChild(el('div', 'fahs-note', i.note));
      row.appendChild(box);
      list.appendChild(row);
    });
    document.getElementById('fahsMsg').textContent = '';
    return sc;
  }

  /* ---------- التقرير ---------- */
  function report() {
    var r = last;
    if (!r) return '';
    var fails = r.items.filter(function (i) { return !i.ok; });
    var out = [];
    out.push('تقرير فحص ' + CFG.app + (r.ver ? ' — نسخة ' + r.ver : ''));
    out.push(when(new Date(r.at)));
    out.push('النتيجة: ' + (r.items.length - fails.length) + ' تمام · ' + fails.length + ' مشكلة');
    out.push('');
    r.items.forEach(function (i) {
      out.push((i.ok ? '✅ ' : '❌ ') + i.l + (i.note ? ' — ' + i.note : ''));
    });
    if (fails.length) {
      out.push('');
      out.push('المشاكل: ' + fails.map(function (i) { return i.l; }).join(' · '));
    }
    return out.join('\n');
  }

  function copyText(txt) {
    return new Promise(function (res, rej) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(res, function () { legacy(); });
      } else legacy();
      function legacy() {
        try {
          var ta = document.createElement('textarea');
          ta.value = txt; ta.setAttribute('readonly', '');
          ta.style.position = 'fixed'; ta.style.top = '-1000px';
          document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, txt.length);
          var ok = document.execCommand('copy');
          document.body.removeChild(ta);
          ok ? res() : rej(new Error('copy'));
        } catch (e) { rej(e); }
      }
    });
  }

  function copyReport() {
    var txt = report();
    var msg = document.getElementById('fahsMsg');
    if (!txt) { if (msg) msg.textContent = 'اعمل فحص الأول.'; return; }
    copyText(txt).then(function () {
      if (msg) { msg.textContent = 'التقرير اتنسخ ✓ — الصقه في شات إنستنكت.'; }
      var cp = document.getElementById('fahsCopy'); if (cp) { cp.textContent = 'اتنسخ ✓'; setTimeout(function () { cp.textContent = 'انسخ التقرير'; }, 2200); }
    }, function () {
      if (msg) msg.textContent = 'النسخ ما اشتغلش — علّم على النص تحت وانسخه بإيدك.';
      var old = document.getElementById('fahsTxt');
      if (old) old.parentNode.removeChild(old);
      var ta = el('textarea', 'fahs-txt'); ta.id = 'fahsTxt'; ta.value = txt; ta.readOnly = true;
      var body = document.querySelector('#fahsScreen .fahs-body');
      if (body) body.appendChild(ta);
      if (ta.select) { ta.focus(); ta.select(); }
    });
  }

  /* ---------- التشغيل ---------- */
  function one(c) {
    try {
      var r = c.f();
      if (r && typeof r.then === 'function') {
        return r.then(function (x) { return norm(c, x); }, function (e) { return { l: c.l, ok: false, note: 'البند ما اشتغلش' }; });
      }
      return Promise.resolve(norm(c, r));
    } catch (e) { return Promise.resolve({ l: c.l, ok: false, note: 'البند ما اشتغلش' }); }
  }
  function norm(c, x) {
    x = x || {};
    return { l: safe(c.l), ok: x.ok !== false, note: safe(x.note || '') };
  }

  function run(show) {
    if (running) return Promise.resolve(last);
    running = true;
    var list = checks.slice();
    var out = [];
    var chain = Promise.resolve();
    list.forEach(function (c) { chain = chain.then(function () { return one(c); }).then(function (r) { out.push(r); }); });
    return chain.then(function () {
      var ver = typeof CFG.ver === 'function' ? CFG.ver() : CFG.ver;
      last = { at: Date.now(), ver: safe(ver), items: out };
      try { localStorage.setItem(LS, JSON.stringify({ at: last.at, ver: last.ver, items: out })); } catch (e) {}
      running = false;
      var fails = out.filter(function (i) { return !i.ok; }).length;
      if (show) { paint(last); if (typeof window.Fahs.onRun === 'function') { try { window.Fahs.onRun(last); } catch (e) {} } }
      if (fails && CFG.banner) band(fails);
      return last;
    }, function () { running = false; return last; });
  }

  function band(n) {
    var b = document.getElementById('fahsBand');
    if (!b) {
      b = el('div', 'fahs-band'); b.id = 'fahsBand';
      var p = el('p'); p.id = 'fahsBandTxt'; b.appendChild(p);
      var go = el('button', 'go', 'افتح الفحص'); b.appendChild(go);
      var no = el('button', 'no', 'مش دلوقتي'); b.appendChild(no);
      go.onclick = function () { b.hidden = true; open(); };
      no.onclick = function () { b.hidden = true; try { localStorage.setItem('fahs.band.' + dayKey(new Date()), '1'); } catch (e) {} };
      document.body.appendChild(b);
    }
    document.getElementById('fahsBandTxt').textContent = n === 1 ? 'فيه بند محتاج مراجعة في التطبيق' : 'فيه ' + n + ' بنود محتاجة مراجعة في التطبيق';
    var skip = false; try { skip = localStorage.getItem('fahs.band.' + dayKey(new Date())) === '1'; } catch (e) {}
    b.hidden = !!skip;
  }

  function open() {
    screen().hidden = false;
    document.documentElement.style.overflow = 'hidden';
    return run(true);
  }
  function close() {
    var sc = document.getElementById('fahsScreen');
    if (sc) sc.hidden = true;
    document.documentElement.style.overflow = '';
    if (location.hash === '#/check') { try { location.hash = '#/settings'; } catch (e) {} }
  }

  /* الفحص اليومي: أول ما التطبيق يفتح، لو ما اتعملش النهاردة */
  function ready() {
    var today = dayKey(new Date());
    var saved = readJSON(LS);
    if (saved && saved.at && dayKey(new Date(saved.at)) === today) {
      last = saved;
      var fails = (saved.items || []).filter(function (i) { return !i.ok; }).length;
      if (fails && CFG.banner) band(fails);
      if (typeof window.Fahs.onRun === 'function') { try { window.Fahs.onRun(saved); } catch (e) {} }
      return Promise.resolve(saved);
    }
    return run(false);
  }

  window.Fahs = {
    init: function (cfg) {
      cfg = cfg || {};
      if (cfg.app) CFG.app = cfg.app;
      if (cfg.ver) CFG.ver = cfg.ver;
      if (cfg.banner === false) CFG.banner = false;
      if (cfg.theme) CFG.theme = cfg.theme;
      checks = [];
      generic();
      return window.Fahs;
    },
    add: function (label, fn) { checks.push({ l: label, f: fn }); return window.Fahs; },
    run: run, open: open, close: close, ready: ready,
    report: report, last: function () { return last; },
    /* للتطبيقات اللي عندها إعدادات: سطر الحالة اللي بيتحط جوه الإعدادات */
    statusLine: function () {
      var r = last;
      if (!r) return 'لسه ما اتعملش فحص على الجهاز ده.';
      var fails = r.items.filter(function (i) { return !i.ok; }).length;
      return (fails ? 'آخر فحص ' + when(new Date(r.at)) + ': فيه ' + fails + ' بنود محتاجة مراجعة.'
        : 'آخر فحص ' + when(new Date(r.at)) + ': كله تمام.');
    }
  };
})();
