(() => {
  const { confirmationMs, project, createView } = globalThis.WebTraceTimer;
  const pageKey = crypto.getRandomValues(new Uint32Array(4)).join("-");
  const view = createView({ document, window, onSave: savePosition });
  let visible = null;
  let heartbeat = null;
  let display = null;
  let snapshot = null;
  let requestId = 0;
  let generation = 0;
  let positionVersion = 0;

  function clearDisplay() {
    generation++;
    snapshot = null;
    if (display !== null) clearInterval(display);
    display = null;
    view.remove();
  }

  async function send(message) {
    try {
      return await chrome.runtime.sendMessage({ ...message, pageKey });
    } catch {
      // Unloading pages and restarting workers can close the response channel.
      return null;
    }
  }

  async function savePosition(position) {
    const current = generation;
    const reply = await send({ type: "WEBTRACE_TIMER_POSITION_SET", position });
    if (generation !== current || !snapshot || !reply?.ok || reply.data !== true) return false;
    positionVersion++;
    snapshot.position = position;
    return true;
  }

  function render() {
    if (snapshot) view.render(project(snapshot, Date.now()), snapshot.position);
  }

  async function refresh(message) {
    if (!visible || document.hidden) return;
    const id = ++requestId;
    const version = positionVersion;
    const reply = await send(message);
    if (id !== requestId || !visible || !reply?.ok) return;
    if (reply.data === null) {
      clearDisplay();
      return;
    }
    // Ignore only the stale position, not a newer time confirmation or deletion.
    const position = version === positionVersion ? reply.data.position : snapshot?.position;
    snapshot = { ...reply.data, position };
    render();
    if (display === null) display = setInterval(render, 1000);
  }

  function confirm() {
    return refresh({ type: "WEBTRACE_PAGE_VISIBILITY", visible: true });
  }

  function setVisible(next) {
    if (visible === next) return;
    visible = next;
    if (visible) {
      void confirm();
      heartbeat = setInterval(confirm, confirmationMs);
    } else {
      requestId++;
      if (heartbeat !== null) clearInterval(heartbeat);
      heartbeat = null;
      clearDisplay();
      void send({ type: "WEBTRACE_PAGE_VISIBILITY", visible: false });
    }
  }

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id || sender.tab) return false;
    if (message?.type === "WEBTRACE_TIMER_PROBE") {
      respond({ pageKey });
    } else if (message?.type === "WEBTRACE_TIMER_INVALIDATE") {
      if (snapshot?.running) {
        const at = Date.now();
        snapshot = { ...snapshot, ...project(snapshot, at), at, running: false };
      }
      void refresh({ type: "WEBTRACE_TIMER_READ" });
    }
    return false;
  });

  document.addEventListener("visibilitychange", () => setVisible(!document.hidden));
  document.addEventListener("fullscreenchange", () => {
    if (snapshot && !document.fullscreenElement) void refresh({ type: "WEBTRACE_TIMER_READ" });
  });
  window.addEventListener("pagehide", () => setVisible(false));
  window.addEventListener("pageshow", event => {
    if (event.persisted) setVisible(!document.hidden);
  });
  setVisible(!document.hidden);
})();
