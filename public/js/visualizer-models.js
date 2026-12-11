export const defaultGraph = {
  nodes: [{ id: 1, x: 45, y: 80 }, { id: 2, x: 155, y: 35 }, { id: 3, x: 155, y: 125 },
    { id: 4, x: 270, y: 80 }, { id: 5, x: 380, y: 80 }],
  edges: [[1, 2], [1, 3], [2, 4], [3, 4], [4, 5]],
  directed: true,
  start: 1
};
export const defaultLIS = [24, 12, 15, 15, 19];
export const defaultSort = [38, 27, 43, 3, 9, 82, 10];
export const defaultWindow = { values: [5, 2, 4, 1, 6, 3, 2], k: 3 };
export const defaultKnapsack = { items: [[1, 1], [3, 4], [4, 5], [5, 7]], capacity: 7 };
export const defaultSegment = [4, 3, 5, 6, 1, 7, 2, 8];
export const defaultDFS = {
  directed: false,
  nodes: [{ id: 1, x: 45, y: 80 }, { id: 2, x: 120, y: 35 }, { id: 3, x: 120, y: 125 },
    { id: 4, x: 250, y: 45 }, { id: 5, x: 335, y: 90 }, { id: 6, x: 415, y: 45 }],
  edges: [[1, 2], [1, 3], [4, 5]]
};
export const defaultDijkstra = {
  ...defaultGraph,
  edges: [[1, 2, 4], [1, 3, 1], [3, 2, 2], [2, 4, 1], [3, 4, 5], [4, 5, 2]]
};
export const defaultMST = {
  ...defaultGraph, directed: false,
  edges: [[1, 2, 1], [2, 3, 2], [1, 3, 3], [2, 4, 4], [3, 4, 5], [4, 5, 6]]
};
const integer = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;

export function lisValues(values) {
  return Array.isArray(values) && values.length >= 1 && values.length <= 16
    && values.every(value => integer(value, -2000000000, 2000000000));
}

export function sortValues(values) {
  return Array.isArray(values) && values.length >= 1 && values.length <= 16
    && values.every(value => integer(value, 0, 2147483647));
}

export function validWindow(values, k) {
  return Array.isArray(values) && values.length <= 16 && values.every(value => integer(value, -10000000, 10000000))
    && integer(k, 1, values.length);
}

export function validKnapsack(items, capacity) {
  return Array.isArray(items) && items.length >= 1 && items.length <= 6 && integer(capacity, 1, 12)
    && items.every(item => Array.isArray(item) && item.length === 2 && item.every(value => integer(value, 0, 10000)));
}

export function validSegment(values) {
  return Array.isArray(values) && values.length === 8 && values.every(value => integer(value, 0, 1000000000));
}

export function validGraph(config, weighted = false, minWeight = 0) {
  const { nodes, edges, start, directed = true } = config;
  if (!Array.isArray(nodes) || !Array.isArray(edges) || nodes.length < 1 || nodes.length > 16
    || edges.length > 64 || typeof directed !== 'boolean') return false;
  const ids = new Set();
  const positions = new Set();
  for (const node of nodes) {
    if (!node || !integer(node.id, 1, 999) || !Number.isFinite(node.x) || !Number.isFinite(node.y)
      || Math.abs(node.x) > 10000 || Math.abs(node.y) > 10000
      || ids.has(node.id) || positions.has(node.x + ',' + node.y)) return false;
    ids.add(node.id);
    positions.add(node.x + ',' + node.y);
  }
  return (start === undefined || ids.has(start)) && edges.every(edge =>
    Array.isArray(edge) && edge.length === (weighted ? 3 : 2) && ids.has(edge[0]) && ids.has(edge[1])
    && (!weighted || integer(edge[2], minWeight, 20000)));
}

export function dequeSteps(values, k) {
  const steps = [];
  const queue = [];
  let sum = 0;
  for (let right = 0; right < values.length; right++) {
    const left = Math.max(0, right - k + 1);
    function snapshot(description, removed, minimum) {
      steps.push({ kind: 'deque', values, left, right, queue: [...queue], removed, minimum, sum, description });
    }
    snapshot('Fereastra activă este [' + (left + 1) + ', ' + (right + 1) + '].');
    while (queue.length && queue[0] < left) {
      const removed = queue.shift();
      snapshot('Eliminăm din față poziția ' + (removed + 1) + ', ieșită din fereastră.', removed);
    }
    while (queue.length && values[queue.at(-1)] >= values[right]) {
      const removed = queue.pop();
      snapshot('Eliminăm din spate poziția ' + (removed + 1) + ', dominată de valoarea nouă.', removed);
    }
    queue.push(right);
    snapshot('Adăugăm poziția ' + (right + 1) + ' în spatele cozii.');
    if (right + 1 >= k) {
      const minimum = values[queue[0]];
      sum += minimum;
      snapshot('Minimul ferestrei este ' + minimum + '.', undefined, minimum);
    }
  }
  const last = steps.at(-1);
  steps.push({ ...last, description: 'Suma minimelor este ' + sum + '.' });
  return steps;
}

