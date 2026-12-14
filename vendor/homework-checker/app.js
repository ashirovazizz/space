/* Интерфейс. Проверка идёт в браузере по правилам из rules.js и assignments.js; текст никуда не отправляется. */
(() => {
const { CATEGORIES, DISCLAIMER, REQ_STATUS_LABELS, STATUS_LABELS, countWords, scanPrivacy } = Rules;

const $ = (id) => document.getElementById(id);
const editor = $('editor');
const backdrop = $('backdrop');
const review = $('review');
const FIRST_PAGE = 10;
const emptyBlock = document.querySelector('#review .empty');
const DRAFT_KEY = 'hwc-draft';

const state = {
  profile: null, result: null, stale: false,
  hiddenCats: new Set(), hiddenIssues: new Set(), showAll: false, activeIssue: null,
};

// Безопасное построение DOM: текст пользователя никогда не идёт в innerHTML.
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(2)) if (c != null && c !== false) el.append(c);
  return el;
}

// replaceChildren без превращения массивов и null в текст.
const fill = (el, ...kids) => el.replaceChildren(...kids.flat(2).filter((c) => c != null && c !== false));

// ---------- задание ----------
function loadAssignments() {
  const sel = $('assignment');
  sel.replaceChildren(...ASSIGNMENTS.map((a) => h('option', { value: a.id }, a.title)));
  let draft = null;
  try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch { /* повреждённый черновик игнорируем */ }
  if (draft && ASSIGNMENTS.some((a) => a.id === draft.assignment)) sel.value = draft.assignment;
  if (draft?.text) editor.value = draft.text;
  selectAssignment(sel.value, true);
}

function selectAssignment(id, keepText) {
  state.profile = ASSIGNMENTS.find((a) => a.id === id);
  if (!keepText) resetResult();
  renderCard();
  $('card').open = !editor.value.trim();
  onTextChange(true);
}

function renderCard() {
  const p = state.profile;
  fill($('card'),
    h('summary', {}, `${p.title} · версия ${p.version}`),
    h('p', {}, p.purpose),
    h('h3', {}, 'Обязательные элементы'),
    h('ol', {}, p.required_elements.map((r) => h('li', {}, h('b', {}, r.title), r.description ? ` — ${r.description}` : ''))),
    h('p', {}, h('b', {}, 'Объём: '), `${p.word_limit.min}–${p.word_limit.max} слов.`, p.word_limit.note ? ` ${p.word_limit.note}` : ''),
    p.not_required.length ? [h('h3', {}, 'Не требуется'), h('ul', {}, p.not_required.map((t) => h('li', {}, t)))] : null,
    h('h3', {}, 'Как работает проверка'),
    h('p', {}, 'Проверка идёт по правилам прямо в браузере, без ИИ: текст никуда не отправляется. Правила ищут слова-признаки элементов и типичные проблемы, поэтому могут ошибаться. Если замечание не относится к вашей работе, отметьте это — так правила будут уточнены.'),
  );
}

// ---------- редактор ----------
let saveTimer;
function onTextChange(initial = false) {
  const text = editor.value;
  const words = countWords(text);
  const { min, max, warn_above } = state.profile?.word_limit || {};
  const out = min && (words < min || words > (warn_above || max));
  fill($('words'),
    h('span', { class: out ? 'words-bad' : 'words-ok' }, `${out ? '⚠ ' : '✓ '}${words} слов`),
    min ? h('span', { class: 'muted' }, ` из ${min}–${max}`) : '',
  );
  renderPrivacy(text);
  if (!initial) {
    if (state.result && !state.stale) {
      state.stale = true;
      $('stale').hidden = false;
    }
    $('saved').textContent = 'Сохраняется…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveDraft, 400);
  }
  renderHighlights();
}

function saveDraft() {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ assignment: $('assignment').value, text: editor.value }));
    $('saved').textContent = 'Черновик сохранён в браузере';
  } catch {
    $('saved').textContent = 'Черновик не сохранён';
  }
}

function renderPrivacy(text) {
  const found = scanPrivacy(text);
  const box = $('privacy');
  box.hidden = !found.length;
  if (!found.length) return;
  const secrets = found.some((f) => f.secret);
  box.className = secrets ? 'privacy privacy-block' : 'privacy';
  fill(box,
    h('p', {}, h('b', {}, '⚠ Безопасность. '), `Возможно, в тексте есть: ${[...new Set(found.map((f) => f.label))].join(', ')}.`),
    h('ul', {}, found.slice(0, 6).map((f) => h('li', {}, h('button', { type: 'button', class: 'link', onclick: () => selectRange(f.start, f.end) }, `«${text.slice(f.start, f.end)}»`)))),
    h('p', {}, secrets
      ? 'Пароли, токены и ссылки с доступом удалите до отправки работы преподавателю.'
      : 'Текст никуда не отправляется, но работу прочитает проверяющий. Замените имена ролями или условными обозначениями («преподаватель А», «студент Б»), контакты удалите.'),
  );
}

