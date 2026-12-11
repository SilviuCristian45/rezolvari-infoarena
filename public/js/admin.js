const $ = selector => document.querySelector(selector);
const form = $('#article-editor');
const status = $('#admin-status');
let editingSlug;
let isAdmin = false;
let currentUser;

function tell(message, error = false) {
  status.textContent = message;
  status.classList.toggle('error', error);
}

async function api(url, method = 'GET', body) {
  const options = { method };
  if (body instanceof FormData) options.body = body;
  else if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }
  const response = await fetch(url, options);
  const data = response.status === 204 ? {} : await response.json();
  if (!response.ok) throw new Error(data.message);
  return data;
}

function el(tag, value) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
}

function link(label, url) {
  const node = el('a', label);
  node.href = url;
  return node;
}

function action(label, callback) {
  const button = el('button', label);
  button.type = 'button';
  button.onclick = async () => {
    button.disabled = true;
    tell('');
    try { await callback(); } catch (issue) { tell(issue.message, true); }
    finally { button.disabled = false; }
  };
  return button;
}

const adminProblemURL = slug => '/api/admin/problems/' + encodeURIComponent(slug);
const publicProblemURL = slug => '/problema/' + encodeURIComponent(slug);

function resetEditor() {
  editingSlug = undefined;
  form.reset();
  $('#editor-title').textContent = 'Adaugă problemă';
  $('#article-preview').hidden = true;
}
$('#new-article').onclick = resetEditor;

async function editProblem(slug) {
  const problem = await api(adminProblemURL(slug));
  for (const field of form.querySelectorAll('[name]')) {
    field.value = field.name === 'visualizer_config'
      ? JSON.stringify(problem[field.name], null, 2) : (problem[field.name] ?? '');
  }
  editingSlug = slug;
  $('#article-preview').hidden = true;
  $('#editor-title').textContent = 'Editează · ' + problem.title;
  form.elements.slug.focus();
}

async function loadProblems() {
  const { problems } = await api('/api/problems');
  const list = $('#admin-problems');
  list.replaceChildren();
  for (const problem of problems) {
    const row = el('li');
    row.append(link(problem.title, publicProblemURL(problem.slug)), ' ',
      action('Editează', () => editProblem(problem.slug)));
    if (isAdmin) row.append(' ', action('Șterge', async () => {
      if (!confirm('Ștergi problema, articolul și toate comentariile asociate?')) return;
      await api(adminProblemURL(problem.slug), 'DELETE');
      if (editingSlug === problem.slug) resetEditor();
      await loadProblems();
      tell('Problema a fost ștearsă.');
    }));
    list.append(row);
  }
  if (!problems.length) list.append(el('li', 'Arhiva este goală.'));
}

form.onsubmit = async event => {
  event.preventDefault();
  const button = $('#save-article');
  button.disabled = true;
  tell('');
  try {
    const data = Object.fromEntries(new FormData(form));
    try { data.visualizer_config = JSON.parse(data.visualizer_config); }
    catch { throw new Error('Configurația simulatorului trebuie să fie JSON valid.'); }
    data.difficulty_stars = Number(data.difficulty_stars);
    const result = await api(editingSlug ? adminProblemURL(editingSlug) : '/api/admin/problems',
      editingSlug ? 'PUT' : 'POST', data);
    await loadProblems();
    await editProblem(result.slug);
    tell('Articolul a fost salvat.');
  } catch (issue) { tell(issue.message, true); }
  finally { button.disabled = false; }
};

async function previewArticle(editor, preview) {
  try {
    const { html } = await api('/api/admin/preview', 'POST', { content_html: editor.elements.content_html.value });
    preview.innerHTML = html;
    preview.hidden = false;
    tell('');
  } catch (issue) { tell(issue.message, true); }
}
$('#preview-article').onclick = () => previewArticle(form, $('#article-preview'));

