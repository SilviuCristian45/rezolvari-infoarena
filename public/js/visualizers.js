import {
  defaultGraph, defaultLIS, defaultSort, defaultDFS, defaultDijkstra,
  bfsSteps, lisSteps, lisValues, sortValues, mergeSteps, permutationSteps, dfsSteps, dijkstraSteps,
  defaultWindow, defaultKnapsack, defaultMST, defaultSegment, validWindow, validKnapsack,
  dequeSteps, knapsackSteps, mstSteps, segmentSteps
} from './visualizer-models.js';

function integer(data, key, min, max = Number.MAX_SAFE_INTEGER) {
  const raw = String(data.get(key)).trim();
  const value = Number(raw);
  if (!/^-?\d+$/.test(raw) || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error('Introdu un număr întreg valid pentru ' + key + '.');
  }
  return value;
}

function euclid(data) {
  let a = integer(data, 'a', 0);
  let b = integer(data, 'b', 0);
  if (a === 0 && b === 0) throw new Error('Cel puțin unul dintre numere trebuie să fie pozitiv.');
  const steps = [];
  while (b !== 0) {
    const r = a % b;
    steps.push({ values: ['a = ' + a, 'b = ' + b, 'r = ' + r],
      styles: ['active', 'active', 'current'],
      description: a + ' % ' + b + ' = ' + r + '. Perechea următoare este (' + b + ', ' + r + ').' });
    [a, b] = [b, r];
  }
  steps.push({ values: ['a = ' + a, 'b = 0'], styles: ['found', ''],
    description: 'CMMDC = ' + a + '. În fișier scriem ' + (a === 1 ? '0, fiindcă numerele sunt prime între ele.' : a + '.') });
  return steps;
}

function binary_search(data) {
  const tokens = String(data.get('vector')).trim().split(/[\s,]+/);
  const values = tokens.map(Number);
  if (!tokens.every(token => /^\d+$/.test(token)) || values.length > 32 ||
      values.some((value, i) => value < 1 || value > 2147483647 || (i > 0 && value < values[i - 1]))) {
    throw new Error('Introdu între 1 și 32 de numere pozitive de cel mult 31 de biți, în ordine crescătoare.');
  }
  const x = integer(data, 'x', -2147483648, 2147483647);
  const type = integer(data, 'tip', 0, 2);
  let left = 0;
  let right = values.length - 1;
  let answer = -1;
  const steps = [];
  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    const valid = type === 2 ? values[mid] >= x : values[mid] <= x;
    const goLeft = type === 2 ? valid : !valid;
    steps.push({
      values, indexed: true,
      styles: values.map((_, i) => i === mid ? 'current' : i === answer ? 'found' : i >= left && i <= right ? 'active' : 'removed'),
      description: '[' + (left + 1) + ', ' + (right + 1) + '], mid = ' + (mid + 1) +
        ', v[mid] = ' + values[mid] + '. ' + (valid ? 'Salvăm poziția. ' : '') +
        'Continuăm spre ' + (goLeft ? 'stânga.' : 'dreapta.')
    });
    if (valid) answer = mid;
    if (goLeft) right = mid - 1;
    else left = mid + 1;
  }
  if (type === 0 && values[answer] !== x) answer = -1;
  steps.push({ values, indexed: true,
    styles: values.map((_, i) => i === answer ? 'found' : 'removed'),
    description: answer < 0 ? 'Nicio poziție validă. Răspuns: −1.' : 'Răspuns: poziția ' + (answer + 1) + '.' });
  return steps;
}

function sieve(data) {
  const n = integer(data, 'N', 2, 100);
  const values = Array.from({ length: n - 1 }, (_, index) => index + 2);
  const composite = new Set();
  const steps = [];
  for (let prime = 2; prime * prime <= n; prime++) {
    if (composite.has(prime)) continue;
    steps.push({ values, styles: values.map(value => value === prime ? 'current' : composite.has(value) ? 'removed' : ''),
      description: prime + ' este prim. Pornim de la ' + prime + '² = ' + prime * prime + '.' });
    const removed = [];
    for (let value = prime * prime; value <= n; value += prime) {
      if (!composite.has(value)) removed.push(value);
      composite.add(value);
    }
    steps.push({ values, styles: values.map(value => value === prime ? 'current' : composite.has(value) ? 'removed' : ''),
      description: 'Tăiem multiplii noi ai lui ' + prime + ': ' + (removed.join(', ') || 'niciunul') + '.' });
  }
  steps.push({ values, styles: values.map(value => composite.has(value) ? 'removed' : 'found'),
    description: 'Au rămas ' + (values.length - composite.size) + ' numere prime.' });
  return steps;
}

