import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { CaseRecord, FamilyLink, Person } from '../types/case';
import { ANIMAL_SPECIES_META, ECO_CATEGORY_META, EMOTIONAL_RELATION_META } from './constants';
import { buildCasePortraitsMap } from '../village/portraitRenderer';
import { EMOTIONAL_DIALOGUES } from '../village/dialogues';

const GENO_W = 960;
const GENO_H = 620;
const NODE_R = 26;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function quadPoint(
  sx: number,
  sy: number,
  cx: number,
  cy: number,
  ex: number,
  ey: number,
  u: number
) {
  const inv = 1 - u;
  return {
    x: inv * inv * sx + 2 * inv * u * cx + u * u * ex,
    y: inv * inv * sy + 2 * inv * u * cy + u * u * ey,
  };
}

function getCurvedGeometry(
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  curveOffset: number,
  parallelOffset: number
) {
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

  return {
    sx,
    sy,
    cx,
    cy,
    ex,
    ey,
    mid: quadPoint(sx, sy, cx, cy, ex, ey, 0.5),
    angle: Math.atan2(dy, dx),
  };
}

function drawCurvedLine(
  ctx: CanvasRenderingContext2D,
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  curveOffset: number,
  parallelOffset: number
) {
  const g = getCurvedGeometry(p1, p2, curveOffset, parallelOffset);
  ctx.beginPath();
  ctx.moveTo(g.sx, g.sy);
  ctx.quadraticCurveTo(g.cx, g.cy, g.ex, g.ey);
  ctx.stroke();
  return g;
}

function drawAnimatedZigzag(
  ctx: CanvasRenderingContext2D,
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  curveOffset: number,
  t: number
) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;
  const steps = Math.max(6, Math.floor(dist / 13));

  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const arch = 4 * u * (1 - u) * curveOffset;
    const baseX = p1.x + dx * u + nx * arch;
    const baseY = p1.y + dy * u + ny * arch;
    const crackle = 1 + Math.sin(t * 14 + i * 1.4) * 0.25;
    const zig = i === 0 || i === steps ? 0 : (i % 2 === 0 ? 6.5 : -6.5) * crackle;
    const px = baseX + nx * zig;
    const py = baseY + ny * zig;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

export interface AnimatedGenogramOpts {
  show3DPortraits?: boolean;
  showEmotionalLines?: boolean;
}

/**
 * Render one frame of the living Animated Genogram onto any 2D Canvas (960x620 logical space).
 * Used for GIF export, WebM video export, and matches the interactive HTML viewer!
 */
