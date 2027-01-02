// Крепкие лёгкие: общая логика учёта.
// Этот файл без изменений работает и в браузере (демо-режим), и в Google Apps Script (Code.gs).
var KL = (function () {
  var WH = ['Дом', 'Офис'];
  var WK = { 'Дом': 'dom', 'Офис': 'off' };
  var STATUSES = ['Новая', 'Собрана', 'Передана', 'Отменена'];

  function esc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  // «Кальянная смесь Chabacco Medium Apple Jack 50г (…)» → «Apple Jack»
  function shortTitle(n, br, l) {
    var t = String(n || '').replace(/^Кальянная смесь\s*/i, '').replace(/\([^)]*\)/g, ' ').replace(/\d+\s*г(?=[\s)]|$)/g, ' ').replace(/(^|\s)МРК(?=\s|$)/g, ' ');
    if (br) t = t.replace(new RegExp('^\\s*' + esc(br) + '\\s*', 'i'), '');
    if (l) String(l).split(/\s+/).forEach(function (w) { if (w) t = t.replace(new RegExp('(^|\\s)' + esc(w) + '(?=\\s|$)', 'i'), ' '); });
    t = t.replace(/\s+/g, ' ').trim();
    return t || String(n || '');
  }

  // Полное имя для броней и учёта: бренд, линейка (кроме «Моно вкусы»), вкус, вес
  function fullName(p) {
    var l = String(p.l || '').trim(); if (/^моно/i.test(l)) l = '';
    return [p.br, l, shortTitle(p.n, p.br, p.l), p.w ? p.w + ' г' : ''].filter(function (x) { return String(x || '').trim(); }).join(' ');
  }

  // Категории вкусов: если в таблице «Вкус-группа» пусто, определяются по названию и описанию.
  var FLAV = [
    ['Ягоды', /малин|клубни|земляни|черни|ежевик|смородин|клюкв|крыжов|вишн|бузин|облепих|барбарис|ягод|асаи|морс|berry|гренадин|grenadine/],
    ['Фрукты', /ябл|груш|персик|айв|виноград|grape(?!fruit)|гранат|фейхоа|ревен|дын|арбуз|кактус|финик|фрукт/],
    ['Цитрусы', /лимон|лайм|апельсин|грейпфрут|помело|мандарин|цитрус|каламанси|бергамот/],
    ['Тропические', /манго|ананас|личи|гуав|маракуй|маракуя|киви|банан|кокос|питахай|джекфрут|папай|тропи|марула|тамаринд|склерокари|мангустин|сметанное яблоко|сакура/],
    ['Десерты и сладости', /печен|пирог|торт|крем|брюле|шоколад|карамел|вафл|выпечк|булочк|маффин|суфле|нуга|брауни|ванил|морожен|панакот|безе|маршмел|кекс|шарлот|медовик|пряник|каша|попкорн|фисташ|орех|пекан|ром-баба|трюфел|конфет|леденц|леденец|жвачк|мармелад|джем|кукуруз|drops|candy/],
    ['Напитки и коктейли', /(^|[^о])кола|лимонад|газиров|сидр|вин[оа]|виски|бурбон|коктейл|мохито|дайкири|маргарит|глинтвейн|шнапс|джин|пиво|шампан|апероль|палома|энергетик|рутбир|пеппер|дранк|байкал|фреш|слинг|милкшейк|лимончелло|punch|панч/],
    ['Чай', /чай|улун|латте|каркаде|масала/],
    ['Свежие и мятные', /мят|холод|ледян|эвкалипт|хвоя|пихт|и ель|огур|холлс|cane mint/],
    ['Травы и пряности', /корица|корицей|специ|пряност|имбир|эстрагон|тархун|базилик|чабрец|лемонграсс|мелисс|жасмин|лаванд|сирен|цвет|ромашк|мед|мёд|кашмир|травян/],
    ['Табачные', /табачн|сигар/]
  ];
  function flavorGroups(p) {
    if (p.g) return String(p.g).split(/\s*[,;]\s*/).filter(Boolean);
    var t = (String(p.n || '') + ' ' + String(p.f || '')).toLowerCase();
    return FLAV.filter(function (x) { return x[1].test(t); }).map(function (x) { return x[0]; });
  }

  // Крепость по умолчанию по бренду и линейке. Колонка «Крепость» в таблице важнее.
  var STRENGTHS = ['Лёгкая', 'Средняя', 'Выше средней', 'Крепкая'];
  var STR = { 'afzal': 'Лёгкая', 'blackburn': 'Крепкая', 'chabacco': 'Средняя', 'chabacco|medium': 'Средняя', 'chabacco|strong': 'Крепкая',
    'darkside': 'Крепкая', 'duft': 'Выше средней', 'duft|all-in': 'Средняя', 'duft|checkmate': 'Средняя', 'element': 'Средняя', 'element|вода': 'Средняя',
    'element|воздух': 'Лёгкая', 'element|земля': 'Выше средней', 'musthave': 'Выше средней', 'smoke angels': 'Средняя', 'tabu': 'Лёгкая', 'хулиган': 'Выше средней' };
  function strengthOf(p) {
    var s = String(p.s || '').trim(); if (s) return s;
    var b = String(p.br || '').trim().toLowerCase(), l = String(p.l || '').trim().toLowerCase();
    return STR[b + '|' + l] || STR[b] || '';
  }

  function int(v) { var n = Math.floor(Number(v)); return isFinite(n) ? n : 0; }
  function err(m) { return { ok: false, error: m }; }
  function index(s) { var m = Object.create(null); s.products.forEach(function (p) { m[p.c] = p; }); s.products.forEach(function (p) { if (p.b && !m[p.b]) m[p.b] = p; }); return m; }
  // Код со сканера: точный код/штрихкод или длинный код экземпляра, внутри которого есть штрихкод товара.
  // Код маркировки «Честный знак»: 01+GTIN14+21+серия, или короткий табачный: GTIN14 в начале. Возвращает EAN-13.
  function gtinOf(v) {
    v = String(v || '').replace(/[\u001d\s]/g, '');
    var mm = v.match(/^01(\d{14})21/) || (v.length >= 25 && v.match(/^(\d{14})/));
    if (mm) return mm[1].replace(/^0/, '');
    if (/^\d{8,14}$/.test(v)) return v.replace(/^0(?=\d{13}$)/, '');
    return '';
  }
  // Сканер печатает как клавиатура: при русской раскладке вместо латиницы приходит кириллица и чужие знаки.
  // Возвращаем символы тех же клавиш. Буквы на Mac и Windows совпадают, знаки стоят на разных клавишах.
  var KEYS = {}, MAC = { '"': '@', '№': '#', '%': '$', ':': '%', ',': '^', '.': '&', ';': '*', 'ё': '\\', 'Ё': '|' },
    WIN = { '"': '@', '№': '#', ';': '$', ':': '^', '?': '&', '.': '/', ',': '?', '/': '|', 'ё': '`', 'Ё': '~' };
  'йцукенгшщзхъфывапролджэячсмитьбю'.split('').forEach(function (x, i) { KEYS[x] = "qwertyuiop[]asdfghjkl;'zxcvbnm,.".charAt(i); KEYS[x.toUpperCase()] = 'QWERTYUIOP{}ASDFGHJKL:"ZXCVBNM<>'.charAt(i); });
  var RUS = /[а-яё№]/i, MARK = /^[!"%&'()*+,\-.\/0-9:;<=>?A-Z_a-z]+$/; // MARK: знаки, которые бывают в коде маркировки
  function latin(v) {
    v = String(v || ''); if (!RUS.test(v)) return v;
    var by = function (t) { return v.split('').map(function (x) { return KEYS[x] || t[x] || x; }).join(''); };
    var mac = typeof navigator === 'undefined' || /Mac|iP(hone|ad|od)/.test(navigator.platform || ''), a = by(mac ? MAC : WIN), b = by(mac ? WIN : MAC);
    return !MARK.test(a) && MARK.test(b) ? b : a;
  }
  // Код, введённый в русской раскладке → латиницей. Настоящие русские коды товаров («УТ-00003182») не трогаем.
  function fixScan(products, m, v) {
    v = String(v || '').trim(); if (!RUS.test(v) || m[v]) return v;
    var l = latin(v); return unitOf(l) || findByScan(products, m, l) ? l : v;
  }
  // Длинный код = конкретная пачка (DataMatrix «Честного знака»): в нём GTIN товара + серийный номер.
  // Короткий код = тип товара: EAN, код товара, внешний код МоегоСклада. Старые пачки бывают только с EAN.
  function unitOf(v) {
    v = String(v || '').replace(/[\u001d]/g, '').trim();
    return /^01\d{14}21/.test(v) || (v.length >= 25 && /^\d{14}/.test(v)) ? latin(v) : '';
  }
  // Учёт экземпляров: s.units[код пачки] = {c, t, id, d, wh} — пачка ушла со склада (выдана или списана).
  function unitsGone(s, list) { var u = s.units || {}; return (list || []).filter(function (v) { return u[unitOf(v)]; }); }
  function unitsMark(s, list, c2, t, id, wh, now) {
    s.units = s.units || {}; s._uDirty = true;
    (list || []).forEach(function (v) { v = unitOf(v); if (!v) return; var p = c2(v); s.units[v] = { c: p ? p.c : '', t: t, id: id || '', d: now, wh: wh || '' }; });
  }
  function unitsBack(s, list) { (list || []).forEach(function (v) { v = unitOf(v); if (v && s.units && s.units[v]) { delete s.units[v]; s._uDirty = true; } }); }
  function goneMsg(s, list) { return 'Эти пачки уже ушли со склада: ' + list.map(function (v) { var x = s.units[unitOf(v)]; return v + ' (' + x.t + (x.id ? ' №' + x.id : '') + ', ' + x.d + ')'; }).join('; '); }

  function eans(p) { return String(p.e || '').split(/[\s,;]+/).filter(Boolean); }
  function findByScan(products, m, v) {
    v = String(v || '').trim(); if (!v) return null;
    if (m[v]) return m[v];
    var g = gtinOf(v);
    if (g) for (var i = 0; i < products.length; i++) if (eans(products[i]).indexOf(g) >= 0) return products[i];
    var best = null;
    products.forEach(function (p) { var b = String(p.b || ''); if (b.length >= 8 && v.indexOf(b) >= 0 && (!best || b.length > best.b.length)) best = p; });
    return best;
  }
  function reserved(s) {
    var r = {};
    s.orders.forEach(function (o) { o.items.forEach(function (it) { if (it.st === 'активна') r[it.c] = (r[it.c] || 0) + it.q; }); });
    return r;
  }
  function avail(p, r) { return p.dom + p.off - (r[p.c] || 0); }
  function log(s, now, c, wh, t, q, id, cm) { s.journal.push({ d: now, c: c, wh: wh || '', t: t, q: q, id: id || '', cm: cm || '' }); }
  function findOrder(s, id) { for (var i = 0; i < s.orders.length; i++) if (String(s.orders[i].id) === String(id)) return s.orders[i]; return null; }
  function whKey(w) { if (!WK[w]) throw new Error('Неизвестный склад: ' + w); return WK[w]; }

  // counts: {код или штрихкод: количество} → {код: количество} + нераспознанные
  function resolve(s, counts) {
    var m = index(s), out = {}, unknown = [];
    Object.keys(counts || {}).forEach(function (k) {
      var p = findByScan(s.products, m, k), q = int(counts[k]);
      if (!p) { unknown.push(k); return; }
      out[p.c] = (out[p.c] || 0) + q;
    });
    return { map: out, unknown: unknown, idx: m };
  }

  // Документы: каждая инвентаризация, приход, перемещение и списание одной записью с номером и полными кодами пачек.
  // s.docs[] = {t, no, d, wh, to, cm, rows: [{c, was, q, u, scan}]}, нумерация у каждого вида своя.
  var DOCS = ['Инвентаризация', 'Приход', 'Перемещение', 'Списание'], PART = 'восстановлено из журнала';
  function lastNo(docs, t) { return docs.reduce(function (a, x) { return x.t === t ? Math.max(a, x.no) : a; }, 0); }
  // Операции до появления документов: собираем из журнала по виду, минуте и складу (в журнале инвентаризаций только расхождения)
  function docsOf(journal) {
    var out = [], by = Object.create(null);
    journal.forEach(function (j) {
      if (DOCS.indexOf(j.t) < 0 || (j.t === 'Перемещение' && j.q > 0)) return;
      var to = j.t === 'Перемещение' ? String(j.cm).replace(/^→\s*/, '') : '', k = [j.t, j.d, j.wh, to].join('|'), x = by[k];
      if (!x) { x = by[k] = { t: j.t, no: lastNo(out, j.t) + 1, d: j.d, wh: j.wh, to: to, cm: PART, rows: [] }; out.push(x); }
      var inv = j.t === 'Инвентаризация' && /было (-?\d+), стало (-?\d+)/.exec(j.cm), u = /пачки: (.+)$/.exec(j.cm);
      x.rows.push({ c: j.c, was: inv ? int(inv[1]) : '', q: inv ? int(inv[2]) : Math.abs(j.q), u: u ? u[1].split(/\s+/).map(function (v) { return unitOf(v) || v; }) : [], scan: true });
    });
    return out;
  }
  function addDoc(s, t, now, wh, to, cm, rows) {
    if (!rows.length) return 0;
    var x = { t: t, no: lastNo(s.docs, t) + 1, d: now, wh: wh, to: to || '', cm: String(cm || ''), rows: rows };
    s.docs.push(x); return x.no;
  }
  // Полные коды пачек по товарам, без повторов
  function unitsBy(s, m, list) {
    var by = {};
    (list || []).forEach(function (v) { v = unitOf(v); var p = v && findByScan(s.products, m, v); if (p) { var l = by[p.c] = by[p.c] || []; if (l.indexOf(v) < 0) l.push(v); } });
    return by;
  }
  function docRows(map, by) { return Object.keys(map).filter(function (c) { return map[c]; }).map(function (c) { return { c: c, was: '', q: map[c], u: by[c] || [], scan: true }; }); }

  // Люди из Telegram: s.people[id] = {id, n, u, st, d}. Новый человек бронирует сразу, но до одобрения только один раз.
  var WAIT = 'ждёт', YES = 'одобрен', NO = 'заблокирован';
  function activeOf(s, tg) { return s.orders.filter(function (o) { return o.tg && String(o.tg) === String(tg) && (o.st === 'Новая' || o.st === 'Собрана'); }); }
  function cancel(s, o, now) {
    o.items.forEach(function (it) { if (it.st === 'активна') { it.st = 'отменена'; log(s, now, it.c, '', 'Отмена брони', it.q, o.id); } });
    o.st = 'Отменена';
  }

  var A = {
    catalog: function (s) {
      var r = reserved(s);
      return { ok: true, products: s.products.filter(function (p) { return p.show !== false; }).map(function (p) {
        return { c: p.c, br: p.br, l: p.l, w: p.w, t: shortTitle(p.n, p.br, p.l), f: p.f, p: p.p, s: strengthOf(p), g: flavorGroups(p), ph: p.ph, a: Math.max(0, avail(p, r)) };
      }), mixes: s.mixes || [] };
    },

    reserve: function (s, a, now) {
      var name = String(a.name || '').trim().slice(0, 60);
      if (!name) return err('Укажи имя');
      // a.admin: бронь вручную из админки, пароль проверяет сервер.
      // a.who ставит только сервер после проверки подписи Telegram (в демо-режиме его нет)
      var w = a.who, who = null;
      if (w) {
        who = (s.people || {})[w.id] || { id: w.id, st: WAIT, d: now };
        if (w.owner) who.st = YES;
        if (who.st === NO) return err('Бронь недоступна. Напиши хозяину');
        if (who.st !== YES && activeOf(s, w.id).length) return err('Твоя первая бронь ещё ждёт одобрения. После него можно бронировать дальше');
      }
      // Код приводим к коду товара: штрихкод и код товара это одна и та же позиция
      var want = Object.create(null), m = index(s);
      (a.items || []).forEach(function (it) { var q = int(it.q), p = m[it.c], c = p ? p.c : String(it.c); if (q > 0) want[c] = (want[c] || 0) + q; });
      var codes = Object.keys(want);
      if (!codes.length) return err('Корзина пуста');
      var r = reserved(s), short = [];
      codes.forEach(function (c) {
        var p = m[c];
        var av = p && (p.show !== false || a.admin) ? Math.max(0, avail(p, r)) : 0;
        if (want[c] > av) short.push({ c: c, a: av });
      });
      if (short.length) return { ok: false, error: 'Часть товаров уже разобрали', short: short };
      s.seq = (s.seq || 1000) + 1;
      var o = { id: s.seq, d: now, name: name, st: 'Новая', wh: '', cm: String(a.cm || '').slice(0, 200), items: [] };
      codes.forEach(function (c) { o.items.push({ c: c, q: want[c], iss: 0, st: 'активна' }); log(s, now, c, '', 'Бронь', want[c], o.id); });
      s.orders.push(o);
      if (who) { who.n = w.n; who.u = w.u; o.tg = w.id; s.people = s.people || {}; s.people[w.id] = who; s._pDirty = true; }
      return { ok: true, id: o.id, pending: !!who && who.st !== YES };
    },

    orders: function (s) { return { ok: true, orders: s.orders.slice().reverse(), people: s.people || {} }; },

    // Человек и его открытые брони: для страницы одобрения
    person: function (s, a) {
      var p = (s.people || {})[a.id], m = index(s); if (!p) return err('Человек не найден');
      return { ok: true, person: p, orders: activeOf(s, a.id).map(function (o) {
        return { id: o.id, d: o.d, name: o.name, cm: o.cm, items: o.items.filter(function (it) { return it.st === 'активна'; }).map(function (it) { return { t: fullName(m[it.c] || { n: it.c }), q: it.q }; }) };
      }) };
    },

    // yes = true: одобрить или разблокировать; иначе заблокировать и отменить открытые брони
    approve: function (s, a, now) {
      var p = (s.people || {})[a.id]; if (!p) return err('Человек не найден');
      p.st = a.yes === true ? YES : NO; s._pDirty = true;
      if (p.st === NO) activeOf(s, a.id).forEach(function (o) { cancel(s, o, now); });
      return { ok: true, st: p.st };
    },

    stock: function (s) {
      var r = reserved(s);
      return { ok: true, products: s.products.map(function (p) {
        var o = {}; for (var k in p) o[k] = p[k];
        o.t = shortTitle(p.n, p.br, p.l); o.str = strengthOf(p); o.res = r[p.c] || 0; return o;
      }) };
    },

    docs: function (s) { return { ok: true, docs: (s.docs || docsOf(s.journal)).slice(-200).reverse() }; },

    journal: function (s) { return { ok: true, journal: s.journal.slice(-500).reverse() }; },

    setStatus: function (s, a, now) {
      var o = findOrder(s, a.id);
      if (!o) return err('Бронь не найдена');
      var to = a.status;
      if (STATUSES.indexOf(to) < 0) return err('Неизвестный статус');
      if (o.st === 'Передана' || o.st === 'Отменена') return err('Бронь уже закрыта');
      if (to === o.st) return { ok: true };
      if (to === 'Собрана') { o.wh = a.wh || o.wh || WH[0]; whKey(o.wh); }
      if (to === 'Передана') {
        var w = a.wh || o.wh || WH[0], k = whKey(w), k2 = k === 'dom' ? 'off' : 'dom', m = index(s);
        o.wh = w;
        var gone = unitsGone(s, a.units); if (gone.length) return err(goneMsg(s, gone));
        var units = {};
        (a.units || []).forEach(function (u) { var p = findByScan(s.products, m, u); if (p) (units[p.c] = units[p.c] || []).push(unitOf(u) || String(u).trim()); });
        o.items.forEach(function (it) {
          if (it.st !== 'активна') return;
          if (units[it.c]) it.u = units[it.c].join(' ');
          var p = m[it.c];
          if (p) {
            var take = Math.min(Math.max(p[k], 0), it.q), rest = it.q - take;
            p[k] -= take; if (take) log(s, now, it.c, w, 'Выдача', -take, o.id);
            if (rest) {
              var t2 = Math.min(Math.max(p[k2], 0), rest), w2 = k2 === 'dom' ? 'Дом' : 'Офис';
              p[k2] -= t2; if (t2) log(s, now, it.c, w2, 'Выдача', -t2, o.id);
              if (rest - t2) { p[k] -= rest - t2; log(s, now, it.c, w, 'Выдача', -(rest - t2), o.id, 'Не хватало на складах'); }
            }
          }
          it.iss = it.q; it.st = 'выдана';
        });
        unitsMark(s, a.units, function (v) { return findByScan(s.products, m, v); }, 'Выдача', o.id, w, now);
      }
      if (to === 'Отменена') cancel(s, o, now);
      if (a.cm != null) o.cm = String(a.cm).slice(0, 200);
      o.st = to;
      return { ok: true };
    },

    // Поправить количество в брони при сборке (0 = убрать позицию)
    setQty: function (s, a, now) {
      var o = findOrder(s, a.id);
      if (!o || (o.st !== 'Новая' && o.st !== 'Собрана')) return err('Бронь нельзя изменить');
      var it = null; o.items.forEach(function (x) { if (x.c === a.c && x.st === 'активна') it = x; });
      if (!it && !a.add) return err('Позиция не найдена');
      var q = Math.max(0, int(a.q)), p = index(s)[a.c], r = reserved(s);
      // add = true: добавить q штук, даже если такой позиции в брони не было
      if (a.add) {
        if (!p) return err('Товар не найден');
        if (!q) return err('Укажи количество');
        var free = Math.max(0, avail(p, r));
        if (q > free) return err('Доступно только ' + free);
        if (it) it.q += q; else o.items.push({ c: p.c, q: q, iss: 0, st: 'активна' });
        log(s, now, p.c, '', 'Изменение брони', q, o.id);
        return { ok: true };
      }
      var max = p ? avail(p, r) + it.q : it.q;
      if (q > max) return err('Доступно только ' + max);
      log(s, now, a.c, '', 'Изменение брони', q - it.q, o.id);
      it.q = q; if (!q) it.st = 'отменена';
      return { ok: true };
    },

    // Инвентаризация склада. full=true: всё, что не отсканировали, обнуляется.
    // В документ идёт полный список факта, включая совпавшее с учётом (в журнал только расхождения).
    inventory: function (s, a, now) {
      s.docs = s.docs || docsOf(s.journal);
      var k = whKey(a.wh), rs = resolve(s, a.counts), n = 0, by = unitsBy(s, rs.idx, a.units), rows = [];
      s.products.forEach(function (p) {
        var has = Object.prototype.hasOwnProperty.call(rs.map, p.c);
        if (!has && !a.full) return;
        var fact = has ? rs.map[p.c] : 0, diff = fact - p[k];
        if (has || diff) rows.push({ c: p.c, was: p[k], q: fact, scan: has, u: by[p.c] || [] });
        if (diff) { log(s, now, p.c, a.wh, 'Инвентаризация', diff, '', 'было ' + p[k] + ', стало ' + fact); p[k] = fact; n++; }
      });
      return { ok: true, changed: n, no: addDoc(s, 'Инвентаризация', now, a.wh, '', a.cm, rows), unknown: rs.unknown };
    },

    receive: function (s, a, now) {
      s.docs = s.docs || docsOf(s.journal);
      var k = whKey(a.wh), rs = resolve(s, a.counts);
      unitsBack(s, a.units);
      Object.keys(rs.map).forEach(function (c) { var q = rs.map[c]; if (q) { rs.idx[c][k] += q; log(s, now, c, a.wh, 'Приход', q, '', a.cm); } });
      return { ok: true, no: addDoc(s, 'Приход', now, a.wh, '', a.cm, docRows(rs.map, unitsBy(s, rs.idx, a.units))), unknown: rs.unknown };
    },

    // Списание со склада (брак, подарок без брони, пропажа)
    writeoff: function (s, a, now) {
      s.docs = s.docs || docsOf(s.journal);
      var k = whKey(a.wh), gone = unitsGone(s, a.units);
      if (gone.length) return err(goneMsg(s, gone));
      var rs = resolve(s, a.counts), by = unitsBy(s, rs.idx, a.units);
      Object.keys(rs.map).forEach(function (c) { var q = rs.map[c]; if (q) { rs.idx[c][k] -= q; log(s, now, c, a.wh, 'Списание', -q, '', [a.cm, by[c] ? 'пачки: ' + by[c].join(' ') : ''].filter(Boolean).join('; ')); } });
      unitsMark(s, a.units, function (v) { return findByScan(s.products, rs.idx, v); }, 'Списание', '', a.wh, now);
      return { ok: true, no: addDoc(s, 'Списание', now, a.wh, '', a.cm, docRows(rs.map, by)), unknown: rs.unknown };
    },

    // Привязать код маркировки или EAN к товару: дальше сканер узнаёт его сам
    linkCode: function (s, a) {
      var p = index(s)[a.c]; if (!p) return err('Товар не найден');
      var g = gtinOf(a.code); if (!g) return err('Не удалось выделить EAN из кода');
      var other = findByScan(s.products, {}, g);
      if (other && other !== p) return err('Этот EAN уже привязан к ' + fullName(other));
      var list = eans(p); if (list.indexOf(g) < 0) list.push(g);
      p.e = list.join(', '); s._eDirty = true;
      return { ok: true, ean: g };
    },

    move: function (s, a, now) {
      var kf = whKey(a.from), kt = whKey(a.to);
      if (kf === kt) return err('Склады совпадают');
      s.docs = s.docs || docsOf(s.journal);
      var rs = resolve(s, a.counts);
      Object.keys(rs.map).forEach(function (c) {
        var q = rs.map[c], p = rs.idx[c]; if (!q) return;
        p[kf] -= q; p[kt] += q;
        log(s, now, c, a.from, 'Перемещение', -q, '', '→ ' + a.to); log(s, now, c, a.to, 'Перемещение', q, '', '← ' + a.from);
      });
      return { ok: true, no: addDoc(s, 'Перемещение', now, a.from, a.to, a.cm, docRows(rs.map, unitsBy(s, rs.idx, a.units))), unknown: rs.unknown };
    }
  };

  var ADMIN = ['orders', 'person', 'approve', 'stock', 'journal', 'docs', 'setStatus', 'setQty', 'inventory', 'receive', 'move', 'writeoff', 'linkCode'];
  var WRITE = ['reserve', 'approve', 'setStatus', 'setQty', 'inventory', 'receive', 'move', 'writeoff', 'linkCode'];

  function run(s, a, now) {
    var f = a && Object.prototype.hasOwnProperty.call(A, a.action) && A[a.action];
    if (!f) return err('Неизвестное действие');
    try { return f(s, a, now); } catch (e) { return err(String(e && e.message || e)); }
  }

  return { run: run, shortTitle: shortTitle, fullName: fullName, strengthOf: strengthOf, findByScan: findByScan, gtinOf: gtinOf, unitOf: unitOf, fixScan: fixScan, docsOf: docsOf, DOCS: DOCS, index: index, STRENGTHS: STRENGTHS, flavorGroups: flavorGroups, FLAVORS: FLAV.map(function (x) { return x[0]; }), ADMIN: ADMIN, WRITE: WRITE, WH: WH, STATUSES: STATUSES };
})();
// ===== Google Apps Script: веб-API над таблицей =====
// Установка: Расширения → Apps Script, вставить этот файл целиком в Code.gs,
// Настройки проекта → Свойства скрипта: ADMIN_KEY = ваш пароль для админки,
// BOT_TOKEN = токен бота, OWNER_CHAT_ID = ваш id в Telegram (уведомления и одобрение новых людей).
// Развернуть → Новое развертывание → Веб-приложение, «Выполнять как: я», «Доступ: все».