export function knapsackSteps(items, capacity) {
  const dp = Array(capacity + 1).fill(0);
  const steps = [];
  function snapshot(description, item, target, from) {
    steps.push({ kind: 'knapsack', items, item, dp: [...dp], target, from, description });
  }
  snapshot('Inițial, profitul este 0 la orice capacitate.');
  items.forEach(([weight, profit], item) => {
    snapshot('Obiectul ' + (item + 1) + ': greutate ' + weight + ', profit ' + profit + '.', item);
    for (let w = capacity; w >= weight; w--) {
      const before = dp[w];
      const previous = dp[w - weight];
      dp[w] = Math.max(before, previous + profit);
      snapshot('dp[' + w + '] = max(' + before + ', ' + previous + ' + ' + profit + ') = ' + dp[w] + '.',
        item, w, w - weight);
    }
  });
  snapshot('Profitul maxim pentru capacitatea ' + capacity + ' este ' + dp[capacity] + '.');
  return steps;
}

export function mstSteps(graph) {
  const parent = new Map(graph.nodes.map(({ id }) => [id, id]));
  const size = new Map(graph.nodes.map(({ id }) => [id, 1]));
  const picked = [];
  const steps = [];
  let total = 0;
  function root(node) {
    while (parent.get(node) !== node) {
      parent.set(node, parent.get(parent.get(node)));
      node = parent.get(node);
    }
    return node;
  }
  function snapshot(description, edge, rejected = false) {
    steps.push({ graph, mode: 'mst', edge, picked: [...picked], total, rejected, description });
  }
  snapshot('Sortăm muchiile în ordine crescătoare după cost.');
  for (const edge of [...graph.edges].sort((a, b) => a[2] - b[2])) {
    const [a, b, cost] = edge;
    snapshot('Analizăm muchia ' + a + '–' + b + ' cu costul ' + cost + '.', edge);
    let u = root(a);
    let v = root(b);
    if (u === v) {
      snapshot('Muchie respinsă: capetele sunt deja conectate și ar forma un ciclu.', edge, true);
      continue;
    }
    if (size.get(u) < size.get(v)) [u, v] = [v, u];
    parent.set(v, u);
    size.set(u, size.get(u) + size.get(v));
    picked.push(edge);
    total += cost;
    snapshot('Adăugăm muchia în arbore și reunim componentele.', edge);
  }
  snapshot((picked.length === graph.nodes.length - 1 ? 'Costul total al arborelui este ' :
    'Graful este neconex. Costul pădurii minime este ') + total + '.');
  return steps;
}

export function segmentSteps(input, operation, a, b) {
  const values = [...input];
  const tree = [];
  const steps = [];
  const visited = new Set();
  function build(id, left, right, depth) {
    const middle = Math.floor((left + right) / 2);
    const value = left === right ? values[left]
      : Math.max(build(2 * id, left, middle, depth + 1), build(2 * id + 1, middle + 1, right, depth + 1));
    tree[id] = { id, left, right, depth, value };
    return value;
  }
  build(1, 0, values.length - 1, 0);
  function snapshot(description, active, result, change) {
    if (active) visited.add(active);
    steps.push({ kind: 'segment', tree: tree.slice(1).map(node => ({ ...node })), values: [...values],
      visited: [...visited], active, result, change, description });
  }
  function query(id, best) {
    const { left, right, value } = tree[id];
    if (a <= left && right <= b) {
      const maximum = Math.max(best, value);
      snapshot('Folosim direct maximul nodului, ' + value + '.', id, maximum);
      return maximum;
    }
    snapshot('Intervalul este acoperit parțial: coborâm în fiii care se intersectează.', id, best);
    const middle = Math.floor((left + right) / 2);
    if (a <= middle) best = query(2 * id, best);
    if (b > middle) best = query(2 * id + 1, best);
    return best;
  }
  function update(id) {
    const node = tree[id];
    snapshot('Vizităm intervalul [' + (node.left + 1) + ', ' + (node.right + 1) + '].', id);
    if (node.left === node.right) {
      node.value = b;
      values[a] = b;
    } else {
      const middle = Math.floor((node.left + node.right) / 2);
      update(a <= middle ? 2 * id : 2 * id + 1);
      node.value = Math.max(tree[2 * id].value, tree[2 * id + 1].value);
    }
    snapshot('Actualizăm maximul nodului la ' + node.value + '.', id, undefined, true);
  }
  if (operation === 'query') {
    snapshot('Căutăm maximul din intervalul [' + (a + 1) + ', ' + (b + 1) + '].');
    const result = query(1, -Infinity);
    snapshot('Maximul cerut este ' + result + '.', undefined, result);
  } else {
    snapshot('Setăm v[' + (a + 1) + '] = ' + b + '.');
    update(1);
    snapshot('Actualizarea a fost propagată până la rădăcină.', undefined, undefined, true);
  }
  return steps;
}