function bindUpload(editorForm, fileInput, uploadButton) {
  uploadButton.onclick = () => fileInput.click();
  fileInput.onchange = async () => {
    const file = fileInput.files[0];
    if (!file) return;
    uploadButton.disabled = true;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('Imaginea poate avea cel mult 2 MB.');
      const data = new FormData();
      data.append('file', file);
      const slug = editorForm.elements.slug.value || 'diagrama';
      const { url } = await api('/api/admin/upload?slug=' + encodeURIComponent(slug), 'POST', data);
      const editor = editorForm.elements.content_html;
      editor.setRangeText('<img src="' + url + '" alt="diagramă" />', editor.selectionStart, editor.selectionEnd, 'end');
      editor.focus();
      tell('Imaginea a fost încărcată și inserată.');
    } catch (issue) { tell(issue.message, true); }
    finally { uploadButton.disabled = false; fileInput.value = ''; }
  };
}
bindUpload(form, $('#diagram-file'), $('#upload-diagram'));

const lessonForm = $('#article-lesson-editor');
const lessonPreview = $('#lesson-preview');
let editingLesson;
bindUpload(lessonForm, $('#lesson-diagram'), $('#lesson-upload'));
$('#lesson-preview-button').onclick = () => previewArticle(lessonForm, lessonPreview);
function resetLesson() {
  editingLesson = undefined;
  lessonForm.reset();
  lessonPreview.hidden = true;
  $('#lesson-editor-title').textContent = 'Adaugă lecție';
}
$('#new-lesson').onclick = resetLesson;

async function editLesson(slug) {
  const { lesson } = await api('/api/lessons/' + encodeURIComponent(slug));
  for (const field of lessonForm.querySelectorAll('[name]')) field.value = lesson[field.name] ?? '';
  editingLesson = slug;
  lessonPreview.hidden = true;
  $('#lesson-editor-title').textContent = 'Editează · ' + lesson.title;
  lessonForm.elements.slug.focus();
}

async function loadLessons() {
  const { grades, total } = await api('/api/lessons');
  const list = $('#admin-lessons');
  list.replaceChildren();
  for (const grade of grades) for (const unit of grade.units) for (const lesson of unit.lessons) {
    const row = el('li');
    row.append(link(grade.grade + ' · ' + lesson.title, '/lectie/' + encodeURIComponent(lesson.slug)), ' ',
      action('Editează', () => editLesson(lesson.slug)), ' ', action('Șterge', async () => {
        if (!confirm('Ștergi această lecție?')) return;
        await api('/api/admin/lessons/' + encodeURIComponent(lesson.slug), 'DELETE');
        if (editingLesson === lesson.slug) resetLesson();
        await loadLessons();
        tell('Lecția a fost ștearsă.');
      }));
    list.append(row);
  }
  if (!total) list.append(el('li', 'Nu există lecții.'));
}

lessonForm.onsubmit = async event => {
  event.preventDefault();
  const submit = $('#save-lesson');
  submit.disabled = true;
  try {
    const data = Object.fromEntries(new FormData(lessonForm));
    data.unit_order = Number(data.unit_order);
    const { slug } = await api('/api/admin/lessons' + (editingLesson ? '/' + encodeURIComponent(editingLesson) : ''),
      editingLesson ? 'PUT' : 'POST', data);
    await loadLessons();
    await editLesson(slug);
    tell('Lecția a fost salvată.');
  } catch (issue) { tell(issue.message, true); }
  finally { submit.disabled = false; }
};

async function loadTeachers() {
  const filter = $('#pending-only').checked ? 'pending' : 'teachers';
  const { users } = await api('/api/admin/users?filter=' + filter);
  const tbody = $('#teacher-rows');
  tbody.replaceChildren();
  for (const teacher of users) {
    const row = tbody.insertRow();
    row.insertCell().textContent = teacher.username;
    row.insertCell().textContent = teacher.is_verified_teacher ? 'Verificat' : 'În așteptare';
    row.insertCell().append(action(teacher.is_verified_teacher ? 'Revocă' : 'Aprobă', async () => {
      await api('/api/admin/users/' + teacher.id + '/verify-teacher', 'PATCH', { verified: !teacher.is_verified_teacher });
      await loadTeachers();
      tell('Starea profesorului a fost actualizată.');
    }));
  }
  if (!users.length) {
    const cell = tbody.insertRow().insertCell();
    cell.colSpan = 3;
    cell.textContent = 'Nu există profesori pentru filtrul selectat.';
  }
}

