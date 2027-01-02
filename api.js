// Связь с таблицей (или демо-режим без сервера)
var KLAPI = (function () {
  var cfg = window.KL_CONFIG || {}, demo = !cfg.api, DK = 'kl-demo-v2', KK = 'kl-admin-key', mem = null;
  function now() { var d = new Date(), z = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function seed() {
    var s = { seq: 1000, orders: [], journal: [], products: (window.KL_SEED || []).map(function (r) {
      return { c: r[0], b: r[1], br: r[2], l: r[3], w: r[4], n: r[5], f: r[6], p: r[7], s: r[8], g: r[9], ph: '', show: true, dom: r[10], off: r[11] };
    }) };
    // Немного примеров, чтобы канбан не был пустым
    var withStock = s.products.filter(function (p) { return p.dom > 3; }), pick = function (i) { return withStock[i % withStock.length].c; };
    var t = now();
    KL.run(s, { action: 'reserve', name: 'Дима', items: [{ c: pick(3), q: 2 }, { c: pick(40), q: 1 }] }, t);
    KL.run(s, { action: 'reserve', name: 'Оля', items: [{ c: pick(10), q: 1 }, { c: pick(25), q: 1 }, { c: pick(60), q: 2 }] }, t);
    KL.run(s, { action: 'setStatus', id: 1002, status: 'Собрана', wh: 'Офис' }, t);
    KL.run(s, { action: 'reserve', name: 'Миша', items: [{ c: pick(70), q: 3 }] }, t);
    KL.run(s, { action: 'reserve', name: 'Саша', items: [{ c: pick(5), q: 1 }] }, t);
    KL.run(s, { action: 'setStatus', id: 1004, status: 'Передана', wh: 'Дом' }, t);
    return s;
  }
  function state() { if (!mem) { var t = ls(DK); if (t) try { mem = JSON.parse(t); } catch (e) {} } if (!mem) { mem = seed(); ls(DK, JSON.stringify(mem)); } return mem; }
  function call(action, data) {
    var a = Object.assign({ action: action }, data || {});
    if (demo) {
      mem = null; // перечитать: вторая вкладка могла изменить данные
      var s = state(), res = KL.run(s, a, now());
      if (KL.WRITE.indexOf(action) >= 0 && res.ok) ls(DK, JSON.stringify(s));
      return new Promise(function (ok) { setTimeout(function () { ok(JSON.parse(JSON.stringify(res))); }, 120); });
    }
    if (KL.ADMIN.indexOf(action) >= 0 || a.admin) a.key = ls(KK) || '';
    return fetch(cfg.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(a) })
      .then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, error: 'Нет связи с сервером' }; });
  }
  return { call: call, demo: demo, setKey: function (k) { ls(KK, k); }, hasKey: function () { return !!ls(KK); },
    resetDemo: function () { ls(DK, null); mem = null; }, store: ls };
})();
