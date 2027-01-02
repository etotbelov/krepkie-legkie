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