export function mergeSteps(input) {
  const values = [...input];
  const steps = [];
  function sort(left, right) {
    if (left >= right) return;
    const mid = Math.floor((left + right) / 2);
    sort(left, mid);
    sort(mid + 1, right);
    const merged = [];
    let i = left;
    let j = mid + 1;
    function snapshot(description) {
      steps.push({ merge: true, values: [...values], left, mid, right,
        i: i <= mid ? i : undefined, j: j <= right ? j : undefined, merged: [...merged], description });
    }
    snapshot('Interclasăm intervalele [' + (left + 1) + ', ' + (mid + 1) + '] și [' + (mid + 2) + ', ' + (right + 1) + '].');
    while (i <= mid || j <= right) {
      const takeLeft = j > right || (i <= mid && values[i] <= values[j]);
      const value = takeLeft ? values[i++] : values[j++];
      merged.push(value);
      snapshot('Adăugăm ' + value + ' din jumătatea ' + (takeLeft ? 'stângă' : 'dreaptă') + '.');
    }
    values.splice(left, merged.length, ...merged);
    snapshot('Copiem rezultatul temporar în intervalul sortat.');
  }
  sort(0, values.length - 1);
  steps.push({ merge: true, values: [...values], sorted: true, merged: [], description: 'Vectorul este sortat crescător.' });
  return steps;
}

export function permutationSteps(n) {
  const stack = [];
  const used = Array(n).fill(false);
  const solutions = [];
  const steps = [];
  function snapshot(phase, detail, candidate) {
    steps.push({ permutation: true, stack: [...stack], used: [...used], solutions: [...solutions], candidate,
      description: phase + ' · ' + detail });
  }
  function generate() {
    if (stack.length === n) {
      solutions.push(stack.join(' '));
      snapshot('Soluție completă', 'Adăugăm permutarea ' + stack.join(' ') + '.');
      return;
    }
    for (let value = 1; value <= n; value++) {
      const index = value - 1;
      snapshot('Validare', 'Valoarea ' + value + (used[index] ? ' este deja folosită.' : ' este disponibilă.'), value);
      if (used[index]) continue;
      stack.push(value);
      used[index] = true;
      snapshot('Avansare', 'Punem ' + value + ' pe stivă.');
      generate();
      stack.pop();
      used[index] = false;
      snapshot('Revenire', 'Scoatem ' + value + ' și încercăm următoarea valoare.');
    }
  }
  snapshot('Pornire', 'Stiva este goală.');
  generate();
  snapshot('Final', 'Am generat ' + solutions.length + ' permutări în ordine lexicografică.');
  return steps;
}

export function dfsSteps(graph) {
  const steps = [];
  const stack = [];
  const component = {};
  const adjacency = new Map(graph.nodes.map(({ id }) => [id, []]));
  for (const [a, b] of graph.edges) {
    adjacency.get(a).push(b);
    adjacency.get(b).push(a);
  }
  let count = 0;
  function snapshot(description, current) {
    steps.push({ graph, mode: 'dfs', current, component: { ...component }, stack: [...stack], count, description });
  }
  function visit(id) {
    component[id] = count;
    stack.push(id);
    snapshot('Vizităm nodul ' + id + ' din componenta ' + count + '.', id);
    for (const neighbor of adjacency.get(id)) if (!component[neighbor]) visit(neighbor);
    stack.pop();
    snapshot('Revenim din nodul ' + id + '.', stack.at(-1));
  }
  snapshot('Toate nodurile sunt nemarcate.');
  for (const { id } of graph.nodes) {
    if (component[id]) continue;
    count++;
    visit(id);
  }
  snapshot('Graful are ' + count + ' componente conexe.');
  return steps;
}