const builders = {
  euclid, binary_search, sieve,
  bfs_graph: (data, config) => bfsSteps({ directed: true, ...config }, Number(data.get('start'))),
  dfs_graph: (_data, graph) => dfsSteps(graph),
  dijkstra_graph: (data, graph) => dijkstraSteps(graph, Number(data.get('start'))),
  sliding_deque: data => {
    const tokens = String(data.get('vector')).trim().split(/[\s,]+/);
    const values = tokens.map(Number);
    const k = integer(data, 'K', 1, 16);
    if (!tokens.every(token => /^-?\d+$/.test(token)) || !validWindow(values, k)) {
      throw new Error('Introdu cel mult 16 numere între −10 000 000 și 10 000 000, cu K între 1 și lungimea vectorului.');
    }
    return dequeSteps(values, k);
  },
  dp_knapsack: data => {
    const tokens = String(data.get('items')).trim().split(';');
    const items = tokens.map(item => item.trim().split(',').map(Number));
    const capacity = integer(data, 'G', 1, 12);
    if (!tokens.every(token => /^\s*\d+\s*,\s*\d+\s*$/.test(token)) || !validKnapsack(items, capacity)) {
      throw new Error('Scrie până la 6 perechi greutate,profit separate prin punct și virgulă. Valorile sunt între 0 și 10 000.');
    }
    return knapsackSteps(items, capacity);
  },
  mst_graph: (_data, graph) => mstSteps(graph),
  segment_tree: (data, config) => {
    const operation = data.get('operation');
    const a = integer(data, 'a', 1, config.values.length);
    const b = integer(data, 'b', operation === 'query' ? a : 0, operation === 'query' ? config.values.length : 1000000000);
    return segmentSteps(config.values, operation, a - 1, operation === 'query' ? b - 1 : b);
  },
  backtracking_perm: data => permutationSteps(integer(data, 'N', 2, 4)),
  merge_sort: data => {
    const tokens = String(data.get('vector')).trim().split(/[\s,]+/);
    const values = tokens.map(Number);
    if (!tokens.every(token => /^\d+$/.test(token)) || !sortValues(values)) {
      throw new Error('Introdu între 1 și 16 numere naturale de cel mult 2 147 483 647.');
    }
    return mergeSteps(values);
  },
  dp_lis: data => {
    const tokens = String(data.get('vector')).trim().split(/[\s,]+/);
    const values = tokens.map(Number);
    if (!tokens.every(token => /^-?\d+$/.test(token)) || !lisValues(values)) {
      throw new Error('Introdu între 1 și 16 numere întregi între −2 000 000 000 și 2 000 000 000.');
    }
    return lisSteps(values);
  }
};
const fields = {
  euclid: '<label>a<input name="a" type="number" min="0" required></label><label>b<input name="b" type="number" min="0" required></label>',
  binary_search: '<label>Vector sortat<input name="vector" maxlength="400" required></label><label>x<input name="x" type="number" min="-2147483648" max="2147483647" required></label><label>Tipul interogării<select name="tip"><option value="0">0 · ultima poziție = x</option><option value="1">1 · ultima poziție ≤ x</option><option value="2">2 · prima poziție ≥ x</option></select></label>',
  sieve: '<label>N (2–100)<input name="N" type="number" min="2" max="100" required></label>',
  bfs_graph: '<label>Nod de start<select name="start"></select></label>',
  dfs_graph: '',
  dijkstra_graph: '<label>Nod de start<select name="start"></select></label>',
  sliding_deque: '<label>Vector<input name="vector" maxlength="210" required></label><label>K<input name="K" type="number" min="1" max="16" required></label>',
  dp_knapsack: '<label>Obiecte (greutate, profit)<input name="items" maxlength="100" required></label><label>G<input name="G" type="number" min="1" max="12" required></label>',
  mst_graph: '',
  segment_tree: '<label>Operație<select name="operation"><option value="query">Maxim pe interval</option><option value="update">Actualizează poziție</option></select></label><label><span class="segment-a">Stânga</span><input name="a" type="number" min="1" max="8" required></label><label><span class="segment-b">Dreapta</span><input name="b" type="number" min="1" max="8" required></label>',
  backtracking_perm: '<label>N (2–4)<input name="N" type="number" min="2" max="4" required></label>',
  merge_sort: '<label>Vector<input name="vector" maxlength="210" required></label>',
  dp_lis: '<label>Vector v[]<input name="vector" maxlength="210" required></label>'
};

