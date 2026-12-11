export const examples = Object.freeze({
  cmmdc: '8\n12\n',
  cautbin: '5\n1 3 3 3 5\n4\n0 3\n0 4\n1 3\n2 3\n',
  ciur: '30\n',
  bfs: '5 7 2\n1 2\n2 1\n2 2\n3 2\n2 5\n5 3\n4 5\n',
  scmax: '5\n24 12 15 15 19\n',
  algsort: '7\n38 27 43 3 9 82 10\n',
  permutari: '3\n',
  dfs: '6 3\n1 2\n1 4\n3 5\n',
  dijkstra: '5 6\n1 2 1\n1 4 2\n4 3 4\n2 3 2\n4 5 3\n3 5 6\n',
  deque: '9 3\n-7\n9\n2\n4\n-1\n5\n6\n7\n1\n',
  rucsac: '6 10\n3 7\n3 4\n1 2\n1 9\n2 4\n1 5\n',
  apm: '3 3\n1 2 -3\n2 3 -4\n3 1 -5\n',
  arbint: '5 5\n4 3 5 6 1\n0 1 3\n1 3 2\n0 2 3\n1 4 2\n0 1 5\n'
});

const workerFile = new URL('./pyodide-worker.js', import.meta.url);
const executionLimit = 5000;

// Acest cod rulează într-un iframe cu origine opacă. Workerul blob preia
// politica iframe-ului, astfel încât Python nu poate accesa API-ul site-ului.
function frameBridge() {
  addEventListener('message', event => {
    if (event.source !== parent || !event.ports[0]) return;
    const port = event.ports[0];
    let worker;
    let url;
    function cleanup() {
      worker?.terminate();
      if (url) URL.revokeObjectURL(url);
    }
    try {
      url = URL.createObjectURL(new Blob([event.data], { type: 'text/javascript' }));
      worker = new Worker(url, { name: 'laborator-python' });
      worker.onmessage = ({ data }) => port.postMessage(data);
      worker.onerror = error => {
        error.preventDefault();
        port.postMessage({ type: 'failure', message: error.message || 'Workerul nu a putut porni.' });
      };
      port.onmessage = ({ data }) => {
        if (data.type === 'stop') {
          cleanup();
          port.postMessage({ type: 'stopped' });
        } else if (data.type === 'run' || data.type === 'run_sql') worker.postMessage(data);
      };
    } catch (issue) {
      cleanup();
      port.postMessage({ type: 'failure', message: issue.message });
    }
  }, { once: true });
}

function createRuntime(onMessage) {
  const iframe = document.createElement('iframe');
  iframe.hidden = true;
  iframe.title = 'Mediu izolat pentru laboratorul Python';
  iframe.setAttribute('sandbox', 'allow-scripts');
  const controller = new AbortController();
  const { port1, port2 } = new MessageChannel();
  let connected = false;
  let disposed = false;
  let cleanupTimer;

  function remove() {
    clearTimeout(cleanupTimer);
    port1.close();
    iframe.remove();
  }
  port1.onmessage = ({ data }) => {
    if (data.type === 'stopped') remove();
    else if (!disposed) onMessage(data);
  };
  fetch(workerFile, { signal: controller.signal }).then(async response => {
    if (!response.ok) throw new Error('Fișierul worker nu a putut fi încărcat.');
    const source = await response.text();
    if (disposed) return;
    iframe.addEventListener('load', () => {
      if (disposed) return;
      iframe.contentWindow.postMessage(source, '*', [port2]);
      connected = true;
    }, { once: true, signal: controller.signal });
    iframe.srcdoc = '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" ' +
      'content="default-src &#39;none&#39;; script-src &#39;unsafe-inline&#39; &#39;wasm-unsafe-eval&#39; https://cdn.jsdelivr.net; ' +
      'connect-src https://cdn.jsdelivr.net; worker-src blob:"><script>(' + frameBridge.toString() + ')()<\/script>';
    document.body.append(iframe);
  }).catch(issue => {
    if (!disposed) onMessage({ type: 'failure', message: issue.message });
  });

  return {
    send: data => port1.postMessage(data),
    dispose() {
      disposed = true;
      controller.abort();
      if (connected) {
        port1.postMessage({ type: 'stop' });
        cleanupTimer = setTimeout(remove, 200);
      } else {
        port2.close();
        remove();
      }
    }
  };
}

