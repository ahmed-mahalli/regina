/* check-regina.js — بنود الفحص الخاصة بريجينا أونلاين (المتجر). بيتحمّل بعد سكربت المتجر.
   ممنوع أي رقم موبايل أو سعر يطلع في التقرير — البنود بتقول حالة بس. */
(function () {
  if (!window.Fahs) return;

  function cat() { try { return (typeof CAT !== 'undefined') ? CAT : null; } catch (e) { return null; } }

  Fahs.init({
    app: 'ريجينا أونلاين',
    theme: { head: '#0B1A2B', headText: '#F6E7C1', accent: '#0B1A2B', accentText: '#F6E7C1' }
  });

  /* ١) الكتالوج */
  Fahs.add('كتالوج المنتجات', function () {
    var c = cat();
    if (!c || !c.items || !c.items.length) return { ok: false, note: 'كتالوج المنتجات مش محمّل' };
    var groups = (c.groups || []).length;
    return { ok: true, note: c.items.length + ' موديل · ' + groups + ' قسم' };
  });

  /* ٢) كل منتج تابع لقسم موجود */
  Fahs.add('أقسام المنتجات', function () {
    var c = cat();
    if (!c || !c.items) return { ok: false, note: 'مفيش كتالوج' };
    var ids = {};
    (c.groups || []).forEach(function (g) { ids[g.id] = 1; });
    var bad = c.items.filter(function (x) { return !ids[x.group]; }).length;
    return bad ? { ok: false, note: bad + ' منتج تابع لقسم مش موجود' } : { ok: true };
  });

  /* ٣) صور المنتجات — بنجرّب ٤ صور من أول الكتالوج */
  Fahs.add('صور المنتجات', function () {
    var c = cat();
    if (!c || !c.items) return { ok: false, note: 'مفيش كتالوج' };
    var files = [];
    c.items.forEach(function (x) { if (x.imgs && x.imgs.length) files.push(x.imgs[0]); });
    files = files.slice(0, 4);
    if (!files.length) return { ok: false, note: 'مفيش صور مسجلة للمنتجات' };
    return Promise.all(files.map(function (f) {
      return new Promise(function (res) {
        var im = new Image(), done = false;
        function fin(ok) { if (!done) { done = true; res(ok); } }
        im.onload = function () { fin(true); };
        im.onerror = function () { fin(false); };
        setTimeout(function () { fin(true); }, 4000);
        im.src = 'img/' + f;
      });
    })).then(function (r) {
      var bad = r.filter(function (x) { return !x; }).length;
      return bad ? { ok: false, note: bad + ' صورة مش موجودة جوه التطبيق' } : { ok: true };
    });
  });

  /* ٤) لينك الطلب على واتساب — بنتأكد إنه موجود وسليم، من غير ما نطبع الرقم */
  Fahs.add('لينك الطلب على واتساب', function () {
    var a = document.querySelector('a[href*="wa.me"]');
    if (!a) return { ok: false, note: 'مفيش زرار واتساب في الصفحة' };
    var m = String(a.getAttribute('href') || '').match(/wa\.me\/(\d{8,15})/);
    return m ? { ok: true } : { ok: false, note: 'لينك واتساب شكله غلط' };
  });

  /* ٥) السلة — مفيش منتج فيها اتشال من الكتالوج */
  Fahs.add('السلة', function () {
    var raw = null;
    try { raw = localStorage.getItem('regina_cart_v1'); } catch (e) { raw = null; }
    if (raw == null) return { ok: true, note: 'السلة فاضية' };
    var arr = null;
    try { arr = JSON.parse(raw); } catch (e) { return { ok: false, note: 'السلة المحفوظة مش مقروءة' }; }
    if (!Array.isArray(arr)) return { ok: false, note: 'السلة المحفوظة شكلها غلط' };
    if (!arr.length) return { ok: true, note: 'السلة فاضية' };
    var c = cat();
    var ids = {};
    ((c && c.items) || []).forEach(function (x) { ids[x.id] = 1; });
    var gone = arr.filter(function (x) { return !ids[x.id]; }).length;
    return gone ? { ok: false, note: gone + ' منتج في السلة مش موجود في الكتالوج' } : { ok: true, note: arr.length + ' صنف في السلة' };
  });

  /* زرار «فحص التطبيق» في القائمة الجانبية */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('#fahsRow') : null;
    if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    try { Fahs.open(); } catch (e) {}
  }, true);

  function boot() { setTimeout(function () { try { Fahs.ready(); } catch (e) {} }, 1400); }
  if (document.readyState === 'complete' || document.readyState === 'interactive') boot();
  else document.addEventListener('DOMContentLoaded', boot);
})();
