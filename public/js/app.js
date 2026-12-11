import { mountVisualizer } from './visualizers.js';
import { mountWhiteboard } from './whiteboard.js';
import { createExecutionSession, mountPythonRunner, mountSqlRunner } from './python-runner.js';

const $ = selector => document.querySelector(selector);
const main = $('#main');
const auth = $('#auth');
const authStatus = $('#auth-status');
const filters = new URLSearchParams(location.search);
const difficulty = filters.get('difficulty');
const curriculumSelect = $('#curriculum');
const requestedCurriculum = filters.get('curriculum');
const selectedCurriculum = [...curriculumSelect.options].find(option =>
  option.value === requestedCurriculum || option.text === requestedCurriculum);
curriculumSelect.value = selectedCurriculum?.value ?? '';
const curriculum = curriculumSelect.value;
let learningSlugs = new Set();
let archiveSize = 0;
const levels = { incepator: 'Începători', intermediar: 'Intermediar', avansat: 'Avansați' };
let user;
let detail;
let currentSlug;
let replyTo;
let register = false;
let stopVisualizer = () => {};
let stopWhiteboard = () => {};
let stopPythonRunner = () => {};
let syncCodePermission = () => {};
const unlockedKey = 'unlocked_code_slugs';
const unlocked = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(unlockedKey) ?? '[]');
  if (Array.isArray(saved)) for (const slug of saved) if (typeof slug === 'string') unlocked.add(slug);
} catch {}

async function api(url, method = 'GET', body) {
  const options = { method };
  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }
  const response = await fetch(url, options);
  const data = response.status === 204 ? {} : await response.json();
  if (!response.ok) throw Object.assign(new Error(data.message), { status: response.status });
  return data;
}