// Кто может бронировать на сайте: false = любой по имени (как сейчас), true = только из Telegram через бота (нужен BOT_TOKEN).
var TG_ONLY = false;

var SH = { products: 'Товары', stock: 'Остатки', orders: 'Брони', items: 'Позиции', journal: 'Журнал', mixes: 'Миксы', units: 'Экземпляры', people: 'Люди', docs: 'Документы' };
var SITE = 'https://etotbelov.github.io/krepkie-legkie/';
// Лист «Люди»: кто бронировал через Telegram. Статус можно править руками: ждёт, одобрен, заблокирован.
var PEOPLE_HEAD = ['Telegram id', 'Имя', 'Ник', 'Статус', 'Первая бронь'];
// Лист «Экземпляры»: длинные коды пачек (DataMatrix), которые ушли со склада. Защищает от двойного списания одной пачки.
var UNIT_HEAD = ['Код пачки (DataMatrix)', 'Код товара', 'EAN', 'Операция', '№ брони', 'Дата', 'Склад'];
// Лист «Документы»: инвентаризации, приходы, перемещения и списания с номерами, по строке на товар. Новые дописываются вниз.
var DOC_HEAD = ['Документ', '№', 'Дата', 'Склад', 'Куда', 'Код товара', 'Название', 'Было', 'Кол-во', 'Разница', 'Полные коды пачек', 'Отсканировано', 'Комментарий'];

