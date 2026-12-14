/* Движок проверки: только правила, без ИИ и без сети.
   Обычный скрипт (не модуль), чтобы страница открывалась и с диска. Данные — в assignments.js. */
var Rules = (function () {
  'use strict';

  var DISCLAIMER = 'Это предварительная проверка по опубликованному заданию и критериям, а не окончательная оценка преподавателя.';

  // rank — порядок приоритетов из ТЗ 8.4 (меньше — важнее).
  var CATEGORIES = {
    safety: { label: 'Безопасность', icon: '⚠', rank: 1 },
    required_element: { label: 'Обязательный элемент', icon: '◆', rank: 2 },
    consistency: { label: 'Согласованность частей', icon: '⇄', rank: 3 },
    fact_assumption: { label: 'Факт / предположение / неизвестное', icon: '?', rank: 4 },
    reasoning: { label: 'Логика вывода', icon: '→', rank: 4 },
    concept_application: { label: 'Применение понятия', icon: '✎', rank: 4 },
    format: { label: 'Объём и формат', icon: '#', rank: 4 },
    specificity: { label: 'Конкретность', icon: '◎', rank: 5 },
    optional: { label: 'Необязательное улучшение', icon: '+', rank: 6 }
  };
  var STATUS_LABELS = { critical: 'Работу стоит доработать', needs_revision: 'Нужны уточнения', ok: 'Обязательные элементы найдены' };
  var REQ_STATUS_LABELS = { present: 'найден', partial: 'частично', missing: 'не найден', uncertain: 'невозможно определить' };

  // Слово — буквы/цифры; дефисные слова считаются одним; тире и знаки не считаются.
  function countWords(text) {
    return (text.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) || []).length;
  }

  // Маркер — начало слова или фразы («хран» найдёт «хранит», «хранятся»); «re:…» — регулярное выражение.
  var cache = {};
  function markerRx(list) {
    var key = list.join('\u0000');
    if (!cache[key]) {
      var parts = list.map(function (m) {
        if (m.indexOf('re:') === 0) return '(?:' + m.slice(3) + ')';
        return m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+').replace(/[её]/g, '[её]');
      });
      cache[key] = new RegExp('(?<![\\p{L}\\p{N}])(?:' + parts.join('|') + ')', 'iu');
    }
    return cache[key];
  }
  function find(list, s) {
    if (!list || !list.length) return null;
    var m = markerRx(list).exec(s);
    return m ? m[0] : null;
  }

  // Предложения с позициями в исходном тексте. Точка после сокращения («т. д.», «др.») или инициала
  // и точка перед строчной буквой предложение не заканчивают; перенос строки — заканчивает.
  var ABBR = /^(т|д|п|е|др|см|г|гг|ул|им|рис|стр|с|н|напр|англ|рус|тыс|млн|руб)$/i;
  function sentences(text) {
    var out = [], start = 0, m;
    var re = /[.!?…]+["»”)]?(?=\s|$)|\n/g;
    function push(end) {
      var piece = text.slice(start, end);
      var lead = piece.length - piece.replace(/^\s+/, '').length;
      var body = piece.trim();
      if (/[\p{L}\p{N}]/u.test(body)) out.push({ start: start + lead, end: start + lead + body.length, text: body });
      start = end;
    }
    while ((m = re.exec(text))) {
      if (m[0] !== '\n') {
        var word = (text.slice(start, m.index).match(/(\p{L}+)$/u) || ['', ''])[1];
        var next = (text.slice(m.index + m[0].length).match(/^\s*(\S)/) || ['', ''])[1];
        if (m[0] === '.' && (ABBR.test(word) || /^\p{Lu}$/u.test(word))) continue;
        if (/\p{Ll}/u.test(next)) continue;
      }
      push(m.index + m[0].length);
    }
    push(text.length);
    return out;
  }

  var PRIVACY = [
    { kind: 'email', secret: false, label: 'адрес электронной почты', re: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g },
    { kind: 'phone', secret: false, label: 'номер телефона', re: /(?<![\d\w])(?:\+7|8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}(?!\d)/g },
    { kind: 'person', secret: false, label: 'ФИО', re: /(?<![\p{L}])(?:[А-ЯЁ][а-яё]+\s+[А-ЯЁ][а-яё]+\s+[А-ЯЁ][а-яё]+(?:ович|евич|ич|овна|евна|ична|инична)|[А-ЯЁ][а-яё]+\s+[А-ЯЁ]\.\s?[А-ЯЁ]\.|[А-ЯЁ]\.\s?[А-ЯЁ]\.\s?[А-ЯЁ][а-яё]+)(?![\p{L}])/gu },
    { kind: 'token', secret: true, label: 'токен или ключ доступа', re: /\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|xox[abposr]-[A-Za-z0-9-]{10,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g },
    { kind: 'password', secret: true, label: 'пароль', re: /(?:пароль|password|passwd|pwd)\s*[:=]\s*\S+/giu },
    { kind: 'access_link', secret: true, label: 'ссылка с доступом', re: /https?:\/\/\S*[?&](?:token|key|access_token|auth|sig|signature)=[^\s&]+/gi }
  ];
  function scanPrivacy(text) {
    var found = [];
    PRIVACY.forEach(function (rule) {
      var m;
      rule.re.lastIndex = 0;
      while ((m = rule.re.exec(text))) found.push({ kind: rule.kind, label: rule.label, secret: rule.secret, start: m.index, end: m.index + m[0].length });
    });
    return found.sort(function (a, b) { return a.start - b.start; });
  }

  function checkElement(el, sents) {
    if (el.text_checkable === false) {
      return { requirement_id: el.id, title: el.title, status: 'uncertain', evidence: [], found: [], missing: [],
        reason: 'По вставленному тексту это проверить нельзя. Проверьте сами перед отправкой.' };
    }
    var found = [], missing = [], evidence = [];
    el.parts.forEach(function (part) {
      var hit = null;
      for (var i = 0; i < sents.length && !hit; i++) if (find(part.any, sents[i].text)) hit = sents[i];
      if (hit) {
        found.push(part.label);
        if (evidence.indexOf(hit) < 0) evidence.push(hit);
      } else missing.push(part.label);
    });
    var need = el.min || el.parts.length;
    var status = found.length >= need ? 'present' : found.length ? 'partial' : 'missing';
    var reason = found.length ? 'Найдено: ' + found.join(', ') + '.' : 'Не найдено признаков этого элемента.';
    if (found.length && missing.length) reason += ' Не найдено: ' + missing.join(', ') + '.';
    return {
      requirement_id: el.id, title: el.title, status: status, found: found, missing: missing, reason: reason,
      evidence: evidence.slice(0, 2).map(function (s) { return { start: s.start, end: s.end, quote: s.text }; })
    };
  }

  function issueAt(rule, s, trigger, extra) {
    var i = {
      key: rule.id + '|' + (trigger || '').toLowerCase(), rule: rule.id,
      severity: rule.severity, category: rule.category, criterion_id: rule.criterion || null, requirement_id: rule.requirement || null,
      start: s ? s.start : null, end: s ? s.end : null, quote: s ? s.text : null, place: s ? null : 'Весь текст',
      observation: rule.observation, why_it_matters: rule.why, action: rule.action
    };
    for (var k in extra) i[k] = extra[k];
    return i;
  }

  function check(profile, text, previous, common) {
    var sents = sentences(text);
    var words = countWords(text);
    var off = profile.rules_off || [];
    var issues = [];

    var wl = profile.word_limit;
    // warn_above: превышение объёма отмечаем не сразу за верхней границей, а с запасом
    if (words < wl.min || words > (wl.warn_above || wl.max)) {
      issues.push(issueAt({
        id: 'word-limit', severity: 'required', category: 'format', criterion: 'completeness',
        observation: 'В тексте ' + words + ' слов, задание требует ' + wl.min + '–' + wl.max + '.' + (wl.note ? ' ' + wl.note : ''),
        why: 'Соблюдение объёма входит в критерий полноты.',
        action: words < wl.min ? 'Добавьте около ' + (wl.min - words) + ' слов по обязательным элементам.' : 'Сократите текст примерно на ' + (words - wl.max) + ' слов.'
      }, null, ''));
    }

    scanPrivacy(text).forEach(function (f) {
      var piece = text.slice(f.start, f.end);
      issues.push(issueAt({
        id: 'privacy-' + f.kind, severity: 'required', category: 'safety',
        observation: 'Возможно, в тексте ' + f.label + '.',
        why: f.secret ? 'Пароли, токены и ссылки с доступом нельзя передавать в учебной работе.' : 'Реальные имена и контакты не нужны для анализа и создают риск раскрытия персональных данных.',
        action: f.kind === 'person' ? 'Замените имя ролью или условным обозначением (например, «преподаватель А»).' : 'Удалите это из текста или замените условным обозначением.'
      }, { start: f.start, end: f.end, text: piece }, piece));
    });

    (common || []).concat(profile.phrase_rules || []).forEach(function (rule) {
      if (off.indexOf(rule.id) >= 0) return;
      sents.forEach(function (s) {
        var trigger = find(rule.any, s.text);
        if (!trigger) return;
        if (rule.also && !find(rule.also, s.text)) return;
        if (rule.unless && find(rule.unless, s.text)) return;
        issues.push(issueAt(rule, s, trigger));
      });
    });

    // Понятие названо, но рядом нет деталей, через которые оно применяется (ТЗ AC-05).
    (profile.concepts || []).forEach(function (c) {
      if (!c.terms || off.indexOf('concept-' + c.id) >= 0) return;
      var termRx = new RegExp(markerRx(c.terms).source + '[\\p{L}-]*', 'giu');
      sents.forEach(function (s, n) {
        var m = s.text.match(termRx);
        if (!m) return;
        var around = (s.text + ' ' + (sents[n + 1] ? sents[n + 1].text : '')).replace(termRx, ' ');
        if (find(c.apply, around)) return;
        issues.push(issueAt({
          id: 'concept-' + c.id, severity: 'required', category: 'concept_application', criterion: 'course_material',
          observation: 'Понятие «' + c.title + '» названо, но в этом и следующем предложении не связано с деталями случая.',
          why: 'Критерий «Работа с материалом курса»: упоминание понятия не считается применением. Дополнительные авторы и термины не требуются.',
          action: c.hint
        }, s, m[0]));
      });
    });

    // Дубли: в одном предложении остаётся одно замечание каждой категории.
    var spot = {};
    issues = issues.filter(function (i) {
      var k = i.category + '@' + i.start;
      return i.start == null || (!spot[k] && (spot[k] = true));
    });

    // Одинаковые ключи (то же правило и тот же маркер) нумеруются, чтобы сравнение версий различало повторы.
    var seen = {};
    issues.forEach(function (i) {
      seen[i.key] = (seen[i.key] || 0) + 1;
      if (seen[i.key] > 1) i.key += '#' + seen[i.key];
    });
    issues.sort(function (a, b) {
      return (a.severity === 'optional') - (b.severity === 'optional') || CATEGORIES[a.category].rank - CATEGORIES[b.category].rank || (a.start || 0) - (b.start || 0);
    });

    var requirements = profile.required_elements.map(function (el) { return checkElement(el, sents); });
    var result = {
      assignment_id: profile.id, assignment_version: profile.version, word_count: words,
      requirements: requirements, issues: issues, manual_checks: profile.manual_checks || [], disclaimer: DISCLAIMER
    };
    result.summary_status = summaryStatus(result);
    result.priorities = topPriorities(result);
    if (previous && previous.assignment_id === profile.id) result.comparison = compare(previous, result);
    return result;
  }

  function compare(prev, cur) {
    var now = {}, before = {};
    cur.issues.forEach(function (i) { now[i.key] = true; });
    prev.issues.forEach(function (i) { before[i.key] = true; });
    var prevReq = {};
    prev.requirements.forEach(function (r) { prevReq[r.requirement_id] = r.status; });
    return {
      resolved: prev.issues.filter(function (i) { return !now[i.key]; }),
      remaining: cur.issues.filter(function (i) { return before[i.key]; }).map(function (i) { return i.key; }),
      new: cur.issues.filter(function (i) { return !before[i.key]; }).map(function (i) { return i.key; }),
      requirements: cur.requirements.filter(function (r) { return prevReq[r.requirement_id] && prevReq[r.requirement_id] !== r.status; })
        .map(function (r) { return { title: r.title, from: prevReq[r.requirement_id], to: r.status }; })
    };
  }

  function summaryStatus(r) {
    if (r.requirements.some(function (q) { return q.status === 'missing'; }) ||
        r.issues.some(function (i) { return i.category === 'safety' && i.severity === 'required'; })) return 'critical';
    // uncertain — не пропуск: это то, что нельзя проверить по тексту.
    if (r.requirements.some(function (q) { return q.status === 'partial'; }) ||
        r.issues.some(function (i) { return i.severity === 'required'; })) return 'needs_revision';
    return 'ok';
  }

  // Не более трёх приоритетов (ТЗ 8.4, FR-FB-008). Отсутствующий элемент важнее частичного.
  function topPriorities(r) {
    var items = [];
    r.requirements.forEach(function (q) {
      if (q.status === 'missing') items.push({ rank: 2, text: 'Добавьте: ' + q.title.toLowerCase() });
      else if (q.status === 'partial') items.push({ rank: 2.5, text: 'Дополните «' + q.title + '»: ' + q.missing.join(', ') });
    });
    r.issues.forEach(function (i) {
      if (i.severity !== 'optional') items.push({ rank: CATEGORIES[i.category].rank, text: i.action });
    });
    var seen = {};
    return items
      .sort(function (a, b) { return a.rank - b.rank; })
      .filter(function (i) { return !seen[i.text] && (seen[i.text] = true); })
      .slice(0, 3)
      .map(function (i) { return i.text; });
  }

  return {
    DISCLAIMER: DISCLAIMER, CATEGORIES: CATEGORIES, STATUS_LABELS: STATUS_LABELS, REQ_STATUS_LABELS: REQ_STATUS_LABELS,
    countWords: countWords, sentences: sentences, scanPrivacy: scanPrivacy, find: find, check: check
  };
})();
