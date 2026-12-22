(() => {
  const { anchor, format, place } = globalThis.WebTraceTimer;
  const styles = `
    .clock {
      box-sizing: border-box; width: 100%; height: 100%;
      display: grid; grid-template-columns: auto 1fr; align-items: center;
      padding: 10px 14px; border-radius: 12px;
      background: rgba(20, 28, 32, .86); color: white;
      box-shadow: inset 0 0 0 1px #ffffff20, 0 4px 16px #0002;
      backdrop-filter: blur(8px); font: 14px/1.3 system-ui, sans-serif;
      white-space: nowrap; user-select: none;
    }
    .clock span { color: #ffffffc7; }
    .clock > span:first-child { color: white; font-weight: 600; }
    .clock time { font: 22px/1.2 ui-monospace, monospace; text-align: right; }
    .clock time:first-of-type { font-weight: 700; }
    .opens { grid-column: 1 / -1; display: flex; justify-content: space-between; }
    .opens b { font-weight: 600; font-variant-numeric: tabular-nums; }
  `;

  function createClock(document, window) {
    const host = document.createElement("div");
    host.style.cssText = `all: initial !important; position: fixed !important;
      width: 180px !important; height: 112px !important; z-index: 2147483647 !important;
      direction: ltr !important; cursor: grab !important; touch-action: none !important;`;
    const root = host.attachShadow({ mode: "closed" });
    const sheet = new window.CSSStyleSheet();
    sheet.replaceSync(styles);
    root.adoptedStyleSheets = [sheet];
    const clock = document.createElement("div");
    clock.className = "clock";
    root.append(clock);

    function addMetric(parent, text, tag) {
      const label = document.createElement("span");
      label.textContent = text;
      const number = document.createElement(tag);
      parent.append(label, number);
      return number;
    }

    const today = addMetric(clock, "今日", "time");
    const visit = addMetric(clock, "本次", "time");
    const row = document.createElement("div");
    row.className = "opens";
    const opens = addMetric(row, "今日打开", "b");
    clock.append(row);
    return { host, card: clock, today, visit, opens };
  }

  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  function createView({ document, window, onSave }) {
    let clock = null;
    let saved = null;
    let drag = null;
    let saving = false;

    function box() {
      const { clientWidth, clientHeight } = document.documentElement;
      return {
        width: Math.min(clientWidth || window.innerWidth, window.innerWidth),
        height: Math.min(clientHeight || window.innerHeight, window.innerHeight),
        w: clock.host.offsetWidth, h: clock.host.offsetHeight,
      };
    }

    function move(position) {
      const { left, top } = place(position, box());
      clock.host.style.setProperty("left", `${left}px`, "important");
      clock.host.style.setProperty("top", `${top}px`, "important");
    }

    function startDrag(event) {
      if (drag || saving || !event.isTrusted || !event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      const { left, top } = clock.host.getBoundingClientRect();
      clock.host.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, x: event.clientX - left, y: event.clientY - top };
      clock.host.style.setProperty("cursor", "grabbing", "important");
    }

    function dragTo(event) {
      if (!event.isTrusted || drag?.id !== event.pointerId) return;
      event.stopPropagation();
      drag.position = anchor({ left: event.clientX - drag.x, top: event.clientY - drag.y }, box());
      move(drag.position);
    }

    function release() {
      if (!drag) return;
      const { id } = drag;
      drag = null;
      clock.host.style.setProperty("cursor", "grab", "important");
      if (clock.host.hasPointerCapture(id)) clock.host.releasePointerCapture(id);
    }

    async function finishDrag(event) {
      if (!event.isTrusted || drag?.id !== event.pointerId) return;
      const { position } = drag;
      release();
      if (event.type !== "pointerup" || !position) {
        move(saved);
        return;
      }
      const current = clock;
      saving = true;
      const ok = await onSave(position).catch(() => false);
      if (clock !== current) return;
      saving = false;
      if (ok) saved = position;
      move(saved);
    }

    function mountPoint() {
      const full = document.fullscreenElement;
      // Replaced media elements cannot render our descendants.
      return full && !["VIDEO", "IFRAME", "IMG", "CANVAS", "OBJECT", "EMBED"].includes(full.tagName)
        ? full : document.documentElement;
    }

    function layout() {
      release();
      const parent = mountPoint();
      if (clock.host.parentNode !== parent) parent.append(clock.host);
      move(saved);
    }

    const pointerHandlers = {
      pointerdown: startDrag, pointermove: dragTo, pointerup: finishDrag,
      pointercancel: finishDrag, lostpointercapture: finishDrag,
    };

    function mount() {
      clock = createClock(document, window);
      for (const [type, listener] of Object.entries(pointerHandlers)) {
        clock.host.addEventListener(type, listener);
      }
      window.addEventListener("resize", layout);
      document.addEventListener("fullscreenchange", layout);
      layout();
    }

    return {
      render({ todayMs, visitMs, todayOpenCount }, position) {
        if (!clock) {
          saved = position;
          mount();
        } else if (!drag && !saving && (position !== saved || clock.host.parentNode !== mountPoint())) {
          saved = position;
          layout();
        }
        setText(clock.today, format(todayMs));
        setText(clock.visit, format(visitMs));
        setText(clock.opens, `${todayOpenCount} 次`);
      },
      remove() {
        if (!clock) return;
        release();
        window.removeEventListener("resize", layout);
        document.removeEventListener("fullscreenchange", layout);
        for (const [type, listener] of Object.entries(pointerHandlers)) {
          clock.host.removeEventListener(type, listener);
        }
        clock.card.remove();
        clock.host.remove();
        clock = null;
        saving = false;
      },
    };
  }

  globalThis.WebTraceTimer.createView = createView;
})();
