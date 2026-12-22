(() => {
  const clamp = (value, limit) => Math.max(0, Math.min(value, limit));
  const confirmationMs = 4_000;

  function project({ at, running, todayMs, visitMs, todayOpenCount }, now) {
    // A delayed or missing heartbeat must not turn into unlimited offline time.
    const elapsed = running ? clamp(now - at, confirmationMs) : 0;
    const midnight = new Date(Math.max(at, now)).setHours(0, 0, 0, 0);
    return {
      todayMs: at < midnight ? Math.max(0, at + elapsed - midnight) : todayMs + elapsed,
      visitMs: visitMs + elapsed,
      todayOpenCount: at < midnight ? 0 : todayOpenCount,
    };
  }

  function format(ms) {
    const seconds = Math.floor(ms / 1000);
    return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map(part => String(part).padStart(2, "0")).join(":");
  }

  function anchor({ left, top }, { width, height, w, h }) {
    const maxX = Math.max(0, width - w);
    const maxY = Math.max(0, height - h);
    const x = clamp(left, maxX);
    const y = clamp(top, maxY);
    return {
      xEdge: x <= maxX / 2 ? "left" : "right",
      yEdge: y <= maxY / 2 ? "top" : "bottom",
      dx: Math.min(x, maxX - x),
      dy: Math.min(y, maxY - y),
    };
  }

  function place(position, { width, height, w, h }) {
    const p = position ?? { xEdge: "right", yEdge: "top", dx: 16, dy: 80 };
    return {
      left: clamp(p.xEdge === "left" ? p.dx : width - w - p.dx, width - w),
      top: clamp(p.yEdge === "top" ? p.dy : height - h - p.dy, height - h),
    };
  }

  globalThis.WebTraceTimer = { confirmationMs, project, format, anchor, place };
})();