function num_(v) { var n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; }
function sheet_(name) { var s = SpreadsheetApp.getActive().getSheetByName(name); if (!s) throw new Error('Нет листа ' + name); return s; }
function rows_(name) { var v = sheet_(name).getDataRange().getDisplayValues(); v.shift(); return v.map(function (r) { return r.map(unsafe_); }); }

// Защита от формул: текст, который таблица могла бы выполнить (=, +, -, @ в начале), пишем с невидимым символом впереди.
// При чтении символ убирается, поэтому перезапись листа ничего не накапливает.
var GUARD = '\u200b';
function safe_(v) { return typeof v === 'string' && /^[\s\u200b]*[=+\-@]/.test(v) ? GUARD + v : v; }
function unsafe_(v) { return String(v).replace(/^\u200b+/, ''); }
function safeRows_(data) { return data.map(function (r) { return r.map(safe_); }); }
function now_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm'); }

function load_(action) {
  // Документы нужны только операциям склада. Листа ещё нет: прошлые операции соберутся из журнала.
  var hasDocs = !!SpreadsheetApp.getActive().getSheetByName(SH.docs), needDocs = ['docs', 'inventory', 'receive', 'move', 'writeoff'].indexOf(action) >= 0;
  var docs = needDocs && hasDocs ? docs_() : undefined, withJournal = action === 'journal' || (needDocs && !hasDocs);
  var st = rows_(SH.stock);
  var products = rows_(SH.products).filter(function (r) { return String(r[0]).trim(); }).map(function (r, i) {
    var s = st[i] || [];
    return { c: String(r[0]).trim(), b: String(r[1]).trim(), br: r[2], l: r[3], w: num_(r[4]), n: r[5], f: r[6], p: num_(r[7]),
      s: r[8], g: r[9], ph: r[10], show: String(r[11]).trim().toLowerCase() !== 'нет', e: String(r[12] || '').trim(), dom: num_(s[2]), off: num_(s[3]) };
  });
  var orders = [], byId = {}, seq = 1000;
  rows_(SH.orders).forEach(function (r) {
    if (!String(r[0]).trim()) return;
    var o = { id: num_(r[0]), d: r[1], name: r[2], st: r[3], wh: r[4], cm: r[5], tg: String(r[7] || '').trim(), items: [] };
    orders.push(o); byId[o.id] = o; seq = Math.max(seq, o.id);
  });
  rows_(SH.items).forEach(function (r) {
    var o = byId[num_(r[0])]; if (!o) return;
    o.items.push({ c: String(r[1]).trim(), q: num_(r[2]), iss: num_(r[3]), st: r[4], u: String(r[5] || '').split(/\s+/).map(function (v) { return KL.unitOf(v) || v; }).join(' ') });
  });
  var journal = withJournal ? rows_(SH.journal).map(function (r) { return { d: r[0], c: r[1], wh: r[2], t: r[3], q: num_(r[4]), id: r[5], cm: r[6] }; }) : [];
  var units = {}, us = SpreadsheetApp.getActive().getSheetByName(SH.units);
  if (us) rows_(SH.units).forEach(function (r) { var v = KL.unitOf(r[0]) || String(r[0]).trim(); if (v) units[v] = { c: String(r[1]).trim(), t: r[3], id: r[4], d: r[5], wh: r[6] }; });
  var people = Object.create(null), stOf = function (v) { v = String(v).trim().toLowerCase(); return v === 'одобрен' || v === 'заблокирован' ? v : 'ждёт'; };
  if (SpreadsheetApp.getActive().getSheetByName(SH.people)) rows_(SH.people).forEach(function (r) { var id = String(r[0]).trim(); if (id) people[id] = { id: id, n: r[1], u: r[2], st: stOf(r[3]), d: r[4] }; });
  return { docs: docs, _d0: docs ? docs.length : 0, people: people, products: products, orders: orders, seq: seq, journal: journal, _j0: journal.length, mixes: mixes_(), units: units };
}