function visibleIssues() {
  return state.result ? state.result.issues.filter((i) => !state.hiddenIssues.has(i.key)) : [];
}

function renderHighlights() {
  const text = editor.value;
  const marks = state.stale ? [] : visibleIssues()
    .filter((i) => i.start != null && !state.hiddenCats.has(i.category))
    .sort((a, b) => a.start - b.start);
  const parts = [];
  let pos = 0;
  for (const i of marks) {
    if (i.start < pos) continue; // пересечения: остаётся первое
    parts.push(text.slice(pos, i.start));
    parts.push(h('mark', { class: `cat-${i.category}${i.key === state.activeIssue ? ' active' : ''}`, 'data-id': i.key }, text.slice(i.start, i.end)));
    pos = i.end;
  }
  parts.push(text.slice(pos) + '\n');
  backdrop.replaceChildren(...parts);
  backdrop.scrollTop = editor.scrollTop;
}

function selectRange(start, end) {
  showTab('text');
  editor.focus();
  editor.setSelectionRange(start, end);
  // Позицию строки берём из зеркального слоя: textarea сама не прокручивает к выделению надёжно.
  const marker = document.createElement('span');
  backdrop.replaceChildren(editor.value.slice(0, start), marker, editor.value.slice(start) + '\n');
  const top = marker.offsetTop;
  renderHighlights();
  editor.scrollTop = Math.max(0, top - 60);
  backdrop.scrollTop = editor.scrollTop;
}