export function createExecutionSession() {
  let runtime;
  let ready = false;
  let pending;
  let serial = 0;
  let timer;

  function dispose() {
    clearTimeout(timer);
    runtime?.dispose();
    runtime = undefined;
    ready = false;
    pending = undefined;
  }
  function stop(message = 'Execuție oprită manual.') {
    const callbacks = pending?.callbacks;
    dispose();
    callbacks?.failure(message);
  }
  function send() {
    clearTimeout(timer);
    pending.callbacks.running();
    timer = setTimeout(() => stop('Execuție oprită: limită de timp depășită (5s).'), executionLimit);
    runtime.send(pending.data);
  }
  function receive(message) {
    if (message.type === 'ready') {
      ready = true;
      if (pending) send();
    } else if (message.type === 'result' && pending?.data.id === message.id) {
      clearTimeout(timer);
      const callbacks = pending.callbacks;
      pending = undefined;
      callbacks.result(message);
    } else if (message.type === 'failure') {
      stop('Interpretorul nu a putut executa cererea. ' + message.message);
    }
  }
  function run(data, callbacks) {
    if (pending) stop('Execuția a fost înlocuită de o nouă rulare.');
    pending = { data: { ...data, id: ++serial }, callbacks };
    if (ready) send();
    else {
      callbacks.loading('Se încarcă interpretorul Python 3 (prima rulare ~3–5s)…');
      timer = setTimeout(() => stop('Încărcarea interpretorului a durat prea mult. Poți încerca din nou.'), 90000);
      runtime = createRuntime(receive);
    }
  }
  return { run, stop, dispose };
}

export function mountPythonRunner(root, { slug, pythonCode, sampleInput, session = createExecutionSession() }) {
  root.innerHTML = '<div class="section-head"><h3>Laborator Python Live</h3></div>' +
    '<div class="python-workspace">' +
      '<label>Editor Python 3<textarea data-python="code" rows="12" maxlength="65000" spellcheck="false" autocapitalize="off"></textarea></label>' +
      '<label>Intrare <code data-python="input-name"></code><textarea data-python="input" rows="5" maxlength="262144" spellcheck="false"></textarea></label>' +
      '<div class="python-actions"><button type="button" data-python="run">▶ Rulează Python</button>' +
        '<button type="button" data-python="stop" disabled>⏹ Oprește</button>' +
        '<button type="button" data-python="reset">↺ Resetează codul</button></div>' +
      '<p data-python="status" role="status"></p>' +
      '<section class="python-result" data-python="results" aria-label="Rezultatele rulării" hidden>' +
        '<div data-python="file-block"><h4>Ieșire <code data-python="output-name"></code></h4>' +
        '<p data-python="output-note" hidden></p><pre data-python="file" tabindex="0" hidden></pre></div>' +
        '<details data-python="console" hidden><summary>Consolă / Erori</summary>' +
          '<div data-python="stdout-block" hidden><h4>Consolă</h4><pre data-python="stdout" tabindex="0"></pre></div>' +
          '<div data-python="stderr-block" hidden><h4>Erori</h4><pre data-python="stderr" tabindex="0"></pre></div>' +
        '</details>' +
      '</section>' +
    '</div>';
  const field = name => root.querySelector('[data-python=' + name + ']');
  const editor = field('code');
  const input = field('input');

  field('input-name').textContent = sampleInput === undefined ? slug + '.in' : '(input())';
  field('output-name').textContent = slug + '.out';
  input.value = sampleInput ?? (Object.hasOwn(examples, slug) ? examples[slug] : '');
  editor.value = pythonCode;
  editor.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    event.preventDefault();
    editor.setRangeText('    ', editor.selectionStart, editor.selectionEnd, 'end');
  });
  field('reset').addEventListener('click', () => { editor.value = pythonCode; editor.focus(); });

  function status(message, error = false) {
    field('status').textContent = message;
    field('status').classList.toggle('error', error);
  }
  function busy(value) {
    field('run').disabled = value;
    field('stop').disabled = !value;
  }
  function showResult({ fileOut, stdout, stderr, failed, elapsedMs }) {
    field('results').hidden = false;
    field('file-block').hidden = sampleInput !== undefined && fileOut === null && Boolean(stdout || stderr);
    field('file').hidden = !fileOut;
    field('file').textContent = fileOut ?? '';
    field('output-note').hidden = Boolean(fileOut);
    field('output-note').textContent = fileOut === null ? 'Fișierul de ieșire nu a fost creat.' : 'Fișierul de ieșire este gol.';
    for (const [stream, value] of [['stdout', stdout], ['stderr', stderr]]) {
      field(stream + '-block').hidden = !value;
      field(stream).textContent = value;
    }
    field('console').hidden = !stdout && !stderr;
    field('console').open = Boolean(stdout || stderr);
    status((failed ? 'Execuție cu erori' : 'Execuție finalizată') + ' · ' + Math.round(elapsedMs) + ' ms', failed);
  }
  field('run').addEventListener('click', () => {
    field('results').hidden = true;
    busy(true);
    session.run({ type: 'run', slug, code: editor.value, input: input.value }, {
      loading: status,
      running: () => status('Se execută codul Python…'),
      result: message => { busy(false); showResult(message); },
      failure: message => { busy(false); status(message, true); }
    });
  });
  field('stop').addEventListener('click', () => session.stop());
}