async function loadComments() {
  const { comments } = await api('/api/admin/comments');
  const list = $('#admin-comments');
  list.replaceChildren();
  for (const comment of comments) {
    const row = el('li');
    row.className = 'comment';
    row.append(el('strong', comment.username), ' · ', link(comment.title, publicProblemURL(comment.slug) + '#comentariu-' + comment.id),
      el('p', comment.content), action('Șterge', async () => {
        if (!confirm('Ștergi comentariul și răspunsurile sale?')) return;
        await api('/api/admin/comments/' + comment.id, 'DELETE');
        await loadComments();
        tell('Comentariul a fost șters.');
      }));
    list.append(row);
  }
  if (!comments.length) list.append(el('li', 'Nu există comentarii.'));
}

const usersForm = $('#new-user');
const userFilter = $('#user-filter');
const settings = $('#session-settings');
const passwordDialog = $('#password-dialog');
const passwordField = $('#generated-password');
const roleLabels = { student: 'Elev', teacher: 'Profesor', admin: 'Administrator' };

function showPassword(password) {
  passwordField.value = password;
  $('#copy-password-status').textContent = '';
  passwordDialog.showModal();
  passwordField.select();
}
passwordDialog.onclose = () => { passwordField.value = ''; };
$('#close-password').onclick = () => passwordDialog.close();
$('#copy-password').onclick = async () => {
  try {
    await navigator.clipboard.writeText(passwordField.value);
    $('#copy-password-status').textContent = 'Parola a fost copiată.';
  } catch {
    passwordField.select();
    $('#copy-password-status').textContent = 'Copiază parola selectată.';
  }
};
$('#generate-user-password').onclick = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const password = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  usersForm.elements.password.value = password;
  showPassword(password);
};

async function loadUsers() {
  const filter = new URLSearchParams(new FormData(userFilter));
  if (!filter.get('role')) filter.delete('role');
  const { users } = await api('/api/admin/users?' + filter);
  const rows = $('#user-rows');
  rows.replaceChildren();
  for (const user of users) {
    const url = '/api/admin/users/' + user.id;
    const ownAccount = user.id === currentUser.id;
    const row = rows.insertRow();
    row.insertCell().append(el('strong', user.username), el('br'), user.email);
    const roleCell = row.insertCell();
    const select = el('select');
    select.setAttribute('aria-label', 'Rol pentru ' + user.username);
    for (const [value, label] of Object.entries(roleLabels)) select.add(new Option(label, value));
    select.value = user.role;
    const verified = el('div', user.is_verified_teacher ? 'Profesor verificat' : 'Fără verificare');
    roleCell.append(select, ' ', action('Salvează rolul', async () => {
      await api(url, 'PATCH', { role: select.value });
      if (ownAccount && select.value !== 'admin') { location.href = '/'; return; }
      await loadUsers();
      tell('Rolul a fost actualizat.');
    }), verified, action(user.is_verified_teacher ? 'Revocă verificarea' : 'Aprobă verificarea', async () => {
      await api(url, 'PATCH', { is_verified_teacher: !user.is_verified_teacher });
      await loadUsers();
      tell('Verificarea a fost actualizată.');
    }));
    row.insertCell().textContent = user.is_active ? 'Activ' : 'Blocat';
    row.insertCell().textContent = user.last_login_at ? new Date(user.last_login_at).toLocaleString('ro-RO') : '—';
    const actions = el('div');
    actions.className = 'editor-actions';
    actions.append(action('Resetează parolă', async () => {
      const password = prompt('Introdu parola nouă sau lasă câmpul gol pentru generare automată.');
      if (password === null) return;
      if (password && (password.length < 8 || password.length > 128)) {
        throw new Error('Parola trebuie să aibă între 8 și 128 de caractere.');
      }
      const response = await api(url + '/reset-password', 'POST', password ? { password } : {});
      if (response.password) showPassword(response.password);
      tell('Parola a fost resetată și sesiunile au fost revocate.' + (ownAccount ? ' Autentifică-te din nou.' : ''));
    }), action('Resetează sesiuni', async () => {
      if (!confirm('Deconectezi toate sesiunile acestui cont?')) return;
      await api(url + '/revoke-sessions', 'POST');
      if (ownAccount) { location.href = '/'; return; }
      await loadUsers();
      tell('Sesiunile au fost revocate.');
    }));
    if (!ownAccount) actions.append(action(user.is_active ? 'Blochează' : 'Activează', async () => {
      await api(url, 'PATCH', { is_active: !user.is_active });
      await loadUsers();
      tell('Starea contului a fost actualizată.');
    }));
    row.insertCell().append(actions);
  }
  if (!users.length) {
    const cell = rows.insertRow().insertCell();
    cell.colSpan = 5;
    cell.textContent = 'Nu există conturi pentru filtrul selectat.';
  }
}
userFilter.onsubmit = event => {
  event.preventDefault();
  loadUsers().catch(issue => tell(issue.message, true));
};
usersForm.onsubmit = async event => {
  event.preventDefault();
  const button = usersForm.querySelector('button:not([type=button])');
  button.disabled = true;
  try {
    await api('/api/admin/users', 'POST', {
      ...Object.fromEntries(new FormData(usersForm)),
      is_verified_teacher: usersForm.elements.is_verified_teacher.checked
    });
    usersForm.reset();
    await loadUsers();
    tell('Contul a fost creat.');
  } catch (issue) { tell(issue.message, true); }
  finally { button.disabled = false; }
};