function docs_() {
  var out = [], by = {};
  rows_(SH.docs).forEach(function (r) {
    if (!String(r[0]).trim()) return;
    var k = r[0] + '|' + r[1], x = by[k];
    if (!x) { x = by[k] = { t: r[0], no: num_(r[1]), d: r[2], wh: r[3], to: r[4], cm: r[12], rows: [] }; out.push(x); }
    x.rows.push({ c: String(r[5]).trim(), was: r[7] === '' ? '' : num_(r[7]), q: num_(r[8]), u: r[10].split(/\s+/).filter(Boolean), scan: r[11] === 'да' });
  });
  return out;
}

// Лист «Миксы»: строка с названием начинает микс, следующие строки без названия добавляют к нему вкусы.
function mixes_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(SH.mixes); if (!sh) return [];
  var v = sh.getDataRange().getDisplayValues(); v.shift();
  var out = [], m = null;
  v.forEach(function (r) {
    if (String(r[0]).trim()) { m = { n: String(r[0]).trim(), s: String(r[1]).trim(), d: String(r[2]).trim(), parts: [], off: String(r[7]).trim().toLowerCase() === 'нет' }; out.push(m); }
    if (m && String(r[5]).trim()) m.parts.push({ br: String(r[3]).trim(), l: String(r[4]).trim(), t: String(r[5]).trim(), pct: num_(r[6]) });
  });
  return out.filter(function (x) { return !x.off && x.parts.length; });
}