function svgElement(tag, attributes = {}) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

function drawGraph(step) {
  const { graph, current, discovered = [], visited = [], distance, queue = [] } = step;
  const nodes = new Map(graph.nodes.map(node => [node.id, node]));
  const x = graph.nodes.map(node => node.x);
  const y = graph.nodes.map(node => node.y);
  const svg = svgElement('svg', { viewBox: [Math.min(...x) - 42, Math.min(...y) - 48,
    Math.max(...x) - Math.min(...x) + 84, Math.max(...y) - Math.min(...y) + 90].join(' '),
  class: 'bfs-graph', role: 'img', 'aria-label': graph.directed ? 'Graf orientat' : 'Graf neorientat' });
  const defs = svgElement('defs');
  const marker = svgElement('marker', { id: 'bfs-arrow', viewBox: '0 0 10 10', refX: 9, refY: 5,
    markerWidth: 7, markerHeight: 7, orient: 'auto' });
  marker.append(svgElement('path', { d: 'M 0 0 L 10 5 L 0 10 Z', fill: '#005f92' }));
  defs.append(marker);
  svg.append(defs);
  for (const entry of graph.edges) {
    const [from, to, weight] = entry;
    const a = nodes.get(from);
    const b = nodes.get(to);
    let path;
    let labelX = (a.x + b.x) / 2;
    let labelY = (a.y + b.y) / 2 - 5;
    if (from === to) {
      labelY -= 34;
      path = 'M ' + (a.x - 10) + ' ' + (a.y - 12) + ' C ' + (a.x - 36) + ' ' + (a.y - 48)
        + ' ' + (a.x + 36) + ' ' + (a.y - 48) + ' ' + (a.x + 10) + ' ' + (a.y - 12);
    } else {
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const dx = (b.x - a.x) / length;
      const dy = (b.y - a.y) / length;
      const inset = Math.min(20, length / 3);
      const offset = graph.directed && graph.edges.some(([u, v]) => u === to && v === from) ? 20 : 0;
      labelX -= dy * offset / 2;
      labelY += dx * offset / 2;
      path = 'M ' + (a.x + dx * inset) + ' ' + (a.y + dy * inset)
        + ' Q ' + ((a.x + b.x) / 2 - dy * offset) + ' ' + ((a.y + b.y) / 2 + dx * offset)
        + ' ' + (b.x - dx * inset) + ' ' + (b.y - dy * inset);
    }
    const selected = entry === step.edge;
    const picked = step.picked?.includes(entry);
    const state = picked || (selected && step.relaxed) ? ' relaxed'
      : selected ? (step.rejected ? ' rejected' : ' checked') : '';
    const edge = svgElement('path', { d: path, class: 'bfs-edge' + state });
    if (graph.directed) edge.setAttribute('marker-end', 'url(#bfs-arrow)');
    svg.append(edge);
    if (weight !== undefined) {
      const label = svgElement('text', { x: labelX, y: labelY, 'text-anchor': 'middle', class: 'graph-weight' });
      label.textContent = weight;
      svg.append(label);
    }
  }
  for (const [id, point] of nodes) {
    const state = id === current ? 'current' : discovered.includes(id) ? 'found' : visited.includes(id) || step.settled?.includes(id) ? 'visited' : queue.includes(id) ? 'active' : '';
    const component = step.component?.[id];
    svg.append(svgElement('circle', { cx: point.x, cy: point.y, r: 16,
      class: 'bfs-node ' + (component ? 'component-' + ((component - 1) % 4 + 1) + ' ' : '') + state }));
    const label = svgElement('text', { x: point.x, y: point.y, 'text-anchor': 'middle', 'dominant-baseline': 'central' });
    label.textContent = id;
    svg.append(label);
  }
  const details = document.createElement('p');
  details.className = 'bfs-details';
  if (step.mode === 'mst') {
    details.textContent = 'Muchii alese: ' + (step.picked.map(([a, b]) => a + '–' + b).join(', ') || '—')
      + ' | Cost total: ' + step.total;
  } else if (step.mode === 'dfs') {
    details.textContent = 'Stiva DFS: [' + step.stack.join(', ') + '] | Componente: ' + step.count
      + ' | Vizitate: ' + (Object.keys(step.component).join(', ') || '—');
  } else {
    const frontier = step.mode === 'dijkstra'
      ? 'Heap (distanță, nod): [' + step.heap.map(pair => '(' + pair.join(', ') + ')').join(', ') + ']'
      : 'Coada BFS: [' + queue.join(', ') + ']';
    details.textContent = 'd[]: ' + graph.nodes.map(({ id }, index) =>
      id + ' → ' + (distance[index] === Infinity ? '∞' : distance[index])).join(' · ') + ' | ' + frontier;
  }
  const fragment = document.createDocumentFragment();
  fragment.append(svg, details);
  return fragment;
}