async function loadSettings() {
  const values = await api('/api/admin/settings');
  for (const [key, value] of Object.entries(values)) settings.elements.namedItem(key).value = value;
}
settings.onsubmit = async event => {
  event.preventDefault();
  const button = settings.querySelector('button');
  button.disabled = true;
  try {
    const values = Object.fromEntries([...new FormData(settings)].map(([key, value]) => [key, Number(value)]));
    await api('/api/admin/settings', 'PUT', values);
    tell('Duratele au fost salvate și se aplică sesiunilor noi.');
  } catch (issue) { tell(issue.message, true); }
  finally { button.disabled = false; }
};
$('#revoke-all').onclick = async () => {
  const includeSelf = $('#include-admin-session').checked;
  if (!confirm(includeSelf ? 'Deconectezi toți utilizatorii, inclusiv contul tău?' : 'Deconectezi toți ceilalți utilizatori?')) return;
  const button = $('#revoke-all');
  button.disabled = true;
  try {
    const { revoked } = await api('/api/admin/sessions/revoke-all', 'POST', { includeSelf, confirm: true });
    if (includeSelf) { location.href = '/'; return; }
    tell('Sesiunile au fost revocate pentru ' + revoked + ' conturi.');
  } catch (issue) { tell(issue.message, true); }
  finally { button.disabled = false; }
};

const panels = { problems: loadProblems, lessons: loadLessons, teachers: loadTeachers, moderation: loadComments, users: loadUsers, sessions: loadSettings };
for (const tab of document.querySelectorAll('[data-panel]')) {
  tab.onclick = async () => {
    tell('');
    for (const item of document.querySelectorAll('[data-panel]')) {
      const current = item === tab;
      item.setAttribute('aria-pressed', String(current));
      $('#' + item.dataset.panel).hidden = !current;
    }
    try { await panels[tab.dataset.panel](); } catch (issue) { tell(issue.message, true); }
  };
}
$('#pending-only').onchange = () => loadTeachers().catch(issue => tell(issue.message, true));

try {
  const { user } = await api('/api/auth/me');
  currentUser = user;
  isAdmin = user.role === 'admin';
  $('#editor-link').href = isAdmin ? '/admin' : '/editor';
  for (const panel of ['teachers', 'moderation', 'users', 'sessions']) {
    document.querySelector('[data-panel=' + panel + ']').hidden = !isAdmin;
  }
  await loadProblems();
} catch (issue) { tell(issue.message, true); }