function focusIssue(id, fromEditor) {
  state.activeIssue = id;
  renderHighlights();
  document.querySelectorAll('.issue.active').forEach((el) => el.classList.remove('active'));
  const card = document.querySelector(`.issue[data-id="${CSS.escape(id)}"]`);
  if (!card && fromEditor) { state.showAll = true; renderResult(); return focusIssue(id, true); }
  card?.classList.add('active');
  if (fromEditor) card?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// ---------- проверка ----------
function runCheck() {
  const text = editor.value;
  if (!text.trim()) return showError('Вставьте текст работы.');
  // Сравниваем с прошлой проверкой того же задания (ТЗ 10.6).
  state.result = Rules.check(state.profile, text, state.result, COMMON_RULES);
  Object.assign(state, { stale: false, showAll: false, activeIssue: null });
  state.hiddenIssues.clear();
  $('stale').hidden = true;
  $('check').textContent = 'Проверить снова';
  renderResult();
  renderHighlights();
  showTab('review');
  review.scrollTop = 0;
  $('pane-review').scrollTop = 0;
}

function showError(message) {
  const old = document.querySelector('.error');
  old?.remove();
  const el = h('div', { class: 'error', role: 'alert' }, message);
  (state.result ? review.prepend(el) : review.append(el));
  if (window.matchMedia('(max-width: 860px)').matches) showTab('review');
  else el.scrollIntoView({ block: 'nearest' });
}

const disclaimer = () => h('p', { class: 'disclaimer' }, DISCLAIMER);
const catTag = (c) => h('span', { class: `tag cat-${c}` }, h('span', { 'aria-hidden': 'true' }, CATEGORIES[c].icon), ' ', CATEGORIES[c].label);

function renderResult() {
  const r = state.result;
  if (!r) return;
  const reqs = r.requirements;
  const found = reqs.filter((q) => q.status === 'present').length;
  const issues = visibleIssues();
  const required = issues.filter((i) => i.severity === 'required');
  const optional = issues.filter((i) => i.severity === 'optional');
  const shown = state.showAll ? required : required.slice(0, FIRST_PAGE);
  const counts = Object.keys(CATEGORIES).map((c) => [c, issues.filter((i) => i.category === c).length]).filter(([, n]) => n);
  const cmp = r.comparison;

  fill(review,
    disclaimer(),
    h('section', { class: `summary status-${r.summary_status}` },
      h('h2', {}, STATUS_LABELS[r.summary_status]),
      h('dl', {},
        h('dt', {}, 'Объём'), h('dd', {}, `${r.word_count} слов (нужно ${state.profile.word_limit.min}–${state.profile.word_limit.max})`),
        h('dt', {}, 'Обязательные элементы'), h('dd', {}, `найдено ${found} из ${reqs.length}`),
        h('dt', {}, 'Замечания'), h('dd', {}, `${required.length} обязательных, ${optional.length} рекомендаций`),
      ),
      cmp ? h('p', { class: 'cmp' }, `По сравнению с прошлой проверкой: устранено ${cmp.resolved.length}, осталось ${cmp.remaining.length}, новых ${cmp.new.length}.`) : null,
      cmp?.requirements.length ? h('ul', { class: 'cmp-reqs' }, cmp.requirements.map((c) => h('li', {}, `${c.title}: ${REQ_STATUS_LABELS[c.from]} → ${REQ_STATUS_LABELS[c.to]}`))) : null,
    ),
    r.priorities.length ? h('section', { class: 'block' }, h('h2', {}, 'Сначала исправьте'), h('ol', { class: 'priorities' }, r.priorities.map((p) => h('li', {}, p)))) : null,
    h('section', { class: 'block' }, h('h2', {}, 'Проверка задания'),
      h('ul', { class: 'reqs' }, reqs.map((q) => h('li', { class: `req req-${q.status}` },
        h('span', { class: 'req-status' }, h('span', { 'aria-hidden': 'true' }, { present: '✓', partial: '◐', missing: '✗', uncertain: '?' }[q.status]), ' ', REQ_STATUS_LABELS[q.status]),
        h('b', {}, q.title),
        h('p', {}, q.reason),
        q.evidence.slice(0, 2).map((e) => h('button', { type: 'button', class: 'quote', onclick: () => { state.activeIssue = null; selectRange(e.start, e.end); } }, `«${e.quote}»`)),
      )))),
    h('section', { class: 'block' }, h('h2', {}, 'Замечания к тексту'),
      counts.length ? h('fieldset', { class: 'filters' }, h('legend', {}, 'Подсветка в тексте'),
        counts.map(([c, n]) => h('label', {}, h('input', { type: 'checkbox', checked: !state.hiddenCats.has(c), onchange: (e) => {
          e.target.checked ? state.hiddenCats.delete(c) : state.hiddenCats.add(c); renderHighlights();
        } }), ' ', catTag(c), ` ${n}`))) : null,
      required.length ? shown.map(issueCard) : h('p', { class: 'muted' }, 'Обязательных замечаний нет.'),
      required.length > shown.length ? h('button', { type: 'button', class: 'more', onclick: () => { state.showAll = true; renderResult(); } }, `Показать ещё ${required.length - shown.length}`) : null,
    ),
    optional.length ? h('section', { class: 'block optional-block' }, h('h2', {}, 'Необязательные улучшения'),
      h('p', { class: 'muted' }, 'Эти правки не влияют на полноту задания.'), optional.map(issueCard)) : null,
    cmp?.resolved.length ? h('section', { class: 'block' }, h('h2', {}, 'Устранено после прошлой проверки'),
      h('ul', { class: 'resolved' }, cmp.resolved.map((i) => h('li', {}, h('span', { 'aria-hidden': 'true' }, '✓ '), catTag(i.category), ' ', i.observation)))) : null,
    r.manual_checks.length ? h('section', { class: 'block' }, h('h2', {}, 'Не проверяется автоматически'),
      h('p', { class: 'muted' }, 'Это проверьте сами перед отправкой:'), h('ul', {}, r.manual_checks.map((t) => h('li', {}, t)))) : null,
  );
}

function issueCard(i) {
  const isNew = state.result.comparison?.new.includes(i.key);
  const isRemaining = state.result.comparison?.remaining.includes(i.key);
  return h('article', { class: `issue cat-${i.category}${i.key === state.activeIssue ? ' active' : ''}`, 'data-id': i.key },
    h('header', {}, catTag(i.category), i.severity === 'required' ? h('span', { class: 'badge' }, 'обязательно') : h('span', { class: 'badge soft' }, 'рекомендация'),
      isNew ? h('span', { class: 'badge soft' }, 'новое') : null, isRemaining ? h('span', { class: 'badge soft' }, 'осталось') : null),
    i.start != null
      ? h('button', { type: 'button', class: 'quote', onclick: () => { focusIssue(i.key); selectRange(i.start, i.end); } }, `«${i.quote}»`)
      : h('p', { class: 'place' }, i.place),
    h('p', {}, i.observation),
    h('p', { class: 'why' }, i.why_it_matters),
    h('p', { class: 'action' }, h('b', {}, 'Что сделать: '), i.action),
    h('footer', {},
      h('button', { type: 'button', onclick: (e) => feedback(i, 'useful', e.target) }, 'Полезно'),
      h('button', { type: 'button', onclick: (e) => feedback(i, 'irrelevant', e.target) }, 'Не относится к моей работе'),
      h('button', { type: 'button', onclick: () => { feedback(i, 'hidden'); state.hiddenIssues.add(i.key); renderResult(); renderHighlights(); } }, 'Скрыть'),
    ),
  );
}

// Отзыв уходит на сервер, только если страница открыта с server.py: номер правила и оценка, без текста.
const FEEDBACK_URL = document.querySelector('meta[name="hwc-feedback"]')?.content;
function feedback(issue, value, button) {
  if (FEEDBACK_URL && location.protocol.startsWith('http')) {
    fetch(FEEDBACK_URL, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ assignment: state.profile.id, version: state.profile.version, rule: issue.rule, value }),
    }).catch(() => {});
  }
  if (button) { button.textContent = 'Отмечено'; button.disabled = true; }
}