function el(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function link(label, href) {
  const node = el('a', label);
  node.href = href;
  return node;
}
function badge() { return el('span', '✓ Profesor Verificat', 'badge'); }
function problemURL(slug) { return '/problema/' + encodeURIComponent(slug); }

const clockFormatter = new Intl.DateTimeFormat('ro-RO', {
  timeZone: 'Europe/Bucharest', dateStyle: 'short', timeStyle: 'medium'
});
function tick() {
  const now = new Date();
  $('#clock').dateTime = now.toISOString();
  $('#clock').textContent = clockFormatter.format(now);
}
tick();
setInterval(tick, 1000);

function renderUser() {
  $('#admin-link').hidden = !(user?.role === 'admin' || user?.is_verified_teacher === true);
  $('#admin-link').href = user?.role === 'admin' ? '/admin' : '/editor';
  syncCodePermission();
  auth.hidden = Boolean(user);
  $('#signed-in')?.remove();
  if (user) {
    const signedIn = el('div');
    signedIn.id = 'signed-in';
    const name = el('p', user.username);
    if (user.is_verified_teacher) name.append(' ', badge());
    const logout = el('button', 'Deconectare');
    logout.onclick = async () => {
      try {
        await api('/api/auth/logout', 'POST');
        user = null;
        replyTo = null;
        renderUser();
        renderComments();
      } catch (issue) { authStatus.textContent = issue.message; }
    };
    signedIn.append(name, logout);
    $('#account').append(signedIn);
  }
}

$('#auth-toggle').onclick = () => {
  register = !register;
  $('#email-field').hidden = !register;
  auth.elements.email.disabled = !register;
  auth.elements.email.required = register;
  auth.elements.password.autocomplete = register ? 'new-password' : 'current-password';
  $('#auth-submit').textContent = register ? 'Înregistrare' : 'Autentificare';
  $('#auth-toggle').textContent = register ? 'Am deja un cont' : 'Creează un cont';
  authStatus.textContent = '';
};
auth.onsubmit = async event => {
  event.preventDefault();
  authStatus.textContent = '';
  $('#auth-submit').disabled = true;
  try {
    ({ user } = await api('/api/auth/' + (register ? 'register' : 'login'), 'POST',
      { ...Object.fromEntries(new FormData(auth)), remember: auth.elements.remember.checked }));
    auth.reset();
    if (register) $('#auth-toggle').click();
    renderUser();
    renderComments();
    await loadList();
  } catch (issue) {
    authStatus.textContent = issue.message;
  } finally {
    $('#auth-submit').disabled = false;
  }
};

$('#search').elements.q.value = filters.get('q') ?? '';
$('#search').onsubmit = event => {
  event.preventDefault();
  const next = new URLSearchParams();
  if (Object.hasOwn(levels, difficulty)) next.set('difficulty', difficulty);
  if (curriculum) next.set('curriculum', curriculum);
  const query = $('#search').elements.q.value.trim();
  if (query) next.set('q', query);
  location.href = next.size ? '/?' + next : '/';
};
curriculumSelect.onchange = () => {
  const next = new URLSearchParams(filters);
  if (curriculumSelect.value) next.set('curriculum', curriculumSelect.value);
  else next.delete('curriculum');
  location.href = next.size ? '/?' + next : '/';
};

function renderProgress() {
  const count = [...unlocked].filter(slug => learningSlugs.has(slug)).length;
  $('#learning-progress').textContent = 'Progresul tău: ' + count + ' / ' + archiveSize + ' probleme deblocate';
  for (const mark of document.querySelectorAll('[data-unlocked-slug]')) {
    mark.hidden = !learningSlugs.has(mark.dataset.unlockedSlug) || !unlocked.has(mark.dataset.unlockedSlug);
  }
}
addEventListener('storage', event => {
  if (event.key !== unlockedKey && event.key !== null) return;
  try {
    const saved = JSON.parse(event.newValue ?? '[]');
    if (!Array.isArray(saved)) return;
    unlocked.clear();
    for (const slug of saved) if (typeof slug === 'string') unlocked.add(slug);
    renderProgress();
    syncCodePermission();
  } catch {}
});

function setActive() {
  const section = /^\/lecti[ei](?:\/|$)/.test(location.pathname) ? 'lessons'
    : location.hash === '#discutii' ? 'discussions' : Object.hasOwn(levels, difficulty) ? difficulty : 'all';
  for (const item of document.querySelectorAll('nav a')) {
    if (item.dataset.section === section) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
}
setActive();
addEventListener('hashchange', setActive);

async function loadList() {
  const query = new URLSearchParams();
  if (Object.hasOwn(levels, difficulty)) query.set('difficulty', difficulty);
  if (filters.has('q')) query.set('q', filters.get('q'));
  if (curriculum) query.set('curriculum', curriculum);
  const { problems, stats, learning_slugs } = await api('/api/problems?' + query);
  learningSlugs = new Set(learning_slugs);
  archiveSize = stats.solutions;
  $('#problem-links').replaceChildren(...problems.map(problem => {
    const row = el('li');
    const item = link(problem.title, problemURL(problem.slug));
    if (problem.slug === currentSlug) item.setAttribute('aria-current', 'page');
    const mark = el('span', ' ✓', 'unlocked-mark');
    mark.dataset.unlockedSlug = problem.slug;
    mark.setAttribute('aria-label', 'Deblocată');
    row.append(item, mark);
    return row;
  }));
  if (!problems.length) $('#problem-links').append(el('li', 'Nicio problemă găsită.'));
  for (const [key, count] of Object.entries(stats)) $('#' + key).textContent = count;
  renderProgress();
  return problems;
}

function renderArchive(problems) {
  const list = el('ul', undefined, 'archive');
  for (const problem of problems) {
    const row = el('li');
    row.append(link(problem.title, problemURL(problem.slug)), el('p', problem.summary));
    list.append(row);
  }
  if (!problems.length) list.append(el('li', 'Nu există rezolvări pentru selecția curentă.'));
  main.replaceChildren(el('h1', levels[difficulty] ?? 'Arhiva de rezolvări'), list);
}

function section(title, id) {
  const node = el('section');
  if (id) node.id = id;
  node.append(el('h2', title));
  return node;
}

const languages = { cpp_school_code: 'C++ (Școală / Bac)', cpp_code: 'C++ (STL / Olimpiadă)',
  python_code: 'Python 3 (Programă)', sql_code: 'SQL (Baze de date)' };

function bindCodeGate(source, problem, hasSimulator, lesson) {
  const copy = source.querySelector('.copy-code');
  const pre = source.querySelector('pre');
  const status = source.querySelector('.code-status');
  const gate = source.querySelector('.code-gate');
  const progress = source.querySelector('.gate-progress');
  const bypass = source.querySelector('.gate-bypass');
  const retry = source.querySelector('.gate-retry');
  const tabs = [...source.querySelectorAll('[data-language]')];
  const printLanguage = source.querySelector('.print-language');
  const labButton = source.querySelector('.open-python');
  const lab = source.querySelector('.python-lab');
  const session = createExecutionSession();
  const runners = new Map();
  const opened = new Set();
  let teacherBypass = false;
  let codes = lesson ? { ...lesson, cpp_code: lesson.cpp_stl_code } : undefined;
  let language = tabs[0]?.dataset.language ?? 'cpp_school_code';
  let pending = false;

  function canBypass() {
    return user?.role === 'admin' || user?.is_verified_teacher === true;
  }
  function canRead() {
    return !hasSimulator || unlocked.has(problem.slug) || (teacherBypass && canBypass());
  }
  function showLab() {
    const available = canRead() && (language === 'python_code' || language === 'sql_code') && Boolean(codes?.[language]);
    labButton.hidden = !available;
    labButton.textContent = language === 'sql_code' ? '▶ Rulează SQL în browser'
      : lesson ? '▶ Testează în browser' : '▶ Testează / Editează în browser';
    lab.hidden = !available || !opened.has(language);
    for (const [key, pane] of runners) pane.hidden = key !== language;
    labButton.setAttribute('aria-expanded', String(!lab.hidden));
  }
  function disposeLab() {
    session.dispose();
    runners.clear();
    opened.clear();
    lab.replaceChildren();
    showLab();
  }
  stopPythonRunner = disposeLab;
  labButton.onclick = () => {
    if (labButton.hidden) return;
    if (!runners.has(language)) {
      const pane = el('div');
      lab.append(pane);
      if (language === 'sql_code') mountSqlRunner(pane, { sqlSchema: codes.sql_schema ?? '', sqlCode: codes.sql_code, session });
      else mountPythonRunner(pane, { slug: problem.slug, pythonCode: codes.python_code,
        sampleInput: lesson ? lesson.sample_input ?? '' : undefined, session });
      runners.set(language, pane);
    }
    if (opened.has(language)) opened.delete(language);
    else opened.add(language);
    showLab();
    if (opened.has(language)) runners.get(language).querySelector('label textarea').focus();
  };
  function renderLanguage() {
    const code = codes?.[language];
    for (const tab of tabs) {
      tab.disabled = !canRead() || !codes;
      tab.setAttribute('aria-pressed', String(tab.dataset.language === language));
    }
    pre.querySelector('code').textContent = code || 'Soluția în acest limbaj nu este disponibilă.';
    pre.hidden = false;
    printLanguage.textContent = ' · ' + languages[language];
    printLanguage.hidden = !code;
    source.classList.toggle('printable-code', Boolean(code));
    copy.hidden = !code;
    showLab();
  }
  async function showCode(notice = '') {
    if (!canRead() || pending) return;
    gate.hidden = true;
    retry.hidden = true;
    status.textContent = notice || 'Se încarcă sursa…';
    pending = true;
    try {
      if (!codes) {
        codes = await api('/api/problems/' + encodeURIComponent(problem.slug) + '/code');
        if (!codes.cpp_school_code) language = 'cpp_code';
      }
      if (!canRead()) return;
      renderLanguage();
      status.textContent = notice;
    } catch (issue) {
      if (canRead()) {
        status.textContent = issue.message;
        retry.hidden = false;
      }
    } finally { pending = false; }
  }
  function sync() {
    bypass.hidden = !canBypass();
    if (canRead()) {
      if (pre.hidden && retry.hidden) void showCode();
      return;
    }
    teacherBypass = false;
    pre.hidden = true;
    printLanguage.hidden = true;
    source.classList.remove('printable-code');
    disposeLab();
    pre.querySelector('code').textContent = '';
    copy.hidden = true;
    for (const tab of tabs) tab.disabled = true;
    retry.hidden = true;
    status.textContent = '';
    gate.hidden = false;
  }
  syncCodePermission = sync;
  retry.onclick = () => showCode();
  bypass.onclick = () => {
    if (!canBypass()) return;
    teacherBypass = true;
    void showCode();
  };
  for (const tab of tabs) {
    tab.onclick = () => {
      if (!canRead() || !codes) return;
      language = tab.dataset.language;
      renderLanguage();
      status.textContent = '';
    };
  }
  copy.onclick = async () => {
    const code = codes?.[language];
    if (!canRead() || !code) return;
    try {
      await navigator.clipboard.writeText(code);
      status.textContent = 'Cod copiat.';
    } catch { status.textContent = 'Selectează codul și copiază-l manual.'; }
  };
  sync();
  return ({ current, total, completed }) => {
    progress.textContent = 'Pasul ' + current + ' / ' + total + ' parcurs';
    if (!completed || unlocked.has(problem.slug)) return;
    unlocked.add(problem.slug);
    try { localStorage.setItem(unlockedKey, JSON.stringify([...unlocked])); } catch {}
    renderProgress();
    void showCode('✓ Animație finalizată! Cele trei variante de cod au fost deblocate.');
  };
}

function contentHeading(title) {
  const heading = el('div', undefined, 'problem-heading');
  const actions = el('div', undefined, 'problem-actions');
  const teaching = el('button', '📺 Mod Predare (Whiteboard)');
  teaching.setAttribute('aria-pressed', 'false');
  const print = el('button', '🖨️ Fișă de lucru (Print)');
  print.onclick = () => window.print();
  actions.append(teaching, print);
  heading.append(el('h1', title), actions);
  return { heading, teaching };
}

function createCodePanel({ lesson } = {}) {
  const source = el('section', undefined, 'panel code-panel');
  const entries = Object.entries(languages).filter(([key]) => {
    if (key === 'sql_code') return Boolean(lesson?.sql_code?.trim());
    if (lesson?.grade !== 'XII') return true;
    return Boolean(lesson[key === 'cpp_code' ? 'cpp_stl_code' : key]?.trim());
  });
  source.innerHTML = `<div class="section-head"><h2>Cod sursă<span class="print-language" hidden></span></h2>
    <div class="code-actions"><button class="copy-code" hidden>Copiază codul</button>
    <button class="open-python" type="button" aria-controls="python-lab" aria-expanded="false" hidden>▶ ${lesson ? 'Testează în browser' : 'Testează / Editează în browser'}</button></div></div>
    <div class="language-tabs" role="group" aria-label="Limbajul soluției">
      ${entries.map(([key, label], index) =>
        `<button type="button" data-language="${key}" aria-pressed="${index === 0}" disabled>${label}</button>`).join('')}
    </div>
    <div class="code-gate" hidden>
      <p>🔒 Codul sursă este blocat. Parcurge simulatorul până la ultimul pas pentru a debloca soluțiile.</p>
      <strong class="gate-progress"></strong>
      <button class="link-button gate-bypass" hidden>(Sari peste animație — Mod Profesor)</button>
    </div>
    <pre hidden><code></code></pre><p class="code-status" role="status"></p>
    <button class="gate-retry" hidden>Reîncearcă încărcarea</button>
    <section class="python-lab" id="python-lab" hidden></section>`;
  return source;
}

function renderProblem() {
  stopPythonRunner();
  stopWhiteboard();
  stopVisualizer();
  const { problem } = detail;
  const { article, author } = problem;
  for (const item of document.querySelectorAll('#problem-links a')) {
    if (item.pathname === problemURL(problem.slug)) item.setAttribute('aria-current', 'page');
  }
  const crumb = el('p', undefined, 'crumb');
  crumb.append(link('Rezolvări', '/'), ' / ', link(levels[problem.difficulty_level],
    '/?difficulty=' + problem.difficulty_level), ' / ', problem.category);
  const stars = el('span', '★'.repeat(problem.difficulty_stars) + '☆'.repeat(5 - problem.difficulty_stars), 'stars');
  stars.setAttribute('aria-label', problem.difficulty_stars + ' din 5 stele');
  const authorName = el('span', author.username);
  if (author.is_verified_teacher) authorName.append(' ', badge());

  const table = el('table', undefined, 'metadata');
  const metadata = [
    ['Fișiere I/O', el('code', problem.io_files)],
    ['Enunț oficial', link('infoarena.ro / ' + problem.slug, problem.infoarena_url)],
    ['Complexitate timp / memorie', problem.time_complexity + ' / ' + problem.memory_complexity],
    ['Limite timp / memorie', problem.time_limit + ' / ' + problem.memory_limit],
    ['Autorul rezolvării', authorName],
    ['Dificultate', stars]
  ];
  for (let index = 0; index < metadata.length; index += 2) {
    const row = table.insertRow();
    for (const [label, value] of metadata.slice(index, index + 2)) {
      const title = el('th', label);
      title.scope = 'row';
      row.append(title);
      row.insertCell().append(value);
    }
  }
  if (problem.curriculum_tag) {
    const row = table.insertRow();
    const label = el('th', 'Programă');
    label.scope = 'row';
    row.append(label);
    const value = row.insertCell();
    value.colSpan = 3;
    value.textContent = problem.curriculum_tag;
  }

  const explanation = section('Explicație pas cu pas');
  const prose = el('div', undefined, 'article');
  // Articolele sunt filtrate la salvare prin editor.
  prose.innerHTML = article.content_html;
  explanation.append(prose);
  const simulator = section('Simulator interactiv');
  simulator.className = 'panel simulator-panel';
  const frame = el('div', undefined, 'simulator');
  simulator.append(frame);

  const source = createCodePanel();
  const discussion = section('Comentarii', 'discutii');
  const content = el('div');
  content.id = 'comment-content';
  discussion.append(content);
  const hasSimulator = article.visualizer_type !== 'none';
  const { heading, teaching } = contentHeading(problem.title);
  const workbench = el('div', undefined, 'problem-workbench');
  workbench.classList.toggle('has-simulator', hasSimulator);
  workbench.append(...(hasSimulator ? [simulator] : []), source);
  main.replaceChildren(crumb, heading, el('p', article.summary, 'lead'), table, explanation, workbench, discussion);
  $('nav [data-section=discussions]').href = problemURL(problem.slug) + '#discutii';
  const onProgress = bindCodeGate(source, problem, hasSimulator);
  if (hasSimulator) stopVisualizer = mountVisualizer(frame, article.visualizer_type, article.visualizer_config, onProgress);
  stopWhiteboard = mountWhiteboard({ toggle: teaching, simulator: hasSimulator ? frame : null, workbench });
  renderComments();
  if (location.hash === '#discutii') discussion.scrollIntoView();
}

async function refreshComments() {
  detail = await api('/api/problems/' + encodeURIComponent(currentSlug));
  renderComments();
}

function renderComments() {
  const root = $('#comment-content');
  if (!root || !detail) return;
  const draft = $('#comment-text')?.value ?? '';
  const list = el('ol', undefined, 'comments');
  const status = el('p', '', 'error');
  status.setAttribute('role', 'status');
  const byId = new Map(detail.comments.map(comment => [comment.id, comment]));
  async function mutate(url, method, button, body) {
    button.disabled = true;
    try {
      const result = await api(url, method, body);
      await refreshComments();
      if (result.added === false) $('#comment-status').textContent = 'Ai votat deja acest comentariu.';
    } catch (issue) {
      status.textContent = issue.message;
      button.disabled = false;
    }
  }
  status.id = 'comment-status';
  for (const comment of detail.comments) {
    const item = el('li', undefined, 'comment');
    item.id = 'comentariu-' + comment.id;
    if (comment.is_pinned_by_teacher) item.classList.add('pinned');
    if (comment.parent_id) item.classList.add('reply');
    const meta = el('div', undefined, 'comment-meta');
    const date = el('time', clockFormatter.format(new Date(comment.created_at)));
    date.dateTime = comment.created_at;
    meta.append(el('strong', comment.username), date);
    if (comment.is_verified_teacher) meta.append(badge());
    if (comment.is_pinned_by_teacher) meta.append(el('span', 'Fixat', 'pin-label'));
    if (comment.parent_id) meta.append(link('↳ ' + byId.get(comment.parent_id)?.username,
      '#comentariu-' + comment.parent_id));
    const actions = el('div', undefined, 'comment-actions');
    const vote = el('button', '↑ ' + comment.upvotes);
    vote.setAttribute('aria-label', 'Votează comentariul. Voturi: ' + comment.upvotes);
    vote.disabled = !user;
    vote.onclick = () => mutate('/api/comments/' + comment.id + '/upvote', 'POST', vote);
    actions.append(vote);
    if (user) {
      const respond = el('button', 'Răspunde');
      respond.onclick = () => { replyTo = comment.id; renderComments(); $('#comment-text').focus(); };
      actions.append(respond);
      if (user.is_verified_teacher || user.role === 'admin') {
        const pin = el('button', comment.is_pinned_by_teacher ? 'Anulează fixarea' : 'Fixează');
        pin.onclick = () => mutate('/api/comments/' + comment.id + '/pin', 'PATCH', pin,
          { pinned: !comment.is_pinned_by_teacher });
        actions.append(pin);
      }
      if (user.role === 'admin') {
        const remove = el('button', 'Șterge', 'link-button');
        remove.onclick = () => {
          if (confirm('Ștergi comentariul și răspunsurile sale?')) {
            if (replyTo === comment.id) replyTo = null;
            void mutate('/api/admin/comments/' + comment.id, 'DELETE', remove);
          }
        };
        actions.append(remove);
      }
    }
    item.append(meta, el('p', comment.content), actions);
    list.append(item);
  }
  root.replaceChildren(list, status);
  if (!detail.comments.length) list.append(el('li', 'Nu există comentarii încă.'));
  if (!user) {
    root.append(el('p', 'Autentifică-te pentru a comenta sau vota.'));
    return;
  }
  const form = el('form');
  const label = el('label', replyTo ? 'Răspuns pentru ' + byId.get(replyTo)?.username : 'Adaugă un comentariu');
  label.htmlFor = 'comment-text';
  const text = el('textarea');
  text.id = 'comment-text';
  text.rows = 3;
  text.maxLength = 2000;
  text.required = true;
  text.value = draft;
  const send = el('button', 'Publică');
  form.append(label, text, send);
  if (replyTo) {
    const cancel = el('button', 'Anulează răspunsul');
    cancel.type = 'button';
    cancel.onclick = () => { replyTo = null; renderComments(); };
    form.append(' ', cancel);
  }
  form.onsubmit = async event => {
    event.preventDefault();
    send.disabled = true;
    status.textContent = '';
    try {
      await api('/api/problems/' + encodeURIComponent(currentSlug) + '/comments', 'POST',
        { content: text.value, parent_id: replyTo ?? undefined });
      text.value = '';
      replyTo = null;
      await refreshComments();
    } catch (issue) {
      send.disabled = false;
      status.textContent = issue.message;
    }
  };
  root.append(form);
}

const gradeNames = { IX: 'Clasa a IX-a', X: 'Clasa a X-a', XI: 'Clasa a XI-a', XII: 'Clasa a XII-a' };

async function renderLessons() {
  const grade = filters.get('grade');
  const query = new URLSearchParams();
  if (Object.hasOwn(gradeNames, grade)) query.set('grade', grade);
  const search = filters.get('q')?.trim() ?? '';
  if (search) query.set('q', search.slice(0, 100));
  const { grades } = await api('/api/lessons?' + query);
  const filtersNav = el('nav', undefined, 'lesson-filters');
  filtersNav.setAttribute('aria-label', 'Filtru după clasă');
  for (const [value, name] of [['', 'Toate'], ...Object.entries(gradeNames)]) {
    const target = new URLSearchParams(query);
    if (value) target.set('grade', value);
    else target.delete('grade');
    const item = link(name, '/lectii' + (target.size ? '?' + target : ''));
    if (value === (query.get('grade') ?? '')) item.setAttribute('aria-current', 'page');
    filtersNav.append(item);
  }
  const form = el('form', undefined, 'lesson-search');
  form.action = '/lectii';
  form.innerHTML = '<label>Caută lecții <input type="search" name="q" maxlength="100"></label><button>Caută</button>';
  form.elements.q.value = search;
  if (query.has('grade')) {
    const hidden = el('input');
    hidden.type = 'hidden';
    hidden.name = 'grade';
    hidden.value = query.get('grade');
    form.append(hidden);
  }
  main.replaceChildren(el('h1', 'Lecții de la clasă (IX–XII)'), filtersNav, form);
  for (const { grade: key, units } of grades) {
    const group = section(gradeNames[key]);
    for (const unit of units) {
      const list = el('ul', undefined, 'archive lesson-list');
      for (const lesson of unit.lessons) {
        const row = el('li');
        row.append(link(lesson.title, '/lectie/' + encodeURIComponent(lesson.slug)));
        if (lesson.summary) row.append(el('p', lesson.summary));
        list.append(row);
      }
      group.append(el('h3', unit.unit_title), list);
    }
    main.append(group);
  }
  if (!grades.length) main.append(el('p', 'Nu există lecții pentru selecția curentă.'));
}

async function renderLesson(slug) {
  const { lesson, problems } = await api('/api/lessons/' + encodeURIComponent(slug));
  const crumb = el('p', undefined, 'crumb');
  crumb.append(link('Lecții', '/lectii'), ' / ', link(gradeNames[lesson.grade], '/lectii?grade=' + lesson.grade), ' / ', lesson.unit_title);
  const { heading, teaching } = contentHeading(lesson.title);
  const prose = el('div', undefined, 'article');
  prose.innerHTML = lesson.content_html;
  const source = createCodePanel({ lesson });
  const workbench = el('div', undefined, 'problem-workbench');
  workbench.append(source);
  main.replaceChildren(crumb, heading, el('p', lesson.summary, 'lead'), prose, workbench);
  if (problems.length) {
    const practice = section('Exersează pe probleme');
    const list = el('ul');
    for (const problem of problems) {
      const row = el('li');
      row.append(link(problem.title, problemURL(problem.slug)), ' · ', link('Enunț Infoarena', problem.infoarena_url));
      list.append(row);
    }
    practice.append(list);
    main.append(practice);
  }
  bindCodeGate(source, lesson, false, lesson);
  stopWhiteboard = mountWhiteboard({ toggle: teaching, simulator: null, workbench });
}

try {
  const [problems, session] = await Promise.all([
    loadList(),
    api('/api/auth/me').catch(issue => {
      if (issue.status !== 401) throw issue;
      return {};
    })
  ]);
  user = session.user;
  renderUser();
  const lesson = location.pathname.match(/^\/lectie\/([^/]+)\/?$/);
  const match = location.pathname.match(/^\/problema\/([^/]+)\/?$/);
  currentSlug = match ? decodeURIComponent(match[1]) : null;
  if (lesson) await renderLesson(decodeURIComponent(lesson[1]));
  else if (/^\/lectii\/?$/.test(location.pathname)) await renderLessons();
  else {
    if (!currentSlug && !filters.has('q') && !difficulty && !curriculum) currentSlug = problems[0]?.slug;
    if (currentSlug) {
      detail = await api('/api/problems/' + encodeURIComponent(currentSlug));
      renderProblem();
    } else renderArchive(problems);
  }
  setInterval(() => loadList().catch(() => {}), 30000);
} catch (issue) {
  main.replaceChildren(el('h1', 'Pagina nu a putut fi încărcată'), el('p', issue.message), link('Înapoi la rezolvări', '/'));
}