export function dijkstraSteps(graph, start) {
  const distance = new Map(graph.nodes.map(({ id }) => [id, Infinity]));
  const adjacency = new Map(graph.nodes.map(({ id }) => [id, []]));
  for (const edge of graph.edges) adjacency.get(edge[0]).push(edge);
  const settled = new Set();
  const heap = [];
  const steps = [];
  const compare = (a, b) => a[0] - b[0] || a[1] - b[1];
  function push(entry) {
    let index = heap.push(entry) - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (compare(heap[parent], entry) <= 0) break;
      heap[index] = heap[parent];
      index = parent;
    }
    heap[index] = entry;
  }
  function pop() {
    const first = heap[0];
    const last = heap.pop();
    if (!heap.length) return first;
    let index = 0;
    while (index * 2 + 1 < heap.length) {
      let child = index * 2 + 1;
      if (child + 1 < heap.length && compare(heap[child + 1], heap[child]) < 0) child++;
      if (compare(last, heap[child]) <= 0) break;
      heap[index] = heap[child];
      index = child;
    }
    heap[index] = last;
    return first;
  }
  function snapshot(description, current, edge, relaxed = false) {
    steps.push({ graph, mode: 'dijkstra', current, edge, relaxed, settled: [...settled],
      distance: graph.nodes.map(({ id }) => distance.get(id)), heap: [...heap], description });
  }
  snapshot('Inițial, toate distanțele sunt ∞.');
  distance.set(start, 0);
  push([0, start]);
  snapshot('Introducem sursa ' + start + ' în heap cu distanța 0.', start);
  while (heap.length) {
    const [cost, current] = pop();
    if (cost !== distance.get(current)) {
      snapshot('Ignorăm intrarea veche (' + cost + ', ' + current + ').', current);
      continue;
    }
    settled.add(current);
    snapshot('Extragem (' + cost + ', ' + current + ') și fixăm distanța.', current);
    for (const edge of adjacency.get(current)) {
      const [, next, weight] = edge;
      const nextCost = cost + weight;
      const relaxed = nextCost < distance.get(next);
      if (relaxed) {
        distance.set(next, nextCost);
        push([nextCost, next]);
      }
      snapshot(relaxed ? 'Relaxăm arcul și actualizăm d[' + next + '] = ' + nextCost + '.'
        : 'Arcul nu îmbunătățește distanța către ' + next + '.', current, edge, relaxed);
    }
  }
  snapshot('Heap-ul este gol. Nodurile cu ∞ rămân inaccesibile.');
  return steps;
}

export function bfsSteps(graph, start) {
  const queue = [start];
  const distance = new Map([[start, 0]]);
  const visited = new Set();
  const adjacency = new Map(graph.nodes.map(node => [node.id, []]));
  for (const [from, to] of graph.edges) {
    adjacency.get(from).push(to);
    if (!graph.directed && from !== to) adjacency.get(to).push(from);
  }
  const steps = [];
  function snapshot(description, current, discovered = []) {
    steps.push({ graph, current, discovered, visited: [...visited], queue: [...queue],
      distance: graph.nodes.map(node => distance.get(node.id) ?? -1), description });
  }
  snapshot('Punem nodul de start ' + start + ' în coadă și îi atribuim distanța 0.', undefined, [start]);
  while (queue.length) {
    const current = queue.shift();
    snapshot('Scoatem nodul ' + current + ' și examinăm vecinii.', current);
    const discovered = [];
    for (const neighbor of adjacency.get(current)) {
      if (distance.has(neighbor)) continue;
      distance.set(neighbor, distance.get(current) + 1);
      queue.push(neighbor);
      discovered.push(neighbor);
    }
    visited.add(current);
    snapshot(discovered.length
      ? 'Adăugăm vecinii noi în coadă: ' + discovered.join(', ') + '.'
      : 'Nodul ' + current + ' nu are vecini noi.', current, discovered);
  }
  snapshot('Coada este goală. Distanța −1 indică un nod inaccesibil.');
  return steps;
}

export function lisSteps(values) {
  const dp = Array(values.length).fill(1);
  const steps = [];
  for (let i = 0; i < values.length; i++) {
    steps.push({ values, dp: [...dp], i, description: 'Începem la poziția ' + (i + 1) + ', cu dp = 1.' });
    for (let j = 0; j < i; j++) {
      const previous = dp[i];
      if (values[j] < values[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
      const updated = previous !== dp[i];
      steps.push({ values, dp: [...dp], i, j, updated,
        description: 'Comparăm ' + values[j] + ' și ' + values[i] + '. ' +
          (updated ? 'Extindem subșirul și obținem dp[' + (i + 1) + '] = ' + dp[i] + '.' : 'Lungimea maximă la poziția curentă rămâne ' + dp[i] + '.') });
    }
  }
  const best = Math.max(...dp);
  steps.push({ values, dp, best, description: 'Lungimea maximă a unui subșir strict crescător este ' + best + '.' });
  return steps;
}
