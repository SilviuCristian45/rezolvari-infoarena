const colors = { red: '#D90429', blue: '#005F92', green: '#1B998B', black: '#111111' };

export function mountWhiteboard({ toggle, simulator, workbench }) {
  let close;
  toggle.addEventListener('click', () => {
    if (close) close();
    else close = openBoard({ toggle, simulator, workbench }, () => { close = undefined; });
  });
  return () => close?.({ restoreFocus: false });
}

function openBoard({ toggle, simulator, workbench }, onClose) {
  const toolbar = document.createElement('div');
  toolbar.className = 'whiteboard-toolbar';
  toolbar.setAttribute('role', 'group');
  toolbar.setAttribute('aria-label', 'Instrumente Mod Predare');
  toolbar.innerHTML = `
    <div class="whiteboard-group" role="group" aria-label="Instrument">
      <button type="button" data-tool="pointer" aria-pressed="true">🖱️ Interacțiune (Pointer)</button>
      <button type="button" data-tool="pen" aria-pressed="false">✏️ Creion</button>
      <button type="button" data-tool="highlight" aria-pressed="false">🖍️ Evidențiator</button>
      <button type="button" data-tool="eraser" aria-pressed="false">🧽 Radieră</button>
    </div>
    <div class="whiteboard-group pen-options" role="group" aria-label="Creion">
      <button type="button" data-color="red" aria-label="Roșu" aria-pressed="true"></button>
      <button type="button" data-color="blue" aria-label="Albastru închis" aria-pressed="false"></button>
      <button type="button" data-color="green" aria-label="Verde" aria-pressed="false"></button>
      <button type="button" data-color="black" aria-label="Negru" aria-pressed="false"></button>
      <select aria-label="Grosimea creionului"><option value="3">Subțire (3 px)</option><option value="6">Mediu (6 px)</option></select>
    </div>
    <div class="whiteboard-group">
      <button type="button" data-board="undo" disabled>↶ Undo</button>
      <button type="button" data-board="clear" disabled>🗑️ Curăță tabla</button>
    </div>
    <div class="whiteboard-group" role="group" aria-label="Vedere">
      <button type="button" data-view="normal" aria-pressed="true">Vedere Normală</button>
      <button type="button" data-view="split" aria-pressed="false">Split (Simulator + Cod)</button>
      <button type="button" data-board="fullscreen" aria-pressed="false">⛶ Fullscreen</button>
      <button type="button" data-board="exit">✕ Ieși din Mod Predare</button>
    </div>
    <span class="whiteboard-status" role="status"></span>`;

  const canvas = document.createElement('canvas');
  canvas.className = 'whiteboard-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('2d');
  const $ = selector => toolbar.querySelector(selector);
  const control = name => $('[data-board=' + name + ']');
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const strokes = [];
  let active;
  let tool = 'pointer';
  let color = 'red';
  let frame = 0;
  let requestedFullscreen = false;
  let leaveFullscreenButton = false;
  let disposed = false;

  document.body.classList.add('teaching-mode');
  toggle.setAttribute('aria-pressed', 'true');
  document.body.append(canvas, toolbar);
  $('[data-view=split]').disabled = !simulator;

  function redraw() {
    frame = 0;
    const width = Math.max(1, document.documentElement.clientWidth);
    const height = Math.max(innerHeight, document.body.offsetHeight);
    const scale = Math.min(devicePixelRatio || 1, 8192 / width, 8192 / height, Math.sqrt(32000000 / (width * height)));
    const pixelWidth = Math.max(1, Math.round(width * scale));
    const pixelHeight = Math.max(1, Math.round(height * scale));
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    if (!context) return;
    context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
    context.clearRect(0, 0, width, height);
    for (const stroke of active ? [...strokes, active] : strokes) {
      context.globalCompositeOperation = stroke.erase ? 'destination-out' : 'source-over';
      context.lineWidth = stroke.width;
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.strokeStyle = context.fillStyle = stroke.color;
      if (stroke.extended) context.stroke(stroke.path);
      else {
        context.beginPath();
        context.arc(stroke.x, stroke.y, stroke.width / 2, 0, 2 * Math.PI);
        context.fill();
      }
    }
    context.globalCompositeOperation = 'source-over';
  }
  function queueRedraw() {
    if (!frame) frame = requestAnimationFrame(redraw);
  }
  function updateHistory() {
    control('undo').disabled = !strokes.length;
    control('clear').disabled = !strokes.length && !active;
    queueRedraw();
  }
  function finishStroke() {
    if (!active) return;
    const { pointerId } = active;
    strokes.push(active);
    active = undefined;
    if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
    updateHistory();
  }
  function chooseTool(next) {
    finishStroke();
    tool = next;
    canvas.classList.toggle('drawing', tool !== 'pointer');
    canvas.dataset.tool = tool;
    for (const button of toolbar.querySelectorAll('[data-tool]')) {
      button.setAttribute('aria-pressed', String(button.dataset.tool === tool));
    }
  }
  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  canvas.addEventListener('pointerdown', event => {
    if (!context || tool === 'pointer' || event.button !== 0 || active) return;
    event.preventDefault();
    const { x, y } = point(event);
    const path = new Path2D();
    path.moveTo(x, y);
    const width = tool === 'pen' ? Number($('select').value) : tool === 'highlight' ? 18 : 24;
    active = { pointerId: event.pointerId, path, x, y, width, erase: tool === 'eraser',
      color: tool === 'highlight' ? 'rgba(255, 224, 0, 0.35)' : colors[color] };
    canvas.setPointerCapture(event.pointerId);
    updateHistory();
  }, options);
  canvas.addEventListener('pointermove', event => {
    if (active?.pointerId !== event.pointerId) return;
    const samples = event.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [event]) {
      const { x, y } = point(sample);
      active.path.lineTo(x, y);
      active.extended = true;
    }
    queueRedraw();
  }, options);
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(name, event => {
      if (active?.pointerId === event.pointerId) finishStroke();
    }, options);
  }

  function undo() {
    finishStroke();
    strokes.pop();
    updateHistory();
  }
  function clear() {
    finishStroke();
    strokes.length = 0;
    updateHistory();
  }
  for (const button of toolbar.querySelectorAll('[data-tool]')) {
    button.addEventListener('click', () => chooseTool(button.dataset.tool), options);
  }
  for (const swatch of toolbar.querySelectorAll('[data-color]')) {
    swatch.style.setProperty('--swatch', colors[swatch.dataset.color]);
    swatch.addEventListener('click', () => {
      color = swatch.dataset.color;
      for (const button of toolbar.querySelectorAll('[data-color]')) {
        button.setAttribute('aria-pressed', String(button === swatch));
      }
      chooseTool('pen');
    }, options);
  }
  control('undo').addEventListener('click', undo, options);
  control('clear').addEventListener('click', clear, options);

  for (const button of toolbar.querySelectorAll('[data-view]')) {
    button.addEventListener('click', () => {
      const split = button.dataset.view === 'split';
      document.body.classList.toggle('teaching-split', split);
      for (const view of toolbar.querySelectorAll('[data-view]')) view.setAttribute('aria-pressed', String(view === button));
      if (split && matchMedia('(min-width: 1100px)').matches) workbench.scrollIntoView({ block: 'start' });
      queueRedraw();
    }, options);
  }
  control('fullscreen').disabled = !document.fullscreenEnabled;
  control('fullscreen').addEventListener('click', async () => {
    $('.whiteboard-status').textContent = '';
    try {
      if (document.fullscreenElement) {
        leaveFullscreenButton = true;
        await document.exitFullscreen();
      } else {
        requestedFullscreen = true;
        await document.documentElement.requestFullscreen();
        if (disposed && document.fullscreenElement) await document.exitFullscreen();
      }
    } catch {
      requestedFullscreen = Boolean(document.fullscreenElement);
      leaveFullscreenButton = false;
      $('.whiteboard-status').textContent = 'Modul fullscreen nu este disponibil aici.';
    }
  }, options);
  document.addEventListener('fullscreenchange', () => {
    const enabled = Boolean(document.fullscreenElement);
    control('fullscreen').setAttribute('aria-pressed', String(enabled));
    control('fullscreen').textContent = enabled ? '⛶ Ieși din fullscreen' : '⛶ Fullscreen';
    if (!enabled && requestedFullscreen && !leaveFullscreenButton) escape();
    if (!enabled) {
      requestedFullscreen = false;
      leaveFullscreenButton = false;
    }
    queueRedraw();
  }, options);

  function close({ restoreFocus = true } = {}) {
    if (disposed) return;
    disposed = true;
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    strokes.length = 0;
    active = undefined;
    canvas.remove();
    toolbar.remove();
    document.body.classList.remove('teaching-mode', 'teaching-split');
    toggle.setAttribute('aria-pressed', 'false');
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    if (restoreFocus && toggle.isConnected) toggle.focus({ preventScroll: true });
    onClose();
  }
  function escape() {
    if (tool !== 'pointer') chooseTool('pointer');
    else close();
  }
  control('exit').addEventListener('click', () => close(), options);
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable=false])')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      escape();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      undo();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || !simulator) return;
    const action = { ArrowLeft: 'back', ArrowRight: 'next', ' ': 'play' }[event.key];
    if (!action) return;
    const button = simulator.querySelector('[data-action=' + action + ']');
    if (button) {
      event.preventDefault();
      if (!button.disabled && (action !== 'play' || !event.repeat)) button.click();
    }
  }, options);

  const observer = new ResizeObserver(queueRedraw);
  observer.observe(workbench.closest('main'));
  observer.observe(toolbar);
  window.addEventListener('resize', queueRedraw, options);
  queueRedraw();
  $('[data-tool=pointer]').focus({ preventScroll: true });
  return close;
}
