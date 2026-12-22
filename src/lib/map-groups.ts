// Use screen pixels so price tags stay readable at every zoom level.
export function groupPins(points: { x: number; y: number }[]) {
  const cells = new Map<string, number[]>();
  const groups: number[][] = [];
  points.forEach(({ x, y }, i) => {
    const col = Math.floor(x / 106);
    const row = Math.floor(y / 42);
    let nearest: number[] | undefined;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const group = cells.get([col + dx, row + dy].join(","));
        if (!group || (nearest && nearest[0] < group[0])) continue;
        const first = points[group[0]];
        if (Math.abs(x - first.x) < 106 && Math.abs(y - first.y) < 42)
          nearest = group;
      }
    }
    if (nearest) nearest.push(i);
    else {
      const group = [i];
      cells.set([col, row].join(","), group);
      groups.push(group);
    }
  });
  return groups;
}