export function renderAnimatedGenogramFrame(
  ctx: CanvasRenderingContext2D,
  caseData: CaseRecord,
  portraitImages: Map<string, HTMLImageElement>,
  t: number,
  opts: AnimatedGenogramOpts = {}
): void {
  const show3D = opts.show3DPortraits ?? true;
  const showEmotional = opts.showEmotionalLines ?? true;

  // 1. Cream dot-grid background
  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(0, 0, GENO_W, GENO_H);

  ctx.fillStyle = '#E4D8C4';
  for (let gx = 16; gx < GENO_W; gx += 24) {
    for (let gy = 16; gy < GENO_H; gy += 24) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.05, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Header metadata
  ctx.font = '800 16px Pretendard, "Malgun Gothic", sans-serif';
  ctx.fillStyle = '#4A3B2C';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`가계도 (Genogram) · ${caseData.title}`, 24, 30);

  ctx.font = '600 11px Pretendard, "Malgun Gothic", sans-serif';
  ctx.fillStyle = '#8C7A66';
  ctx.fillText(
    `사례번호: ${caseData.caseNumber} | 담당: ${caseData.workerName} | 수정일: ${caseData.updatedAt}`,
    24,
    48
  );

  const peopleMap = new Map<string, Person>();
  caseData.people.forEach((p) => peopleMap.set(p.id, p));

  // Precompute emotional mood flags per person for living reactions
  const hasConflictMap = new Set<string>();
  const hasCloseMap = new Set<string>();
  caseData.emotionalLinks.forEach((l) => {
    if (l.type === 'conflict') {
      hasConflictMap.add(l.sourceId);
      hasConflictMap.add(l.targetId);
    }
    if (l.type === 'very-close' || l.type === 'close') {
      hasCloseMap.add(l.sourceId);
      hasCloseMap.add(l.targetId);
    }
  });

  // 3. Household dotted enclosure (marching dashed outline)
  const householdMembers = caseData.people.filter((p) => p.livesInHousehold);
  if (householdMembers.length > 0) {
    const pad = 56;
    const minX = Math.min(...householdMembers.map((m) => m.x)) - pad;
    const maxX = Math.max(...householdMembers.map((m) => m.x)) + pad;
    const minY = Math.min(...householdMembers.map((m) => m.y)) - pad;
    const maxY = Math.max(...householdMembers.map((m) => m.y)) + pad + 16;
    const w = maxX - minX;
    const h = maxY - minY;
    const r = Math.min(36, w / 4, h / 4);

    ctx.save();
    drawRoundedRect(ctx, minX, minY, w, h, r);
    ctx.fillStyle = 'rgba(184, 232, 196, 0.17)';
    ctx.fill();
    ctx.strokeStyle = '#58A86C';
    ctx.lineWidth = 2.3;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -t * 14;
    ctx.stroke();
    ctx.setLineDash([]);

    // 동거가구 pill
    const pillX = Math.min(...householdMembers.map((m) => m.x)) - 44;
    const pillY = Math.min(...householdMembers.map((m) => m.y)) - 64;
    drawRoundedRect(ctx, pillX, pillY, 76, 22, 11);
    ctx.fillStyle = '#58A86C';
    ctx.fill();
    ctx.font = '700 10.5px Pretendard, "Malgun Gothic", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('동거가구', pillX + 38, pillY + 11.5);
    ctx.restore();
  }

  // 4. Structural Partner Links
  const partnerLinks = caseData.familyLinks.filter((l) => l.type === 'partner');
  const partnerLinkMap = new Map<string, FamilyLink>();
  partnerLinks.forEach((l) => partnerLinkMap.set(l.id, l));

  partnerLinks.forEach((link) => {
    const a = peopleMap.get(link.fromId);
    const b = peopleMap.get(link.toId);
    if (!a || !b) return;
    const dropY = Math.max(a.y, b.y) + NODE_R + 20;
    const midX = (a.x + b.x) / 2;
    const status = link.partnerStatus || 'married';

    ctx.save();
    ctx.strokeStyle = '#4A3B2C';
    ctx.lineWidth = 2.2;
    if (status === 'cohabiting') ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y + NODE_R);
    ctx.lineTo(a.x, dropY);
    ctx.lineTo(b.x, dropY);
    ctx.lineTo(b.x, b.y + NODE_R);
    ctx.stroke();
    ctx.setLineDash([]);

    if (status === 'separated' || status === 'divorced') {
      ctx.strokeStyle = '#D44D44';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(midX - 6, dropY + 9);
      ctx.lineTo(midX + 4, dropY - 9);
      if (status === 'divorced') {
        ctx.moveTo(midX + 2, dropY + 9);
        ctx.lineTo(midX + 12, dropY - 9);
      }
      ctx.stroke();
    }

    if (link.yearLabel) {
      ctx.font = '700 10.5px Pretendard, "Malgun Gothic", sans-serif';
      ctx.fillStyle = '#7D6B59';
      ctx.textAlign = 'center';
      ctx.fillText(link.yearLabel, midX, dropY - 11);
    }
    ctx.restore();
  });

  // 5. Structural Parent-Child Links
  caseData.familyLinks
    .filter((l) => l.type === 'parent-child')
    .forEach((link) => {
      const child = peopleMap.get(link.toId);
      if (!child) return;

      let origin: { x: number; y: number } | null = null;
      const pLink = partnerLinkMap.get(link.fromId);
      if (pLink) {
        const a = peopleMap.get(pLink.fromId);
        const b = peopleMap.get(pLink.toId);
        if (a && b) origin = { x: (a.x + b.x) / 2, y: Math.max(a.y, b.y) + NODE_R + 20 };
      } else {
        const single = peopleMap.get(link.fromId);
        if (single) origin = { x: single.x, y: single.y + NODE_R };
      }
      if (!origin) return;

      const childTopY = child.y - NODE_R;
      const midY = (origin.y + childTopY) / 2;

      ctx.save();
      ctx.strokeStyle = '#574738';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(origin.x, midY);
      ctx.lineTo(child.x, midY);
      ctx.lineTo(child.x, childTopY);
      ctx.stroke();
      ctx.restore();
    });

  // 6. Animated Emotional Relationship Lines
  if (showEmotional) {
    caseData.emotionalLinks.forEach((link, idx) => {
      const src = peopleMap.get(link.sourceId);
      const tgt = peopleMap.get(link.targetId);
      if (!src || !tgt) return;

      const meta = EMOTIONAL_RELATION_META[link.type];
      const curveOffset = (idx % 2 === 0 ? 1 : -1) * 34;

      ctx.save();
      ctx.strokeStyle = meta.color;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      let mid = { x: (src.x + tgt.x) / 2, y: (src.y + tgt.y) / 2 };

      if (link.type === 'conflict') {
        ctx.lineWidth = 2.4;
        drawAnimatedZigzag(ctx, src, tgt, curveOffset, t + idx);
        const base = getCurvedGeometry(src, tgt, curveOffset, 0);
        mid = base.mid;

        // Animated spark pulse at midpoint
        const sparkAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 7 + idx));
        ctx.globalAlpha = sparkAlpha;
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚡', mid.x, mid.y + Math.sin(t * 10) * 3);
        ctx.globalAlpha = 1;
      } else if (link.type === 'very-close' || link.type === 'close') {
        const offs = link.type === 'very-close' ? [-4.5, 0, 4.5] : [-3, 3];
        ctx.lineWidth = 1.95;
        let geom: ReturnType<typeof drawCurvedLine> | null = null;
        offs.forEach((o) => {
          const g = drawCurvedLine(ctx, src, tgt, curveOffset, o);
          if (o === 0 || !geom) geom = g;
        });
        if (geom) {
          const g = geom as ReturnType<typeof drawCurvedLine>;
          mid = g.mid;
          // Gliding glowing energy beads along the curve!
          const count = link.type === 'very-close' ? 2 : 1;
          for (let k = 0; k < count; k++) {
            const u = ((t * 0.42 + idx * 0.23 + k * 0.5) % 1 + 1) % 1;
            const pt = quadPoint(g.sx, g.sy, g.cx, g.cy, g.ex, g.ey, u);
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 4.4, 0, Math.PI * 2);
            ctx.fillStyle = '#34D378';
            ctx.fill();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
          // Subtle floating heart near midpoint
          const hy = mid.y - 24 - Math.abs(Math.sin(t * 3 + idx)) * 6;
          ctx.font = '12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(link.type === 'very-close' ? '❤️' : '💚', mid.x, hy);
        }
      } else if (link.type === 'normal') {
        ctx.lineWidth = 2;
        mid = drawCurvedLine(ctx, src, tgt, curveOffset, 0).mid;
      } else if (link.type === 'distant') {
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = -t * 10;
        mid = drawCurvedLine(ctx, src, tgt, curveOffset, 0).mid;
        ctx.setLineDash([]);
      } else if (link.type === 'cutoff') {
        ctx.lineWidth = 2.2;
        const g = drawCurvedLine(ctx, src, tgt, curveOffset, 0);
        mid = g.mid;
        ctx.save();
        ctx.translate(g.mid.x, g.mid.y);
        ctx.rotate(g.angle);
        ctx.fillStyle = '#FFFDF8';
        ctx.fillRect(-7, -9, 14, 18);
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-6, -9);
        ctx.lineTo(-6, 9);
        ctx.moveTo(6, -9);
        ctx.lineTo(6, 9);
        ctx.stroke();
        ctx.restore();
      }

      // Label pill
      if (link.label) {
        const pillW = Math.max(54, link.label.length * 11.4);
        drawRoundedRect(ctx, mid.x - pillW / 2, mid.y - 21, pillW, 18, 9);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.font = '700 9.5px Pretendard, "Malgun Gothic", sans-serif';
        ctx.fillStyle = meta.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(link.label, mid.x, mid.y - 11.8);
      }
      ctx.restore();
    });
  }

  // 7. Person Nodes + Animated 3D Character Medallions
  caseData.people.forEach((person, pIdx) => {
    const strokeColor = person.isClient ? '#D96B27' : '#4A3B2C';

    ctx.save();
    ctx.translate(person.x, person.y);

    // Pulsing CT halo
    if (person.isClient) {
      const pulse = 1 + Math.sin(t * 3.5) * 0.08;
      ctx.save();
      ctx.scale(pulse, pulse);
      ctx.beginPath();
      ctx.arc(0, 0, NODE_R + 9, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(245, 158, 11, ${0.35 + Math.sin(t * 3.5) * 0.25})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }

    // Standard Geometric Symbol
    ctx.fillStyle = person.isDeceased ? '#F3EFE8' : '#FFFFFF';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = person.isClient ? 2.8 : 2.3;

    if (person.gender === 'male') {
      drawRoundedRect(ctx, -NODE_R, -NODE_R, NODE_R * 2, NODE_R * 2, 4);
      ctx.fill();
      ctx.stroke();
      if (person.isClient) {
        drawRoundedRect(ctx, -NODE_R + 5, -NODE_R + 5, (NODE_R - 5) * 2, (NODE_R - 5) * 2, 2);
        ctx.lineWidth = 1.7;
        ctx.stroke();
      }
    } else if (person.gender === 'female') {
      ctx.beginPath();
      ctx.arc(0, 0, NODE_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (person.isClient) {
        ctx.beginPath();
        ctx.arc(0, 0, NODE_R - 5, 0, Math.PI * 2);
        ctx.lineWidth = 1.7;
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -NODE_R - 2);
      ctx.lineTo(NODE_R + 2, 0);
      ctx.lineTo(0, NODE_R + 2);
      ctx.lineTo(-NODE_R - 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (person.isClient) {
        ctx.beginPath();
        ctx.moveTo(0, -NODE_R + 4);
        ctx.lineTo(NODE_R - 4, 0);
        ctx.lineTo(0, NODE_R - 4);
        ctx.lineTo(-NODE_R + 4, 0);
        ctx.closePath();
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Deceased X mark
    if (person.isDeceased) {
      ctx.strokeStyle = 'rgba(122, 110, 101, 0.8)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-17, -17);
      ctx.lineTo(17, 17);
      ctx.moveTo(17, -17);
      ctx.lineTo(-17, 17);
      ctx.stroke();
    }

    // Age inside symbol
    if (person.age !== undefined) {
      ctx.font = '800 13.5px Pretendard, "Malgun Gothic", sans-serif';
      ctx.fillStyle = person.isDeceased ? '#7A6E65' : '#3E3024';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(person.age), 0, 1);
    }

    // CT pill badge
    if (person.isClient) {
      drawRoundedRect(ctx, -32, -32, 26, 16, 8);
      ctx.fillStyle = '#E07A2F';
      ctx.fill();
      ctx.font = '800 9.5px Pretendard, "Malgun Gothic", sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CT', -19, -23.5);
    }

    // Animated 3D Character Portrait Medallion!
    if (show3D) {
      const isConflict = hasConflictMap.has(person.id) && !hasCloseMap.has(person.id);
      const bobY = person.isDeceased
        ? Math.sin(t * 2.2 + pIdx) * 4.2
        : -Math.abs(Math.sin(t * 3.14 + pIdx * 0.9)) * 4.6;
      const shakeX = isConflict ? Math.sin(t * 22 + pIdx) * 1.8 : 0;
      const tilt = Math.sin(t * 3.14 + pIdx * 0.9) * 0.08;

      ctx.save();
      ctx.translate(25 + shakeX, -23 + bobY);
      ctx.rotate(tilt);

      // Medallion circle
      ctx.beginPath();
      ctx.arc(0, 0, 18.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFDF7';
      ctx.fill();
      ctx.strokeStyle = person.isClient ? '#E07A2F' : person.isDeceased ? '#E5C454' : '#58B970';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      const img = portraitImages.get(person.id);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, 16.5, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, -18, -18, 36, 36);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fillStyle = person.furColor;
        ctx.fill();
        ctx.font = '15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ANIMAL_SPECIES_META[person.species].emoji, 0, 1);
      }
      ctx.restore();
    }

    // Name & Role caption
    ctx.font = '800 12.5px Pretendard, "Malgun Gothic", sans-serif';
    ctx.fillStyle = '#3E3024';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(person.name, 0, NODE_R + 16);

    ctx.font = '600 10.5px Pretendard, "Malgun Gothic", sans-serif';
    ctx.fillStyle = '#7D6B59';
    const roleText = `${person.role}${person.isDeceased && person.deathYear ? ` (故 ${person.deathYear})` : ''}`;
    ctx.fillText(roleText, 0, NODE_R + 30);

    ctx.restore();
  });

  // 8. Built-in Standard Legend (bottom-right)
  ctx.save();
  ctx.translate(708, 494);
  drawRoundedRect(ctx, 0, 0, 236, 112, 12);
  ctx.fillStyle = 'rgba(255, 253, 248, 0.95)';
  ctx.fill();
  ctx.strokeStyle = '#E2D3B8';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.font = '800 10.5px Pretendard, "Malgun Gothic", sans-serif';
  ctx.fillStyle = '#5C4936';
  ctx.textAlign = 'left';
  ctx.fillText('표준 가계도 범례', 12, 19);

  ctx.font = '600 9.5px Pretendard, "Malgun Gothic", sans-serif';
  ctx.fillStyle = '#6D5C4B';
  // Male
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#4A3B2C';
  ctx.lineWidth = 1.5;
  ctx.fillRect(12, 28, 11, 11);
  ctx.strokeRect(12, 28, 11, 11);
  ctx.fillStyle = '#6D5C4B';
  ctx.fillText('남성', 28, 37);
  // Female
  ctx.beginPath();
  ctx.arc(72, 33.5, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6D5C4B';
  ctx.fillText('여성', 83, 37);
  // CT
  ctx.strokeStyle = '#D96B27';
  ctx.beginPath();
  ctx.arc(123, 33.5, 5.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(123, 33.5, 3.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillText('클라이언트(CT)', 134, 37);

  // Close
  ctx.strokeStyle = '#34B368';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(12, 56);
  ctx.lineTo(36, 56);
  ctx.moveTo(12, 60);
  ctx.lineTo(36, 60);
  ctx.stroke();
  ctx.fillText('친밀(이중선)', 42, 61);

  // Conflict
  ctx.strokeStyle = '#E04F45';
  ctx.beginPath();
  ctx.moveTo(118, 58);
  ctx.lineTo(122, 54);
  ctx.lineTo(126, 62);
  ctx.lineTo(130, 54);
  ctx.lineTo(134, 62);
  ctx.lineTo(138, 58);
  ctx.stroke();
  ctx.fillText('갈등/긴장', 144, 61);

  // Distant
  ctx.strokeStyle = '#8D847A';
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(12, 79);
  ctx.lineTo(36, 79);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillText('소원/원거리', 42, 82);

  // Cutoff
  ctx.strokeStyle = '#6C4B4B';
  ctx.beginPath();
  ctx.moveTo(118, 79);
  ctx.lineTo(125, 79);
  ctx.moveTo(125, 74);
  ctx.lineTo(125, 84);
  ctx.moveTo(131, 74);
  ctx.lineTo(131, 84);
  ctx.moveTo(131, 79);
  ctx.lineTo(138, 79);
  ctx.stroke();
  ctx.fillText('단절', 144, 82);

  // Household
  drawRoundedRect(ctx, 12, 92, 24, 10, 4);
  ctx.fillStyle = 'rgba(184, 232, 196, 0.25)';
  ctx.fill();
  ctx.strokeStyle = '#58A86C';
  ctx.setLineDash([3, 2]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#6D5C4B';
  ctx.fillText('동거가구', 42, 100);
  ctx.fillText('✕ 사망   / 별거   // 이혼', 118, 100);
  ctx.restore();
}

async function loadPortraitImages(people: Person[]): Promise<Map<string, HTMLImageElement>> {
  const urls = buildCasePortraitsMap(people);
  const map = new Map<string, HTMLImageElement>();
  await Promise.all(
    Object.entries(urls).map(
      ([id, url]) =>
        new Promise<void>((resolve) => {
          if (!url) {
            resolve();
            return;
          }
          const img = new Image();
          img.onload = () => {
            map.set(id, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        })
    )
  );
  return map;
}

/**
 * 1. Export Animated Genogram as a seamless looping GIF (.gif)
 * Works in PowerPoint, HWP, KakaoTalk, Notion, Blogs!
 */
export async function exportAnimatedGenogramGif(
  caseData: CaseRecord,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  onProgress?.(5);
  const portraits = await loadPortraitImages(caseData.people);

  const scale = 0.8; // Crisp 768 x 496 GIF (fast & ideal size for PPT/KakaoTalk!)
  const width = Math.round(GENO_W * scale);
  const height = Math.round(GENO_H * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

  const totalFrames = 30;
  const durationSec = 3.0; // Seamless 3-second loop at 10fps
  const delayMs = Math.round((durationSec / totalFrames) * 1000);
  const gif = GIFEncoder();
  let sharedPalette: number[][] | null = null;

  for (let i = 0; i < totalFrames; i++) {
    const t = (i / totalFrames) * durationSec;
    ctx.save();
    ctx.scale(scale, scale);
    renderAnimatedGenogramFrame(ctx, caseData, portraits, t, {
      show3DPortraits: true,
      showEmotionalLines: true,
    });
    ctx.restore();

    const imgData = ctx.getImageData(0, 0, width, height);
    if (!sharedPalette) {
      sharedPalette = quantize(imgData.data, 192);
    }
    const index = applyPalette(imgData.data, sharedPalette);
    gif.writeFrame(index, width, height, {
      palette: i === 0 ? sharedPalette : undefined,
      delay: delayMs,
      repeat: 0,
    });
    onProgress?.(10 + Math.round(((i + 1) / totalFrames) * 88));
    await new Promise((r) => setTimeout(r, 0));
  }

  gif.finish();
  onProgress?.(100);
  return new Blob([gif.bytes().slice()], { type: 'image/gif' });
}

/**
 * 2. Export Live 3D Village Canvas as a seamless Animated GIF (.gif)
 */
export async function exportLiveCanvasGif(
  sourceCanvas: HTMLCanvasElement,
  onProgress?: (pct: number) => void,
  durationSec = 3.0
): Promise<Blob> {
  const outW = 680;
  const outH = Math.round((sourceCanvas.height / Math.max(1, sourceCanvas.width)) * outW) || 425;
  const tmpCanvas = document.createElement('canvas');
  tmpCanvas.width = outW;
  tmpCanvas.height = outH;
  const ctx = tmpCanvas.getContext('2d', { willReadFrequently: true })!;

  const fps = 10;
  const totalFrames = Math.round(durationSec * fps);
  const delayMs = Math.round(1000 / fps);
  const gif = GIFEncoder();
  let sharedPalette: number[][] | null = null;

  for (let i = 0; i < totalFrames; i++) {
    ctx.drawImage(sourceCanvas, 0, 0, outW, outH);
    const imgData = ctx.getImageData(0, 0, outW, outH);
    if (!sharedPalette) {
      sharedPalette = quantize(imgData.data, 192);
    }
    const index = applyPalette(imgData.data, sharedPalette);
    gif.writeFrame(index, outW, outH, {
      palette: i === 0 ? sharedPalette : undefined,
      delay: delayMs,
      repeat: 0,
    });
    onProgress?.(Math.round(((i + 1) / totalFrames) * 98));
    await new Promise((r) => setTimeout(r, delayMs));
  }

  gif.finish();
  onProgress?.(100);
  return new Blob([gif.bytes().slice()], { type: 'image/gif' });
}

/**
 * 3. Export Animated Genogram as HD 30fps Video (.webm)
 */
export async function exportAnimatedGenogramWebm(
  caseData: CaseRecord,
  onProgress?: (pct: number) => void,
  durationSec = 6
): Promise<Blob> {
  onProgress?.(4);
  const portraits = await loadPortraitImages(caseData.people);

  const scale = 1.3333; // 1280 x 826 crisp HD
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(GENO_W * scale);
  canvas.height = Math.round(GENO_H * scale);
  const ctx = canvas.getContext('2d')!;

  const stream = canvas.captureStream(30);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 });
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  return new Promise<Blob>((resolve, reject) => {
    recorder.onerror = (err) => reject(err);
    recorder.onstop = () => {
      onProgress?.(100);
      resolve(new Blob(chunks, { type: 'video/webm' }));
    };

    recorder.start(120);
    const startMs = performance.now();
    const totalMs = durationSec * 1000;

    const tick = (now: number) => {
      const elapsedMs = now - startMs;
      const t = elapsedMs / 1000;

      ctx.save();
      ctx.scale(scale, scale);
      renderAnimatedGenogramFrame(ctx, caseData, portraits, t, {
        show3DPortraits: true,
        showEmotionalLines: true,
      });
      ctx.restore();

      onProgress?.(Math.min(98, 5 + Math.round((elapsedMs / totalMs) * 93)));

      if (elapsedMs < totalMs) {
        requestAnimationFrame(tick);
      } else {
        recorder.stop();
      }
    };

    requestAnimationFrame(tick);
  });
}

/**
 * 4. Record Live 3D Village Canvas directly to HD Video (.webm)
 */
export async function exportLiveCanvasWebm(
  sourceCanvas: HTMLCanvasElement,
  onProgress?: (pct: number) => void,
  durationSec = 6
): Promise<Blob> {
  const stream = sourceCanvas.captureStream(30);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5_000_000 });
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  return new Promise<Blob>((resolve, reject) => {
    recorder.onerror = (err) => reject(err);
    recorder.onstop = () => {
      onProgress?.(100);
      resolve(new Blob(chunks, { type: 'video/webm' }));
    };

    recorder.start(150);
    const startMs = performance.now();
    const totalMs = durationSec * 1000;

    const interval = window.setInterval(() => {
      const elapsed = performance.now() - startMs;
      onProgress?.(Math.min(98, Math.round((elapsed / totalMs) * 98)));
      if (elapsed >= totalMs) {
        window.clearInterval(interval);
        recorder.stop();
      }
    }, 100);
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeJsonForScript(obj: unknown): string {
  return JSON.stringify(obj).replace(/<\/script/gi, '<\\/script');
}

/**
 * 5. Build a 100% offline, standalone Interactive Animated Genogram + 3D Character Village HTML file!
 * Opens directly in any browser without internet or installation.
 */
export function buildInteractiveAnimatedHtml(caseData: CaseRecord): string {
  const portraits = buildCasePortraitsMap(caseData.people);
  const payload = {
    caseData,
    portraits,
    speciesMeta: ANIMAL_SPECIES_META,
    emotionalMeta: EMOTIONAL_RELATION_META,
    ecoCategoryMeta: ECO_CATEGORY_META,
    dialogues: EMOTIONAL_DIALOGUES,
  };

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>🌿 마음숲 움직이는 가계도 · ${escapeHtml(caseData.title)}</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: 'Pretendard', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif;
    background: #FFF9EC;
    color: #4A3B2C;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 20px;
    background: #FFFDF7;
    border-bottom: 2px solid #E6D7BD;
    box-shadow: 0 2px 10px rgba(92,61,34,0.06);
  }
  .brand { display: flex; align-items: center; gap: 10px; }
  .brand-badge {
    width: 38px; height: 38px; border-radius: 14px;
    background: linear-gradient(135deg, #62C379, #3B9A53);
    display: flex; align-items: center; justify-content: center;
    font-size: 20px; box-shadow: 0 2px 0 rgba(54,143,77,0.3);
  }
  .title { font-size: 16px; font-weight: 800; color: #3E2F20; }
  .subtitle { font-size: 11.5px; color: #8C7A66; margin-top: 2px; }
  .tabs {
    display: flex; gap: 6px; padding: 4px;
    background: #F4EAD5; border: 1px solid #E2D3B8; border-radius: 999px;
  }
  .tab-btn {
    border: none; cursor: pointer; padding: 7px 16px; border-radius: 999px;
    font-size: 12.5px; font-weight: 800; color: #7C6954; background: transparent;
    transition: all 0.15s ease;
  }
  .tab-btn.active {
    background: linear-gradient(90deg, #58B970, #3F9E57);
    color: #FFFFFF; box-shadow: 0 2px 0 rgba(54,143,77,0.28);
  }
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .pill {
    border: 1.5px solid #DFCFAF; background: #FFFFFF; color: #4A3B2C;
    border-radius: 999px; padding: 6px 13px; font-size: 12px; font-weight: 700;
    cursor: pointer; transition: background 0.15s;
  }
  .pill:hover { background: #FAF2E1; }
  .pill.on { background: #E9FBF0; border-color: #9AD8B1; color: #24663B; }
  main {
    flex: 1; display: grid; grid-template-columns: 1fr 310px; gap: 14px;
    padding: 14px 18px 18px; max-width: 1460px; width: 100%; margin: 0 auto;
  }
  @media (max-width: 980px) {
    main { grid-template-columns: 1fr; }
  }
  .stage-card {
    background: #FFFDF8; border: 2px solid #E4D5BA; border-radius: 20px;
    box-shadow: 0 4px 0 rgba(92,61,34,0.1), 0 10px 24px rgba(92,61,34,0.06);
    overflow: hidden; display: flex; flex-direction: column; position: relative;
  }
  canvas { width: 100%; height: auto; display: block; cursor: pointer; }
  .hint-bar {
    padding: 8px 14px; background: #FAF2E1; border-top: 1px solid #E7D9BE;
    font-size: 11.5px; color: #7C6853; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px;
  }
  .side-card {
    background: #FFFDF7; border: 2px solid #E4D5BA; border-radius: 20px;
    padding: 16px; display: flex; flex-direction: column; gap: 12px;
    box-shadow: 0 4px 0 rgba(92,61,34,0.08);
  }
  .section-title { font-size: 13px; font-weight: 800; color: #4A3B2C; margin: 0 0 6px; }
  .summary-box {
    background: #FAF4E8; border: 1px solid #E8DBC2; border-radius: 14px;
    padding: 12px; font-size: 12px; line-height: 1.55; color: #5C4936;
  }
  .person-detail {
    background: #F2FAF3; border: 1.5px solid #CBE7D0; border-radius: 16px;
    padding: 12px; display: flex; flex-direction: column; gap: 8px;
  }
  .person-head { display: flex; align-items: center; gap: 10px; }
  .avatar-3d {
    width: 58px; height: 58px; border-radius: 16px;
    background: #E8F6FA; border: 2px solid #FFFFFF; object-fit: contain;
    box-shadow: 0 2px 6px rgba(0,0,0,0.08);
  }
  .roster { display: flex; flex-direction: column; gap: 6px; max-height: 290px; overflow-y: auto; }
  .roster-item {
    display: flex; align-items: center; gap: 8px; padding: 7px 10px;
    border-radius: 12px; border: 1.5px solid #EAE0CF; background: #FFFFFF;
    cursor: pointer; font-size: 12px; font-weight: 700; transition: border-color 0.15s;
  }
  .roster-item:hover, .roster-item.selected { border-color: #58B970; background: #F2FAF3; }
  .roster-thumb { width: 30px; height: 30px; border-radius: 999px; background: #EAF6FA; object-fit: contain; }
  .badge {
    font-size: 10px; padding: 2px 7px; border-radius: 999px; font-weight: 800;
    background: #FFF2CC; color: #8A5A12; margin-left: auto;
  }
  .rel-chip {
    font-size: 11px; padding: 4px 8px; border-radius: 8px; background: #FFFFFF;
    border: 1px solid #E5D9C4; display: flex; justify-content: space-between;
  }
</style>
</head>
<body>
<header>
  <div class="brand">
    <div class="brand-badge">🌿</div>
    <div>
      <div class="title">마음숲 움직이는 가계도 · ${escapeHtml(caseData.title)}</div>
      <div class="subtitle">사례번호 ${escapeHtml(caseData.caseNumber)} · 담당 ${escapeHtml(caseData.workerName)} · 기준일 ${escapeHtml(caseData.updatedAt)}</div>
    </div>
  </div>
  <div class="tabs">
    <button id="tab-genogram" class="tab-btn active">📐 움직이는 가계도</button>
    <button id="tab-village" class="tab-btn">🌳 3D 캐릭터 관계 마을</button>
  </div>
  <div class="controls">
    <button id="btn-play" class="pill on">⏸ 움직임 재생 중</button>
    <button id="btn-3d" class="pill on">🐾 3D 캐릭터 표시</button>
    <button id="btn-gather" class="pill" style="display:none;">🌿 광장으로 모으기</button>
  </div>
</header>

<main>
  <section class="stage-card">
    <canvas id="stage" width="960" height="620"></canvas>
    <div class="hint-bar">
      <span id="hint-text">💡 가족 인물을 클릭하면 오른쪽에 상세 정보와 정서적 관계가 표시됩니다.</span>
      <span>🌿 오프라인 단독 실행 파일 (인터넷 불필요)</span>
    </div>
  </section>

  <aside class="side-card">
    <div>
      <h3 class="section-title">📋 사례 요약</h3>
      <div class="summary-box">${escapeHtml(caseData.summary || '사례 요약 내용이 없습니다.')}</div>
    </div>
    <div id="detail-box"></div>
    <div>
      <h3 class="section-title">👨‍👩‍👧‍👦 가족 구성원 (${caseData.people.length}명)</h3>
      <div id="roster" class="roster"></div>
    </div>
  </aside>
</main>

<script>
const DATA = ${safeJsonForScript(payload)};
const caseData = DATA.caseData;
const portraits = {};
Object.keys(DATA.portraits || {}).forEach((id) => {
  const img = new Image();
  img.src = DATA.portraits[id];
  portraits[id] = img;
});

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
let mode = 'genogram';
let playing = true;
let show3D = true;
let selectedId = (caseData.people.find(p => p.isClient) || caseData.people[0] || {}).id || null;
let time = 0;

// --- Village Autonomous Simulation State ---
const VW = 960, VH = 620, HX = 480, HY = 295;
const villagers = caseData.people.map((p, idx) => {
  const ang = (idx / Math.max(1, caseData.people.length)) * Math.PI * 2;
  const x = p.isDeceased ? HX : p.livesInHousehold ? HX + Math.cos(ang) * 75 : HX + Math.cos(ang) * 210;
  const y = p.isDeceased ? 120 : p.livesInHousehold ? HY + 70 + Math.sin(ang) * 35 : HY + Math.sin(ang) * 140;
  return {
    id: p.id, x, y, homeX: x, homeY: y, tx: x, ty: y,
    phase: Math.random() * 6, timer: 1 + Math.random() * 2,
    speech: '', speechTimer: 0, emote: '', emoteTimer: 0, shake: 0
  };
});
const buildings = (caseData.ecoSystems || []).map((sys, idx) => {
  const ang = -Math.PI / 2 + (idx / Math.max(1, caseData.ecoSystems.length)) * Math.PI * 2;
  return {
    id: sys.id, name: sys.name, category: sys.category,
    x: HX + Math.cos(ang) * 315, y: HY + Math.sin(ang) * 195
  };
});
let draggedVillager = null;

function drawRR(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

function quadPt(sx, sy, cx, cy, ex, ey, u) {
  const i = 1 - u;
  return { x: i*i*sx + 2*i*u*cx + u*u*ex, y: i*i*sy + 2*i*u*cy + u*u*ey };
}

function drawCurved(p1, p2, curveOff, parOff) {
  const dx = p2.x - p1.x, dy = p2.y - p1.y, dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist, ny = dx / dist;
  const sx = p1.x + nx * parOff, sy = p1.y + ny * parOff;
  const ex = p2.x + nx * parOff, ey = p2.y + ny * parOff;
  const cx = (sx + ex) / 2 + nx * curveOff, cy = (sy + ey) / 2 + ny * curveOff;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(cx, cy, ex, ey); ctx.stroke();
  return { sx, sy, cx, cy, ex, ey, mid: quadPt(sx, sy, cx, cy, ex, ey, 0.5), angle: Math.atan2(dy, dx) };
}

function renderGenogram(t) {
  ctx.fillStyle = '#FFFDF8'; ctx.fillRect(0, 0, 960, 620);
  ctx.fillStyle = '#E4D8C4';
  for (let gx = 16; gx < 960; gx += 24) for (let gy = 16; gy < 620; gy += 24) {
    ctx.beginPath(); ctx.arc(gx, gy, 1.05, 0, Math.PI * 2); ctx.fill();
  }
  ctx.font = '800 16px Pretendard, "Malgun Gothic", sans-serif'; ctx.fillStyle = '#4A3B2C'; ctx.textAlign = 'left';
  ctx.fillText('가계도 (Genogram) · ' + caseData.title, 24, 30);
  ctx.font = '600 11px Pretendard, "Malgun Gothic", sans-serif'; ctx.fillStyle = '#8C7A66';
  ctx.fillText('사례번호: ' + caseData.caseNumber + ' | 담당: ' + caseData.workerName + ' | 수정일: ' + caseData.updatedAt, 24, 48);

  const pMap = new Map(caseData.people.map(p => [p.id, p]));
  const household = caseData.people.filter(p => p.livesInHousehold);
  if (household.length > 0) {
    const pad = 56;
    const minX = Math.min(...household.map(m => m.x)) - pad;
    const maxX = Math.max(...household.map(m => m.x)) + pad;
    const minY = Math.min(...household.map(m => m.y)) - pad;
    const maxY = Math.max(...household.map(m => m.y)) + pad + 16;
    ctx.save();
    drawRR(minX, minY, maxX - minX, maxY - minY, Math.min(36, (maxX-minX)/4, (maxY-minY)/4));
    ctx.fillStyle = 'rgba(184,232,196,0.17)'; ctx.fill();
    ctx.strokeStyle = '#58A86C'; ctx.lineWidth = 2.3; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t * 14; ctx.stroke();
    ctx.setLineDash([]);
    const px = Math.min(...household.map(m => m.x)) - 44, py = Math.min(...household.map(m => m.y)) - 64;
    drawRR(px, py, 76, 22, 11); ctx.fillStyle = '#58A86C'; ctx.fill();
    ctx.font = '700 10.5px sans-serif'; ctx.fillStyle = '#FFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('동거가구', px + 38, py + 11.5);
    ctx.restore();
  }

  const pLinks = caseData.familyLinks.filter(l => l.type === 'partner');
  const pLinkMap = new Map(pLinks.map(l => [l.id, l]));
  pLinks.forEach(link => {
    const a = pMap.get(link.fromId), b = pMap.get(link.toId);
    if (!a || !b) return;
    const dropY = Math.max(a.y, b.y) + 46, midX = (a.x + b.x) / 2;
    ctx.save(); ctx.strokeStyle = '#4A3B2C'; ctx.lineWidth = 2.2;
    if (link.partnerStatus === 'cohabiting') ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y + 26); ctx.lineTo(a.x, dropY); ctx.lineTo(b.x, dropY); ctx.lineTo(b.x, b.y + 26); ctx.stroke();
    ctx.setLineDash([]);
    if (link.partnerStatus === 'separated' || link.partnerStatus === 'divorced') {
      ctx.strokeStyle = '#D44D44'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(midX - 6, dropY + 9); ctx.lineTo(midX + 4, dropY - 9);
      if (link.partnerStatus === 'divorced') { ctx.moveTo(midX + 2, dropY + 9); ctx.lineTo(midX + 12, dropY - 9); }
      ctx.stroke();
    }
    ctx.restore();
  });

  caseData.familyLinks.filter(l => l.type === 'parent-child').forEach(link => {
    const child = pMap.get(link.toId); if (!child) return;
    let origin = null;
    const pl = pLinkMap.get(link.fromId);
    if (pl) {
      const a = pMap.get(pl.fromId), b = pMap.get(pl.toId);
      if (a && b) origin = { x: (a.x + b.x)/2, y: Math.max(a.y, b.y) + 46 };
    } else {
      const sp = pMap.get(link.fromId);
      if (sp) origin = { x: sp.x, y: sp.y + 26 };
    }
    if (!origin) return;
    const midY = (origin.y + child.y - 26) / 2;
    ctx.save(); ctx.strokeStyle = '#574738'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(origin.x, origin.y); ctx.lineTo(origin.x, midY); ctx.lineTo(child.x, midY); ctx.lineTo(child.x, child.y - 26); ctx.stroke();
    ctx.restore();
  });

  caseData.emotionalLinks.forEach((link, idx) => {
    const src = pMap.get(link.sourceId), tgt = pMap.get(link.targetId);
    if (!src || !tgt) return;
    const meta = DATA.emotionalMeta[link.type] || { color: '#5C768D' };
    const curveOff = (idx % 2 === 0 ? 1 : -1) * 34;
    ctx.save(); ctx.strokeStyle = meta.color; ctx.lineWidth = 2.1;
    let mid = { x: (src.x + tgt.x)/2, y: (src.y + tgt.y)/2 };

    if (link.type === 'conflict') {
      const dx = tgt.x - src.x, dy = tgt.y - src.y, dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist, ny = dx / dist, steps = Math.max(6, Math.floor(dist / 13));
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps, arch = 4 * u * (1 - u) * curveOff;
        const zig = i === 0 || i === steps ? 0 : (i % 2 === 0 ? 6.5 : -6.5) * (1 + Math.sin(t * 14 + i) * 0.24);
        const px = src.x + dx * u + nx * (arch + zig), py = src.y + dy * u + ny * (arch + zig);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      mid = { x: (src.x + tgt.x)/2 + nx * curveOff * 0.5, y: (src.y + tgt.y)/2 + ny * curveOff * 0.5 };
      ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⚡', mid.x, mid.y + Math.sin(t * 10) * 3);
    } else if (link.type === 'very-close' || link.type === 'close') {
      const offs = link.type === 'very-close' ? [-4.5, 0, 4.5] : [-3, 3];
      let g = null;
      offs.forEach(o => { const r = drawCurved(src, tgt, curveOff, o); if (o === 0 || !g) g = r; });
      mid = g.mid;
      const u = ((t * 0.42 + idx * 0.25) % 1 + 1) % 1;
      const pt = quadPt(g.sx, g.sy, g.cx, g.cy, g.ex, g.ey, u);
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 4.4, 0, Math.PI * 2); ctx.fillStyle = '#34D378'; ctx.fill();
      ctx.strokeStyle = '#FFF'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(link.type === 'very-close' ? '❤️' : '💚', mid.x, mid.y - 24 - Math.abs(Math.sin(t * 3 + idx)) * 6);
    } else if (link.type === 'distant') {
      ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 10; mid = drawCurved(src, tgt, curveOff, 0).mid; ctx.setLineDash([]);
    } else if (link.type === 'cutoff') {
      const g = drawCurved(src, tgt, curveOff, 0); mid = g.mid;
      ctx.save(); ctx.translate(g.mid.x, g.mid.y); ctx.rotate(g.angle);
      ctx.fillStyle = '#FFFDF8'; ctx.fillRect(-7, -9, 14, 18);
      ctx.beginPath(); ctx.moveTo(-6, -9); ctx.lineTo(-6, 9); ctx.moveTo(6, -9); ctx.lineTo(6, 9); ctx.stroke();
      ctx.restore();
    } else {
      mid = drawCurved(src, tgt, curveOff, 0).mid;
    }

    if (link.label) {
      const pw = Math.max(54, link.label.length * 11.4);
      drawRR(mid.x - pw/2, mid.y - 21, pw, 18, 9); ctx.fillStyle = '#FFF'; ctx.fill();
      ctx.strokeStyle = meta.color; ctx.lineWidth = 1.25; ctx.stroke();
      ctx.font = '700 9.5px sans-serif'; ctx.fillStyle = meta.color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(link.label, mid.x, mid.y - 11.8);
    }
    ctx.restore();
  });

  caseData.people.forEach((p, idx) => {
    const isSel = p.id === selectedId;
    const stroke = isSel ? '#368F4D' : p.isClient ? '#D96B27' : '#4A3B2C';
    ctx.save(); ctx.translate(p.x, p.y);
    if (isSel || p.isClient) {
      ctx.beginPath(); ctx.arc(0, 0, 35 + Math.sin(t * 3.5) * 2.5, 0, Math.PI * 2);
      ctx.strokeStyle = isSel ? 'rgba(54,143,77,0.55)' : 'rgba(245,158,11,0.45)'; ctx.lineWidth = 2.2; ctx.stroke();
    }
    ctx.fillStyle = p.isDeceased ? '#F3EFE8' : '#FFFFFF'; ctx.strokeStyle = stroke; ctx.lineWidth = p.isClient ? 2.8 : 2.3;
    if (p.gender === 'male') {
      drawRR(-26, -26, 52, 52, 4); ctx.fill(); ctx.stroke();
      if (p.isClient) { drawRR(-21, -21, 42, 42, 2); ctx.lineWidth = 1.7; ctx.stroke(); }
    } else if (p.gender === 'female') {
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (p.isClient) { ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.lineWidth = 1.7; ctx.stroke(); }
    } else {
      ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(28, 0); ctx.lineTo(0, 28); ctx.lineTo(-28, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (p.isDeceased) {
      ctx.strokeStyle = 'rgba(122,110,101,0.8)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-17,-17); ctx.lineTo(17,17); ctx.moveTo(17,-17); ctx.lineTo(-17,17); ctx.stroke();
    }
    if (p.age !== undefined) {
      ctx.font = '800 13.5px sans-serif'; ctx.fillStyle = '#3E3024'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(p.age), 0, 1);
    }
    if (p.isClient) {
      drawRR(-32, -32, 26, 16, 8); ctx.fillStyle = '#E07A2F'; ctx.fill();
      ctx.font = '800 9.5px sans-serif'; ctx.fillStyle = '#FFF'; ctx.fillText('CT', -19, -23.5);
    }
    if (show3D) {
      const bob = -Math.abs(Math.sin(t * 3.2 + idx * 0.9)) * 4.5;
      ctx.save(); ctx.translate(25, -23 + bob); ctx.rotate(Math.sin(t * 3.2 + idx * 0.9) * 0.08);
      ctx.beginPath(); ctx.arc(0, 0, 18.5, 0, Math.PI * 2); ctx.fillStyle = '#FFFDF7'; ctx.fill();
      ctx.strokeStyle = p.isClient ? '#E07A2F' : '#58B970'; ctx.lineWidth = 2.4; ctx.stroke();
      const img = portraits[p.id];
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 16.5, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(img, -18, -18, 36, 36); ctx.restore();
      }
      ctx.restore();
    }
    ctx.font = '800 12.5px sans-serif'; ctx.fillStyle = '#3E3024'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(p.name, 0, 42);
    ctx.font = '600 10.5px sans-serif'; ctx.fillStyle = '#7D6B59';
    ctx.fillText(p.role, 0, 56);
    ctx.restore();
  });
}

function stepVillage(dt) {
  const pMap = new Map(caseData.people.map(p => [p.id, p]));
  villagers.forEach(v => {
    const p = pMap.get(v.id); if (!p) return;
    if (v.speechTimer > 0) v.speechTimer = Math.max(0, v.speechTimer - dt);
    if (v.emoteTimer > 0) v.emoteTimer = Math.max(0, v.emoteTimer - dt);
    if (v.shake > 0) v.shake = Math.max(0, v.shake - dt);
    if (draggedVillager === v) { v.phase += dt * 10; return; }
    if (p.isDeceased) {
      v.x = v.homeX + Math.sin(time * 0.8) * 18;
      v.y = v.homeY + Math.cos(time * 1.1) * 7;
      return;
    }
    // Proximity emotional interactions
    villagers.forEach(o => {
      if (o.id === v.id) return;
      const link = caseData.emotionalLinks.find(l => (l.sourceId === v.id && l.targetId === o.id) || (l.sourceId === o.id && l.targetId === v.id));
      if (!link) return;
      const dx = o.x - v.x, dy = o.y - v.y, d = Math.hypot(dx, dy);
      if (link.type === 'conflict' && d < 92 && v.shake <= 0) {
        v.shake = 1.6; v.emote = '⚡'; v.emoteTimer = 2;
        if (v.speechTimer <= 0) { v.speech = '서로 생각이 너무 달라... ⚡'; v.speechTimer = 2.6; }
        v.tx = Math.max(120, Math.min(840, v.x - (dx / (d || 1)) * 85));
        v.ty = Math.max(130, Math.min(520, v.y - (dy / (d || 1)) * 65));
      } else if ((link.type === 'very-close' || link.type === 'close') && d < 76 && v.emoteTimer <= 0 && Math.random() < dt * 1.5) {
        v.emote = link.type === 'very-close' ? '❤️' : '🎵'; v.emoteTimer = 2.2;
        if (v.speechTimer <= 0) {
          const bank = DATA.dialogues[link.type] || ['안녕! 반가워요 ♪'];
          v.speech = bank[Math.floor(Math.random() * bank.length)];
          v.speechTimer = 2.8;
        }
      } else if (link.type === 'cutoff' && d < 140 && d > 1) {
        v.tx = Math.max(120, Math.min(840, v.x - (dx / d) * 70));
        v.ty = Math.max(130, Math.min(520, v.y - (dy / d) * 60));
      }
    });
    v.timer -= dt;
    const dx = v.tx - v.x, dy = v.ty - v.y, dist = Math.hypot(dx, dy);
    if (dist > 6) {
      const spd = 48;
      v.x += (dx / dist) * spd * dt;
      v.y += (dy / dist) * spd * dt;
      v.phase += dt * 9;
    } else if (v.timer <= 0) {
      v.timer = 2.2 + Math.random() * 2.5;
      if (Math.random() < 0.35 && buildings.length > 0) {
        const b = buildings[Math.floor(Math.random() * buildings.length)];
        v.tx = b.x + (Math.random() - 0.5) * 30; v.ty = b.y + 34;
      } else {
        v.tx = Math.max(120, Math.min(840, v.homeX + (Math.random() - 0.5) * 180));
        v.ty = Math.max(130, Math.min(520, v.homeY + (Math.random() - 0.5) * 120));
      }
    }
  });
}

function renderVillage(t) {
  ctx.fillStyle = '#67C2DC'; ctx.fillRect(0, 0, VW, VH);
  drawRR(34, 28, VW - 68, VH - 56, 84); ctx.fillStyle = '#F4DFAA'; ctx.fill();
  drawRR(54, 46, VW - 108, VH - 92, 68); ctx.fillStyle = '#8AD07C'; ctx.fill();

  // Plaza & paths
  ctx.strokeStyle = '#EFE0BA'; ctx.lineWidth = 24; ctx.lineCap = 'round';
  buildings.forEach(b => {
    ctx.beginPath(); ctx.moveTo(HX, HY + 56); ctx.quadraticCurveTo((HX+b.x)/2, (HY+56+b.y)/2 + 12, b.x, b.y + 24); ctx.stroke();
  });
  ctx.fillStyle = '#EFE0BA'; ctx.beginPath(); ctx.ellipse(HX, HY + 58, 128, 72, 0, 0, Math.PI * 2); ctx.fill();

  // Cottage
  ctx.save(); ctx.translate(HX, HY - 8);
  drawRR(-44, -18, 88, 54, 10); ctx.fillStyle = '#FFF6E4'; ctx.fill(); ctx.strokeStyle = '#9C7B56'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-54, -14); ctx.lineTo(0, -56); ctx.lineTo(54, -14); ctx.closePath(); ctx.fillStyle = '#DF6D51'; ctx.fill(); ctx.stroke();
  ctx.font = '800 11px sans-serif'; ctx.fillStyle = '#5C3D22'; ctx.textAlign = 'center'; ctx.fillText('🏡 우리 가족 집', 0, -64);
  ctx.restore();

  // Eco buildings
  buildings.forEach(b => {
    const meta = DATA.ecoCategoryMeta[b.category] || { roofColor: '#58B970', emoji: '🏠' };
    ctx.save(); ctx.translate(b.x, b.y);
    drawRR(-30, -10, 60, 38, 8); ctx.fillStyle = '#FFF9EC'; ctx.fill(); ctx.strokeStyle = '#9C7B56'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-38, -8); ctx.lineTo(0, -34); ctx.lineTo(38, -8); ctx.closePath(); ctx.fillStyle = meta.roofColor; ctx.fill();
    ctx.font = '700 10.5px sans-serif'; ctx.fillStyle = '#3E2F20'; ctx.textAlign = 'center';
    ctx.fillText(meta.emoji + ' ' + b.name, 0, 44);
    ctx.restore();
  });

  // Ground emotional links
  const vMap = new Map(villagers.map(v => [v.id, v]));
  caseData.emotionalLinks.forEach(l => {
    const a = vMap.get(l.sourceId), b = vMap.get(l.targetId);
    if (!a || !b) return;
    const meta = DATA.emotionalMeta[l.type] || { color: '#58B970' };
    ctx.save(); ctx.strokeStyle = meta.color; ctx.globalAlpha = 0.65; ctx.lineWidth = l.type === 'very-close' ? 3.5 : 2.2;
    if (l.type === 'distant') ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.restore();
  });

  // Villagers sorted by Y with embedded 3D portraits!
  const pMap = new Map(caseData.people.map(p => [p.id, p]));
  [...villagers].sort((a, b) => a.y - b.y).forEach(v => {
    const p = pMap.get(v.id); if (!p) return;
    const hop = Math.abs(Math.sin(v.phase)) * 6;
    const shakeX = v.shake > 0 ? Math.sin(t * 36) * 4 : 0;
    ctx.save(); ctx.translate(v.x + shakeX, v.y - hop);
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(0, 16 + hop, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
    // 3D character portrait sprite
    const img = portraits[p.id];
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -34, -48, 68, 68);
    } else {
      ctx.beginPath(); ctx.arc(0, -14, 22, 0, Math.PI * 2); ctx.fillStyle = p.furColor; ctx.fill();
    }
    // Name pill
    drawRR(-44, 18, 88, 19, 9); ctx.fillStyle = p.id === selectedId ? '#E9FBF0' : 'rgba(255,253,247,0.94)'; ctx.fill();
    ctx.strokeStyle = p.id === selectedId ? '#368F4D' : p.isClient ? '#E07A2F' : '#DFCFAF'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.font = '800 10.5px sans-serif'; ctx.fillStyle = '#3E2F20'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText((p.isClient ? '🌿 ' : '') + p.name, 0, 27.5);
    if (v.emote && v.emoteTimer > 0) {
      ctx.font = '20px sans-serif'; ctx.fillText(v.emote, 26, -42);
    }
    if (v.speech && v.speechTimer > 0) {
      const sw = Math.min(210, Math.max(90, v.speech.length * 10.5 + 20));
      drawRR(-sw/2, -76, sw, 26, 12); ctx.fillStyle = '#FFFDF7'; ctx.fill(); ctx.strokeStyle = '#6D543B'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.font = '700 10.5px sans-serif'; ctx.fillStyle = '#3E2F20'; ctx.fillText(v.speech, 0, -63);
    }
    ctx.restore();
  });
}

function renderDetail() {
  const box = document.getElementById('detail-box');
  const p = caseData.people.find(x => x.id === selectedId);
  if (!p) { box.innerHTML = ''; return; }
  const rels = caseData.emotionalLinks.filter(l => l.sourceId === p.id || l.targetId === p.id);
  const relHtml = rels.map(l => {
    const otherId = l.sourceId === p.id ? l.targetId : l.sourceId;
    const other = caseData.people.find(x => x.id === otherId);
    const meta = DATA.emotionalMeta[l.type] || { shortLabel: l.type, color: '#555' };
    return '<div class="rel-chip"><span>' + (other ? other.name : '') + '</span><strong style="color:' + meta.color + '">' + (l.label || meta.shortLabel) + '</strong></div>';
  }).join('');
  box.innerHTML =
    '<div class="person-detail">' +
      '<div class="person-head">' +
        (DATA.portraits[p.id] ? '<img class="avatar-3d" src="' + DATA.portraits[p.id] + '" />' : '') +
        '<div><div style="font-size:14px;font-weight:800;">' + p.name + (p.isClient ? ' 🌿CT' : '') + '</div>' +
        '<div style="font-size:11.5px;color:#5B7D64;">' + p.role + (p.age !== undefined ? ' · ' + p.age + '세' : '') + (p.livesInHousehold ? ' · 동거가구' : '') + '</div></div>' +
      '</div>' +
      (p.notes ? '<div style="font-size:11.5px;line-height:1.45;color:#496F53;">' + p.notes + '</div>' : '') +
      (relHtml ? '<div style="display:flex;flex-direction:column;gap:4px;">' + relHtml + '</div>' : '') +
    '</div>';

  document.querySelectorAll('.roster-item').forEach(el => {
    el.classList.toggle('selected', el.dataset.id === selectedId);
  });
}

function buildRoster() {
  const r = document.getElementById('roster');
  r.innerHTML = caseData.people.map(p =>
    '<div class="roster-item" data-id="' + p.id + '">' +
      (DATA.portraits[p.id] ? '<img class="roster-thumb" src="' + DATA.portraits[p.id] + '" />' : '') +
      '<span>' + p.name + ' <small style="color:#8C7A66;">(' + p.role + ')</small></span>' +
      (p.isClient ? '<span class="badge">CT</span>' : '') +
    '</div>'
  ).join('');
  r.querySelectorAll('.roster-item').forEach(el => {
    el.addEventListener('click', () => { selectedId = el.dataset.id; renderDetail(); });
  });
}

// Mouse interaction
function getPt(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: ((e.clientX - rect.left) / rect.width) * 960, y: ((e.clientY - rect.top) / rect.height) * 620 };
}
canvas.addEventListener('mousedown', (e) => {
  const pt = getPt(e);
  if (mode === 'genogram') {
    const hit = caseData.people.find(p => Math.hypot(pt.x - p.x, pt.y - p.y) < 38);
    if (hit) { selectedId = hit.id; renderDetail(); }
  } else {
    const hit = [...villagers].sort((a,b) => b.y - a.y).find(v => Math.hypot(pt.x - v.x, pt.y - (v.y - 14)) < 36);
    if (hit) {
      draggedVillager = hit; selectedId = hit.id;
      const p = caseData.people.find(x => x.id === hit.id);
      hit.speech = '안녕! 나는 ' + (p ? p.name : '') + '이야 😊'; hit.speechTimer = 2.6; hit.emote = '❤️'; hit.emoteTimer = 2;
      renderDetail();
    }
  }
});
canvas.addEventListener('mousemove', (e) => {
  if (!draggedVillager) return;
  const pt = getPt(e);
  draggedVillager.x = Math.max(90, Math.min(870, pt.x));
  draggedVillager.y = Math.max(100, Math.min(540, pt.y));
  draggedVillager.tx = draggedVillager.x; draggedVillager.ty = draggedVillager.y;
});
window.addEventListener('mouseup', () => { draggedVillager = null; });

document.getElementById('tab-genogram').addEventListener('click', () => {
  mode = 'genogram';
  document.getElementById('tab-genogram').classList.add('active');
  document.getElementById('tab-village').classList.remove('active');
  document.getElementById('btn-3d').style.display = '';
  document.getElementById('btn-gather').style.display = 'none';
  document.getElementById('hint-text').textContent = '💡 가족 인물을 클릭하면 오른쪽에 상세 정보와 정서적 관계가 표시됩니다.';
});
document.getElementById('tab-village').addEventListener('click', () => {
  mode = 'village';
  document.getElementById('tab-village').classList.add('active');
  document.getElementById('tab-genogram').classList.remove('active');
  document.getElementById('btn-3d').style.display = 'none';
  document.getElementById('btn-gather').style.display = '';
  document.getElementById('hint-text').textContent = '💡 3D 캐릭터를 클릭해 인사하거나 드래그해서 다른 가족 옆에 놓아보세요!';
});
document.getElementById('btn-play').addEventListener('click', (e) => {
  playing = !playing;
  e.target.textContent = playing ? '⏸ 움직임 재생 중' : '▶ 일시정지됨';
  e.target.classList.toggle('on', playing);
});
document.getElementById('btn-3d').addEventListener('click', (e) => {
  show3D = !show3D;
  e.target.textContent = show3D ? '🐾 3D 캐릭터 표시' : '📐 표준 기호만';
  e.target.classList.toggle('on', show3D);
});
document.getElementById('btn-gather').addEventListener('click', () => {
  villagers.forEach((v, i) => {
    const a = (i / Math.max(1, villagers.length)) * Math.PI * 2;
    v.tx = HX + Math.cos(a) * 62; v.ty = HY + 72 + Math.sin(a) * 34;
    v.speech = '광장으로 모여라! 🌿'; v.speechTimer = 2.2;
  });
});

buildRoster();
renderDetail();

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (playing) {
    time += dt;
    if (mode === 'village') stepVillage(dt);
  }
  if (mode === 'genogram') renderGenogram(time);
  else renderVillage(time);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
</script>
</body>
</html>`;
}