// formulas = true только для листа, где формулы пишет сам скрипт
function write_(name, data, cols, textCols, formulas) {
  var sh = sheet_(name), last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, cols).clearContent();
  (textCols || []).forEach(function (c) { sh.getRange(2, c, Math.max(data.length, 1), 1).setNumberFormat('@'); });
  if (data.length) sh.getRange(2, 1, data.length, cols).setValues(formulas ? data : safeRows_(data));
}

// Разделитель аргументов формул зависит от языка таблицы: в русской это «;».
function sep_() {
  var loc = String(SpreadsheetApp.getActive().getSpreadsheetLocale() || 'en');
  return /^(en|ja|zh|ko|th|he|iw|hi|ms|fil|tl|ar|ur)/.test(loc) ? ',' : ';';
}

function ensure_(name, head) {
  var ss = SpreadsheetApp.getActive(); if (ss.getSheetByName(name)) return;
  var sh = ss.insertSheet(name); sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold'); sh.setFrozenRows(1);
}

function save_(s) {
  var d = sep_();
  if (s._eDirty) {
    var ps = sheet_(SH.products);
    if (!String(ps.getRange(1, 13).getValue()).trim()) ps.getRange(1, 13).setValue('EAN (из маркировки)');
    ps.getRange(2, 13, s.products.length, 1).setNumberFormat('@').setValues(s.products.map(function (p) { return [safe_(p.e || '')]; }));
  }
  write_(SH.stock, s.products.map(function (p, i) {
    var r = i + 2;
    return ['=Товары!A' + r, '=Товары!F' + r, p.dom, p.off, '=C' + r + '+D' + r,
      '=SUMIFS(Позиции!C:C' + d + 'Позиции!B:B' + d + 'A' + r + d + 'Позиции!E:E' + d + '"активна")', '=E' + r + '-F' + r];
  }), 7, null, true);
  var px = {}; s.products.forEach(function (p) { px[p.c] = p; });
  var sostav = function (o) { return o.items.filter(function (it) { return o.st === 'Отменена' || it.st !== 'отменена'; }).map(function (it) {
    return KL.fullName(px[it.c] || { n: it.c }) + ' × ' + it.q + (it.u ? ' [' + it.u.split(' ').join(', ') + ']' : ''); }).join('\n'); };
  var os = sheet_(SH.orders);
  if (!String(os.getRange(1, 8).getValue()).trim()) os.getRange(1, 8).setValue('Telegram id');
  write_(SH.orders, s.orders.map(function (o) { return [o.id, o.d, o.name, o.st, o.wh, o.cm, sostav(o), o.tg || '']; }), 8, [2, 3, 6, 7, 8]);
  var items = [];
  s.orders.forEach(function (o) { o.items.forEach(function (it) { items.push([o.id, it.c, it.q, it.iss, it.st, it.u || '', KL.fullName(px[it.c] || { n: it.c })]); }); });
  write_(SH.items, items, 7, [2, 6, 7]);
  if (s._pDirty) {
    ensure_(SH.people, PEOPLE_HEAD);
    write_(SH.people, Object.keys(s.people).map(function (id) { var p = s.people[id]; return [id, p.n, p.u, p.st, p.d]; }), 5, [1, 2, 3, 5]);
  }
  if (s._uDirty) {
    ensure_(SH.units, UNIT_HEAD);
    write_(SH.units, Object.keys(s.units).map(function (v) { var u = s.units[v]; return [v, u.c, KL.gtinOf(v), u.t, u.id, u.d, u.wh]; }), 7, [1, 2, 3, 6]);
  }
  var dr = [];
  (s.docs || []).slice(s._d0).forEach(function (x) { x.rows.forEach(function (r) {
    dr.push([x.t, x.no, x.d, x.wh, x.to, r.c, KL.fullName(px[r.c] || { n: r.c }), r.was, r.q, r.was === '' ? '' : r.q - r.was, r.u.join('\n'), r.scan ? 'да' : 'нет, обнулено', x.cm]); }); });
  if (dr.length) {
    ensure_(SH.docs, DOC_HEAD);
    var ds = sheet_(SH.docs), at = ds.getLastRow() + 1;
    if (at + dr.length - 1 > ds.getMaxRows()) ds.insertRowsAfter(ds.getMaxRows(), at + dr.length - 1 - ds.getMaxRows());
    [3, 6, 11, 13].forEach(function (c) { ds.getRange(at, c, dr.length, 1).setNumberFormat('@'); });
    ds.getRange(at, 1, dr.length, DOC_HEAD.length).setValues(safeRows_(dr));
  }
  var add = s.journal.slice(s._j0).map(function (j) { return [j.d, j.c, j.wh, j.t, j.q, j.id, j.cm]; });
  if (add.length) {
    var js = sheet_(SH.journal), from = js.getLastRow() + 1;
    if (from + add.length - 1 > js.getMaxRows()) js.insertRowsAfter(js.getMaxRows(), from + add.length - 1 - js.getMaxRows());
    js.getRange(from, 1, add.length, 1).setNumberFormat('@');
    js.getRange(from, 2, add.length, 1).setNumberFormat('@');
    js.getRange(from, 7, add.length, 1).setNumberFormat('@');
    js.getRange(from, 1, add.length, 7).setValues(safeRows_(add));
  }
}

