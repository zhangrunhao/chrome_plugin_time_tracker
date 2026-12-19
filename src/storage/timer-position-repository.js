function validPosition(value) {
  return value != null && Object.keys(value).length === 4 &&
    ["left", "right"].includes(value.xEdge) && ["top", "bottom"].includes(value.yEdge) &&
    Number.isFinite(value.dx) && value.dx >= 0 && Number.isFinite(value.dy) && value.dy >= 0;
}

export function createTimerPositionRepository(area) {
  return {
    async get(siteId) {
      const key = `webtraceTimerPositionV1:${siteId}`;
      const position = (await area.get(key))[key];
      return validPosition(position) ? position : null;
    },

    async save(siteId, position) {
      if (!validPosition(position)) throw new TypeError("Invalid timer position");
      const { xEdge, yEdge, dx, dy } = position;
      await area.set({ [`webtraceTimerPositionV1:${siteId}`]: { xEdge, yEdge, dx, dy } });
    },
  };
}