function drawSequence(label, values, decorate = () => '') {
  const row = document.createElement('div');
  row.className = 'sequence';
  const title = document.createElement('strong');
  title.textContent = label;
  row.append(title);
  values.forEach((value, index) => {
    const cell = document.createElement('span');
    cell.className = 'cell ' + decorate(index);
    cell.textContent = value;
    row.append(cell);
  });
  if (!values.length) row.append('—');
  return row;
}

function drawDeque(step) {
  const fragment = document.createDocumentFragment();
  fragment.append(drawSequence('v[]', step.values, index => {
    if (index === step.removed) return 'removed';
    if (index === step.queue[0] && step.minimum !== undefined) return 'found';
    if (index === step.right) return 'current';
    return index >= step.left && index <= step.right ? 'active' : '';
  }), drawSequence('Deque (i: v)', step.queue.map(index => (index + 1) + ': ' + step.values[index]), () => 'active'));
  const totals = document.createElement('p');
  totals.textContent = 'Minim: ' + (step.minimum ?? '—') + ' · Sumă: ' + step.sum;
  fragment.append(totals);
  return fragment;
}

function drawKnapsack(step) {
  const fragment = document.createDocumentFragment();
  fragment.append(drawSequence('Obiecte', step.items.map(pair => '(' + pair.join(', ') + ')'),
    index => index === step.item ? 'current' : ''));
  const indexes = Array.from(step.dp.keys());
  fragment.append(drawLis({ values: indexes, dp: step.dp, i: step.target, j: step.from }, 'w'));
  return fragment;
}

function drawSegment(step) {
  const svg = svgElement('svg', { viewBox: '0 0 640 260', class: 'segment-graph', role: 'img', 'aria-label': 'Arbore de intervale' });
  const positions = new Map(step.tree.map(node => [node.id, { x: (node.left + node.right + 1) * 40, y: 30 + node.depth * 65 }]));
  for (const [id, point] of positions) {
    const parent = positions.get(Math.floor(id / 2));
    if (parent) svg.append(svgElement('line', { x1: parent.x, y1: parent.y + 16, x2: point.x, y2: point.y - 16, class: 'bfs-edge' }));
  }
  for (const node of step.tree) {
    const { x, y } = positions.get(node.id);
    const state = node.id === step.active ? (step.change ? 'found' : 'current') : step.visited.includes(node.id) ? 'visited' : '';
    svg.append(svgElement('rect', { x: x - 35, y: y - 16, width: 70, height: 32, rx: 4, class: 'bfs-node ' + state }));
    const interval = svgElement('text', { x, y: y - 2, 'text-anchor': 'middle' });
    interval.textContent = '[' + (node.left + 1) + ',' + (node.right + 1) + ']';
    const value = svgElement('text', { x, y: y + 11, 'text-anchor': 'middle' });
    value.textContent = node.value;
    svg.append(interval, value);
  }
  const fragment = document.createDocumentFragment();
  fragment.append(svg, drawSequence('v[]', step.values));
  return fragment;
}