// ---------- экспорт ----------
function reportMarkdown() {
  const r = state.result;
  if (!r) return null;
  const lines = [`# Предварительная проверка: ${state.profile.title}`, '', `> ${DISCLAIMER}`, '',
    `Версия задания: ${r.assignment_version}. Статус: ${STATUS_LABELS[r.summary_status]}. Объём: ${r.word_count} слов.`, ''];
  if (r.priorities.length) lines.push('## Сначала исправьте', '', ...r.priorities.map((p, n) => `${n + 1}. ${p}`), '');
  lines.push('## Проверка задания', '', ...r.requirements.map((q) => `- **${q.title}** — ${REQ_STATUS_LABELS[q.status]}. ${q.reason}`), '');
  const section = (title, list) => list.length && lines.push(`## ${title}`, '', ...list.flatMap((i) => [
    `### ${CATEGORIES[i.category].label}`, '', i.quote ? `> ${i.quote}` : `Место: ${i.place}`, '', i.observation, '', `Почему важно: ${i.why_it_matters}`, '', `Что сделать: ${i.action}`, '']));
  section('Замечания', visibleIssues().filter((i) => i.severity === 'required'));
  section('Необязательные улучшения', visibleIssues().filter((i) => i.severity === 'optional'));
  return lines.join('\n');
}

async function copy(text, okMsg) {
  if (!text) return showError('Сначала выполните проверку.');
  try { await navigator.clipboard.writeText(text); $('saved').textContent = okMsg; } catch { showError('Браузер не разрешил доступ к буферу обмена.'); }
}

// ---------- прочее ----------
function resetResult() {
  Object.assign(state, { result: null, stale: false, activeIssue: null, showAll: false });
  state.hiddenIssues.clear();
  $('stale').hidden = true;
  $('check').textContent = 'Проверить';
  review.replaceChildren(disclaimer(), emptyBlock);
}

function showTab(name) {
  for (const t of ['text', 'review']) {
    $(`tab-${t}`).setAttribute('aria-selected', t === name);
    $(`pane-${t}`).classList.toggle('shown', t === name);
  }
}

$('disclaimer').textContent = DISCLAIMER;
editor.addEventListener('input', () => onTextChange());
editor.addEventListener('scroll', () => { backdrop.scrollTop = editor.scrollTop; });
editor.addEventListener('click', () => {
  if (state.stale || !state.result) return;
  const pos = editor.selectionStart;
  const hit = visibleIssues().find((i) => i.start != null && !state.hiddenCats.has(i.category) && pos >= i.start && pos <= i.end);
  if (hit) focusIssue(hit.key, true);
});
new ResizeObserver(() => renderHighlights()).observe(editor);
$('assignment').addEventListener('change', (e) => { saveDraft(); selectAssignment(e.target.value); });
$('check').addEventListener('click', runCheck);
editor.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') runCheck(); });
// Подтверждение вторым нажатием: системный confirm() блокируется во встроенных окнах.
let clearArmed;
$('clear').addEventListener('click', () => {
  const btn = $('clear');
  if (editor.value && !clearArmed) {
    btn.textContent = 'Точно очистить?';
    clearArmed = setTimeout(() => { clearArmed = null; btn.textContent = 'Очистить'; }, 3000);
    return;
  }
  clearTimeout(clearArmed);
  clearArmed = null;
  btn.textContent = 'Очистить';
  editor.value = '';
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* хранилище недоступно */ }
  resetResult();
  onTextChange(true);
  $('saved').textContent = '';
});
$('copy-report').addEventListener('click', () => copy(reportMarkdown(), 'Отчёт скопирован'));
$('copy-text').addEventListener('click', () => copy(editor.value, 'Текст скопирован'));
$('download-report').addEventListener('click', () => {
  const md = reportMarkdown();
  if (!md) return showError('Сначала выполните проверку.');
  const a = h('a', { href: URL.createObjectURL(new Blob([md], { type: 'text/markdown' })), download: `proverka-${state.profile.id}.md` });
  a.click();
  URL.revokeObjectURL(a.href);
});
$('tab-text').addEventListener('click', () => showTab('text'));
$('tab-review').addEventListener('click', () => showTab('review'));
// Во встроенном окне (claude.ai) скачивание файлов запрещено — оставляем только копирование.
if (window.top !== window) $('download-report').hidden = true;
showTab('text');
loadAssignments();
})();
