export interface Point {
  x: number;
  y: number;
}

/** Generate a crisp zigzag SVG path between two points (for conflict/stressful lines) */
export function buildZigzagPath(
  p1: Point,
  p2: Point,
  amplitude = 6,
  stepLength = 12,
  curveOffset = 0
): string {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return `M ${p1.x} ${p1.y}`;

  const nx = -dy / dist;
  const ny = dx / dist;
  const steps = Math.max(4, Math.floor(dist / stepLength));
  const points: string[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const arch = 4 * t * (1 - t) * curveOffset;
    const baseX = p1.x + dx * t + nx * arch;
    const baseY = p1.y + dy * t + ny * arch;
    const zig = i === 0 || i === steps ? 0 : i % 2 === 0 ? amplitude : -amplitude;
    const x = baseX + nx * zig;
    const y = baseY + ny * zig;
    points.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }

  return points.join(' ');
}

/** Generate a quadratic curved path with optional perpendicular parallel offset */
export function buildCurvedPath(
  p1: Point,
  p2: Point,
  curveOffset = 0,
  parallelOffset = 0
): { d: string; mid: Point; angle: number } {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;

  const sx = p1.x + nx * parallelOffset;
  const sy = p1.y + ny * parallelOffset;
  const ex = p2.x + nx * parallelOffset;
  const ey = p2.y + ny * parallelOffset;

  const cx = (sx + ex) / 2 + nx * curveOffset;
  const cy = (sy + ey) / 2 + ny * curveOffset;

  const midX = 0.25 * sx + 0.5 * cx + 0.25 * ex;
  const midY = 0.25 * sy + 0.5 * cy + 0.25 * ey;

  return {
    d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`,
    mid: { x: midX, y: midY },
    angle: Math.atan2(dy, dx),
  };
}

/** Compute a padded convex hull / rounded bounding loop around household members */
export function buildHouseholdOutline(points: Point[], pad = 54): string | null {
  if (points.length === 0) return null;
  if (points.length === 1) {
    const p = points[0];
    const r = pad;
    return `M ${p.x - r} ${p.y} A ${r} ${r} 0 1 0 ${p.x + r} ${p.y} A ${r} ${r} 0 1 0 ${p.x - r} ${p.y} Z`;
  }

  // Compute bounding box with generous padding for clean clinical look
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const x = minX - pad;
  const y = minY - pad;
  const w = maxX - minX + pad * 2;
  const h = maxY - minY + pad * 2 + 16;
  const r = Math.min(36, w / 4, h / 4);

  return [
    `M ${x + r} ${y}`,
    `H ${x + w - r}`,
    `Q ${x + w} ${y} ${x + w} ${y + r}`,
    `V ${y + h - r}`,
    `Q ${x + w} ${y + h} ${x + w - r} ${y + h}`,
    `H ${x + r}`,
    `Q ${x} ${y + h} ${x} ${y + h - r}`,
    `V ${y + r}`,
    `Q ${x} ${y} ${x + r} ${y}`,
    'Z',
  ].join(' ');
}