function drawMerge(step) {
  const result = document.createDocumentFragment();
  result.append(drawSequence('v[]', step.values, index => {
    if (step.sorted) return 'found';
    if (step.i === index || step.j === index) return 'current';
    if (index >= step.left && index <= step.mid) return 'active';
    return index > step.mid && index <= step.right ? 'merge-right' : '';
  }));
  if (!step.sorted) {
    const pointers = document.createElement('p');
    pointers.textContent = 'i = ' + (step.i === undefined ? '—' : step.i + 1)
      + ' · j = ' + (step.j === undefined ? '—' : step.j + 1);
    result.append(pointers, drawSequence('Temporar', step.merged, () => 'found'));
  }
  return result;
}

function drawPermutation(step) {
  const result = document.createDocumentFragment();
  const list = document.createElement('ol');
  list.className = 'permutation-list';
  for (const solution of step.solutions) {
    const item = document.createElement('li');
    item.textContent = solution;
    list.append(item);
  }
  const heading = document.createElement('strong');
  heading.textContent = 'Soluții generate (' + step.solutions.length + ')';
  result.append(drawSequence('st[]', step.stack, () => 'active'),
    drawSequence('uz[]', step.used.map((used, index) => (index + 1) + ': ' + Number(used)),
      index => step.candidate === index + 1 ? 'current' : step.used[index] ? 'found' : ''), heading, list);
  return result;
}

function drawLis(step, indexLabel = 'v[]') {
  const table = document.createElement('table');
  table.className = 'lis-table';
  for (const [label, values] of [[indexLabel, step.values], ['dp[]', step.dp]]) {
    const row = table.insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    row.append(heading);
    values.forEach((value, index) => {
      const cell = row.insertCell();
      cell.textContent = value;
      if (index === step.i) cell.className = step.updated && label === 'dp[]' ? 'found' : 'current';
      else if (index === step.j) cell.className = 'active';
      else if (label === 'dp[]' && value === step.best) cell.className = 'found';
    });
  }
  const wrapper = document.createElement('div');
  wrapper.className = 'lis-scroll';
  wrapper.append(table);
  return wrapper;
}