// Уведомление владельцу в Telegram: свойства скрипта BOT_TOKEN и OWNER_CHAT_ID
function notify_(s, id, pending) {
  var pr = PropertiesService.getScriptProperties(), token = String(pr.getProperty('BOT_TOKEN') || '').trim(), chat = String(pr.getProperty('OWNER_CHAT_ID') || '').trim();
  if (!token || !chat) return;
  try {
    var o = s.orders.filter(function (x) { return x.id === id; })[0], idx = {}, sum = 0;
    s.products.forEach(function (p) { idx[p.c] = p; });
    var lines = o.items.map(function (it) { var p = idx[it.c] || {}; sum += it.q * (p.p || 0); return '• ' + KL.fullName(p.n ? p : { n: it.c }) + ' × ' + it.q; });
    var text = 'Новая бронь №' + id + ' от ' + o.name + '\n' + lines.join('\n') + '\nИтого: ' + sum + ' ₽' + (o.cm ? '\nКомментарий: ' + o.cm : '');
    var p = (s.people || {})[o.tg], send = function (extra) {
      var body = { chat_id: chat, text: text }; for (var k in extra) body[k] = extra[k];
      return UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', { method: 'post', payload: body, muteHttpExceptions: true }).getResponseCode() === 200;
    };
    if (p) text += '\nTelegram: ' + p.n + (p.u ? ' @' + p.u : '');
    if (!pending) { send(); return; }
    text += '\n\nЭто новый человек. Бронь отложена и ждёт твоего решения.';
    // Кнопка открывает страницу с двумя кнопками: от предпросмотра ссылки ничего не сработает
    if (!send({ reply_markup: JSON.stringify({ inline_keyboard: [[{ text: 'Одобрить или отклонить', web_app: { url: SITE + 'approve.html?id=' + p.id } }]] }) })) send();
  } catch (e) {}
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet() { return json_({ ok: true, service: 'Крепкие лёгкие' }); }

// Кто открыл каталог: Telegram подписывает initData токеном бота, подделать её без токена нельзя.
function bytes_(s) { return Utilities.newBlob(s).getBytes(); }
function tgUser_(initData) {
  var pr = PropertiesService.getScriptProperties(), token = String(pr.getProperty('BOT_TOKEN') || '').trim();
  if (!token) return { error: 'Бронь пока не работает: хозяин не подключил бота' };
  if (!initData || typeof initData !== 'string' || initData.length > 8000) return { error: 'Бронь только в Telegram. Открой каталог через бота' };
  var bad = { error: 'Telegram не подтвердил вход. Закрой каталог и открой его из бота заново' }, f = Object.create(null);
  try {
    initData.split('&').forEach(function (kv) { var i = kv.indexOf('='); f[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); });
    var check = Object.keys(f).filter(function (k) { return k !== 'hash'; }).sort().map(function (k) { return k + '=' + f[k]; }).join('\n');
    var secret = Utilities.computeHmacSha256Signature(bytes_(token), bytes_('WebAppData'));
    var hash = Utilities.computeHmacSha256Signature(bytes_(check), secret).map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
    if (hash !== f.hash) return bad;
    // Подпись живёт сутки
    if (!(Date.now() / 1000 - Number(f.auth_date) < 86400)) return bad;
    var u = JSON.parse(f.user);
    if (!u.id || u.is_bot) return bad;
    return { id: String(u.id), n: [u.first_name, u.last_name].filter(Boolean).join(' ').slice(0, 100), u: String(u.username || ''),
      owner: String(u.id) === String(pr.getProperty('OWNER_CHAT_ID') || '').trim() };
  } catch (x) { return bad; }
}

// Имя бота для кнопки «Открыть в Telegram» в обычном браузере
function botName_() {
  var token = String(PropertiesService.getScriptProperties().getProperty('BOT_TOKEN') || '').trim(); if (!token) return '';
  var cache = CacheService.getScriptCache(), n = cache.get('bot'); if (n) return n;
  try { n = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/getMe', { muteHttpExceptions: true }).getContentText()).result.username; cache.put('bot', n, 21600); return n; } catch (x) { return ''; }
}

function doPost(e) {
  var a;
  try { a = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, error: 'Плохой запрос' }); }
  if (!a || typeof a !== 'object') return json_({ ok: false, error: 'Плохой запрос' });
  if (KL.ADMIN.indexOf(a.action) >= 0) {
    var key = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
    // Одобрять людей хозяин может и без пароля: из своего Telegram
    var own = (a.action === 'person' || a.action === 'approve') && a.tg && tgUser_(a.tg).owner === true;
    if (!own && (!key || a.key !== key)) return json_({ ok: false, error: 'Неверный пароль', auth: true });
  }
  // Проверяем до блокировки и чтения таблицы, чтобы чужие запросы не занимали очередь
  delete a.who;
  if (a.action === 'reserve' && a.admin) { // бронь вручную из админки
    var ak = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
    if (!ak || a.key !== ak) return json_({ ok: false, error: 'Неверный пароль', auth: true });
  } else if (a.action === 'reserve' && TG_ONLY) {
    var who = tgUser_(a.tg);
    if (who.error) return json_({ ok: false, error: who.error });
    a.who = who;
  }
  var write = KL.WRITE.indexOf(a.action) >= 0, lock = LockService.getScriptLock();
  if (write && !lock.tryLock(20000)) return json_({ ok: false, error: 'Сервер занят, попробуй ещё раз' });
  try {
    var s = load_(a.action);
    var res = KL.run(s, a, now_());
    if (write && res.ok) { save_(s); SpreadsheetApp.flush(); }
    if (a.action === 'catalog' && res.ok && TG_ONLY) { res.tg = true; res.bot = botName_(); }
    if (a.action === 'reserve' && res.ok && !a.admin) notify_(s, res.id, res.pending);
    return json_(res);
  } catch (x) {
    return json_({ ok: false, error: String(x && x.message || x) });
  } finally {
    if (write) lock.releaseLock();
  }
}