export function mountSqlRunner(root, { sqlSchema, sqlCode, session }) {
  root.innerHTML = `
    <div class="section-head"><h3>Laborator SQL Live</h3></div>
    <div class="python-workspace">
      <details><summary>Schema bazei de date (tabele de probă)</summary>
        <textarea data-sql="schema" aria-label="Schema bazei de date" rows="9" maxlength="65000" spellcheck="false"></textarea>
      </details>
      <label>Editor SQL<textarea data-sql="query" rows="9" maxlength="65000" spellcheck="false"></textarea></label>
      <div class="python-actions">
        <button type="button" data-sql="run">▶ Rulează SQL</button>
        <button type="button" data-sql="stop" disabled>⏹ Oprește</button>
        <button type="button" data-sql="reset">↺ Resetează</button>
      </div>
      <p data-sql="status" role="status"></p>
      <div class="sql-result" data-sql="result" hidden></div>
    </div>`;
  const field = name => root.querySelector('[data-sql=' + name + ']');
  const schema = field('schema');
  const query = field('query');
  const result = field('result');
  function reset() {
    schema.value = sqlSchema;
    query.value = sqlCode;
    field('status').textContent = '';
    result.hidden = true;
  }
  reset();
  field('reset').addEventListener('click', () => { reset(); query.focus(); });

  function status(message, error = false) {
    field('status').textContent = message;
    field('status').classList.toggle('error', error);
  }
  function busy(value) {
    field('run').disabled = value;
    field('reset').disabled = value;
    field('stop').disabled = !value;
  }
  function showResult({ columns, rows, rowCount, affected, truncated, error, elapsedMs }) {
    result.replaceChildren();
    result.hidden = false;
    const summary = document.createElement('p');
    summary.textContent = (columns.length ? 'Rânduri returnate: ' + rowCount + '. ' : '')
      + 'Rânduri afectate: ' + affected + (truncated ? '. Previzualizare limitată la 200 de rânduri și 40 de coloane.' : '.');
    result.append(summary);
    if (columns.length) {
      const table = document.createElement('table');
      const header = table.createTHead().insertRow();
      for (const column of columns) {
        const cell = document.createElement('th');
        cell.scope = 'col';
        cell.textContent = column;
        header.append(cell);
      }
      const body = table.createTBody();
      for (const row of rows) {
        const line = body.insertRow();
        for (const value of row) {
          const cell = line.insertCell();
          cell.textContent = value === null ? 'NULL' : String(value);
          if (value === null) cell.className = 'sql-null';
        }
      }
      const wrapper = document.createElement('div');
      wrapper.className = 'sql-table-scroll';
      wrapper.tabIndex = 0;
      wrapper.append(table);
      result.append(wrapper);
    }
    status((error ? 'Eroare SQL: ' + error : 'Execuție finalizată') + ' · ' + Math.round(elapsedMs) + ' ms', Boolean(error));
  }
  field('run').addEventListener('click', () => {
    result.hidden = true;
    busy(true);
    session.run({ type: 'run_sql', schemaSql: schema.value, querySql: query.value }, {
      loading: status,
      running: () => status('Se execută scriptul SQL…'),
      result: message => { busy(false); showResult(message); },
      failure: message => { busy(false); status(message, true); }
    });
  });
  field('stop').addEventListener('click', () => session.stop());
}