export function mountVisualizer(root, type, config, onProgress = () => {}) {
  if (!Object.hasOwn(builders, type)) {
    root.textContent = 'Simulator indisponibil.';
    return () => {};
  }
  root.innerHTML = `<form class="sim-inputs"${fields[type] ? '' : ' hidden'}>${fields[type]}<button>Aplică</button></form>
    <p class="error" role="status"></p><div class="sim-stage" aria-live="polite"></div>
    <div class="sim-controls"><button data-action="back">Înapoi</button><button data-action="next">Pas următor</button>
    <button data-action="play">Play</button><button data-action="reset">Reset</button><span class="step"></span></div>`;
  const form = root.querySelector('form');
  const error = root.querySelector('.error');
  const stage = root.querySelector('.sim-stage');
  const action = name => root.querySelector('[data-action=' + name + ']');
  const graphDefaults = { bfs_graph: defaultGraph, dfs_graph: defaultDFS, dijkstra_graph: defaultDijkstra,
    mst_graph: defaultMST, segment_tree: { values: defaultSegment } };
  const graph = { ...graphDefaults[type], ...config };
  if (type === 'bfs_graph' || type === 'dijkstra_graph') {
    for (const node of graph.nodes) form.elements.start.add(new Option(node.id, node.id));
  }
  const defaults = {
    euclid: { a: config.a ?? 8, b: config.b ?? 12 },
    binary_search: { vector: (config.values ?? [1, 3, 5]).join(', '), x: config.target ?? 3, tip: config.query ?? 0 },
    sieve: { N: config.n ?? 30 },
    bfs_graph: { start: config.start ?? graph.nodes?.[0].id },
    dfs_graph: {},
    dijkstra_graph: { start: config.start ?? graph.nodes?.[0].id },
    sliding_deque: { vector: (config.values ?? defaultWindow.values).join(', '), K: config.k ?? defaultWindow.k },
    dp_knapsack: { items: (config.items ?? defaultKnapsack.items).map(pair => pair.join(', ')).join('; '),
      G: config.capacity ?? defaultKnapsack.capacity },
    mst_graph: {},
    segment_tree: { operation: 'query', a: 2, b: 6 },
    merge_sort: { vector: (config.values ?? defaultSort).join(', ') },
    backtracking_perm: { N: config.n ?? 3 },
    dp_lis: { vector: (config.values ?? defaultLIS).join(', ') }
  };
  for (const [name, value] of Object.entries(defaults[type])) form.elements.namedItem(name).value = value;

  let steps = [];
  let index = 0;
  let timer;
  function stop() {
    clearInterval(timer);
    timer = undefined;
    action('play').textContent = 'Play';
  }
  function render(completed = false) {
    const step = steps[index];
    const cells = document.createElement('div');
    cells.className = 'cells';
    if (step.graph) cells.append(drawGraph(step));
    else if (step.merge) cells.append(drawMerge(step));
    else if (step.permutation) cells.append(drawPermutation(step));
    else if (step.kind === 'deque') cells.append(drawDeque(step));
    else if (step.kind === 'knapsack') cells.append(drawKnapsack(step));
    else if (step.kind === 'segment') cells.append(drawSegment(step));
    else if (step.dp) cells.append(drawLis(step));
    else step.values.forEach((value, pos) => {
      const cell = document.createElement('span');
      cell.className = 'cell ' + step.styles[pos];
      if (step.indexed) {
        const label = document.createElement('small');
        label.textContent = pos + 1;
        cell.append(label);
      }
      cell.append(String(value));
      cells.append(cell);
    });
    const description = document.createElement('p');
    description.className = 'sim-status';
    description.textContent = step.description;
    stage.replaceChildren(cells, description);
    action('back').disabled = index === 0;
    action('next').disabled = index === steps.length - 1 && (steps.length > 1 || completed);
    root.querySelector('.step').textContent = 'Pasul ' + (index + 1) + ' / ' + steps.length;
    onProgress({ current: index + 1, total: steps.length, completed });
  }
  function apply() {
    stop();
    try {
      steps = builders[type](new FormData(form), graph);
      index = 0;
      error.textContent = '';
      render();
    } catch (issue) {
      error.textContent = issue.message;
    }
  }
  function next() {
    if (index < steps.length - 1) index++;
    if (index === steps.length - 1) {
      if (type === 'segment_tree') graph.values = steps[index].values;
      stop();
    }
    render(index === steps.length - 1);
  }
  form.addEventListener('submit', event => { event.preventDefault(); apply(); });
  action('back').onclick = () => { stop(); index--; render(); };
  action('next').onclick = next;
  action('reset').onclick = () => {
    if (type === 'segment_tree') {
      stop();
      index = 0;
      render();
    } else if (form.reportValidity()) apply();
  };
  if (type === 'segment_tree') form.elements.operation.onchange = () => {
    const query = form.elements.operation.value === 'query';
    root.querySelector('.segment-a').textContent = query ? 'Stânga' : 'Poziție';
    root.querySelector('.segment-b').textContent = query ? 'Dreapta' : 'Valoare';
    form.elements.b.min = query ? '1' : '0';
    form.elements.b.max = query ? '8' : '1000000000';
  };
  action('play').onclick = () => {
    if (timer) { stop(); return; }
    if (steps.length === 1) { next(); return; }
    if (index === steps.length - 1) { index = 0; render(); }
    action('play').textContent = 'Pause';
    timer = setInterval(next, type === 'backtracking_perm' ? 350 : 850);
  };
  apply();
  return stop;
}
