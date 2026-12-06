import {
  CaseRecord,
  EcoCategory,
  EcoLink,
  EcoRelationType,
  EmotionalLink,
  Person,
} from '../types/case';
import {
  getEcoVisitLine,
  getPairDialogue,
  getPersonalGreeting,
  pickRandom,
} from './dialogues';
import { soundEngine } from '../utils/sound';

export const WORLD_W = 1200;
export const WORLD_H = 740;
export const HOUSE_X = 600;
export const HOUSE_Y = 355;

export type VillagerMood = 'happy' | 'neutral' | 'conflict' | 'sad' | 'memorial';

export interface VillagerAgent {
  personId: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  facing: number; // -1 left, 1 right
  walkPhase: number;
  bounceOffset: number;
  mood: VillagerMood;
  state: 'idle' | 'walk' | 'chat' | 'conflict' | 'visit' | 'memorial';
  stateTimer: number;
  partnerId?: string;
  visitSystemId?: string;
  speechText?: string;
  speechTimer: number;
  emote?: 'heart' | 'note' | 'sparkle' | 'lightning' | 'sweat' | 'dots' | 'gift';
  emoteTimer: number;
  shakeTimer: number;
  blinkTimer: number;
  isBlinking: boolean;
}

export interface BuildingSpot {
  systemId: string;
  name: string;
  category: EcoCategory;
  x: number;
  y: number;
  doorX: number;
  doorY: number;
  relationSummary: EcoRelationType;
}

export interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  kind: 'heart' | 'note' | 'sparkle' | 'lightning' | 'sweat' | 'orb-good' | 'orb-stress' | 'smoke' | 'firefly';
  color?: string;
  size: number;
}

export interface DecorTree {
  x: number;
  y: number;
  scale: number;
  fruitColor?: string;
  swayOffset: number;
}

export interface DecorFlower {
  x: number;
  y: number;
  color: string;
  swayOffset: number;
}

export interface VillageWorldState {
  villagers: VillagerAgent[];
  buildings: BuildingSpot[];
  particles: Particle[];
  trees: DecorTree[];
  flowers: DecorFlower[];
  time: number;
  nextParticleId: number;
  smokeTimer: number;
  orbTimer: number;
  draggedPersonId: string | null;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function buildDecor(): { trees: DecorTree[]; flowers: DecorFlower[] } {
  const treeCoords: Array<[number, number, number, string?]> = [
    [105, 115, 1.05, '#F26B63'],
    [185, 82, 0.9],
    [1030, 95, 1.05, '#F7A948'],
    [1105, 145, 0.92],
    [95, 610, 1.0, '#F599B2'],
    [168, 665, 0.88],
    [1060, 625, 1.02, '#F26B63'],
    [1125, 555, 0.85],
    [355, 92, 0.85],
    [845, 92, 0.88, '#F7C948'],
    [350, 655, 0.9],
    [860, 655, 0.92, '#F599B2'],
    [82, 355, 0.95],
    [1122, 350, 0.96, '#F7A948'],
  ];

  const trees: DecorTree[] = treeCoords.map(([x, y, scale, fruitColor], i) => ({
    x,
    y,
    scale,
    fruitColor,
    swayOffset: i * 0.9,
  }));

  const flowerPalette = ['#FFF176', '#FF8A80', '#F48FB1', '#FFFFFF', '#90CAF9', '#CE93D8'];
  const flowers: DecorFlower[] = [];
  // Deterministic cozy flower patches
  const patchCenters = [
    [475, 435],
    [725, 435],
    [520, 275],
    [680, 275],
    [255, 340],
    [945, 340],
    [460, 560],
    [740, 560],
    [290, 520],
    [910, 520],
  ];
  patchCenters.forEach(([cx, cy], pIdx) => {
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + pIdx * 0.5;
      const r = 14 + ((pIdx + k) % 3) * 9;
      flowers.push({
        x: cx + Math.cos(ang) * r,
        y: cy + Math.sin(ang) * r * 0.75,
        color: flowerPalette[(pIdx + k) % flowerPalette.length],
        swayOffset: pIdx * 0.7 + k,
      });
    }
  });

  return { trees, flowers };
}

export function computeBuildings(caseData: CaseRecord): BuildingSpot[] {
  const count = caseData.ecoSystems.length;
  return caseData.ecoSystems.map((sys, idx) => {
    // Map ecomap coordinates nicely onto the wide island perimeter
    const normX = (sys.x - 480) / 360;
    const normY = (sys.y - 310) / 235;
    let bx = HOUSE_X + normX * 395;
    let by = HOUSE_Y + normY * 240;

    // Keep clear of central cottage area
    const dx = bx - HOUSE_X;
    const dy = by - HOUSE_Y;
    const dist = Math.hypot(dx, dy);
    if (dist < 225) {
      const fallbackAngle = -Math.PI / 2 + (idx / Math.max(1, count)) * Math.PI * 2;
      bx = HOUSE_X + Math.cos(fallbackAngle) * 355;
      by = HOUSE_Y + Math.sin(fallbackAngle) * 225;
    }

    bx = clamp(bx, 155, WORLD_W - 155);
    by = clamp(by, 125, WORLD_H - 125);

    const links = caseData.ecoLinks.filter((l) => l.systemId === sys.id);
    let relationSummary: EcoRelationType = 'moderate';
    if (links.some((l) => l.relationType === 'stressful')) relationSummary = 'stressful';
    else if (links.some((l) => l.relationType === 'strong')) relationSummary = 'strong';
    else if (links.some((l) => l.relationType === 'cutoff')) relationSummary = 'cutoff';
    else if (links.some((l) => l.relationType === 'weak')) relationSummary = 'weak';

    return {
      systemId: sys.id,
      name: sys.name,
      category: sys.category,
      x: bx,
      y: by,
      doorX: bx,
      doorY: by + 44,
      relationSummary,
    };
  });
}

function getEmotionalLinkBetween(
  caseData: CaseRecord,
  aId: string,
  bId: string
): EmotionalLink | null {
  return (
    caseData.emotionalLinks.find(
      (l) =>
        (l.sourceId === aId && l.targetId === bId) || (l.sourceId === bId && l.targetId === aId)
    ) || null
  );
}

export function createInitialVillageWorld(
  caseData: CaseRecord,
  prevWorld?: VillageWorldState
): VillageWorldState {
  const decor = prevWorld
    ? { trees: prevWorld.trees, flowers: prevWorld.flowers }
    : buildDecor();

  const buildings = computeBuildings(caseData);
  const prevMap = new Map<string, VillagerAgent>();
  prevWorld?.villagers.forEach((v) => prevMap.set(v.personId, v));

  const livingHousehold = caseData.people.filter((p) => p.livesInHousehold && !p.isDeceased);
  const nonHousehold = caseData.people.filter((p) => !p.livesInHousehold && !p.isDeceased);
  const deceased = caseData.people.filter((p) => p.isDeceased);

  const villagers: VillagerAgent[] = caseData.people.map((person) => {
    const existing = prevMap.get(person.id);

    let homeX = HOUSE_X;
    let homeY = HOUSE_Y + 75;

    if (person.isDeceased) {
      const dIdx = deceased.findIndex((p) => p.id === person.id);
      // Serene memorial flower garden at top-center
      homeX = HOUSE_X - 75 + dIdx * 150;
      homeY = 148;
    } else if (person.livesInHousehold) {
      const hIdx = livingHousehold.findIndex((p) => p.id === person.id);
      const spread = Math.min(180, livingHousehold.length * 52);
      const offsetX =
        livingHousehold.length === 1
          ? 0
          : -spread / 2 + (hIdx / Math.max(1, livingHousehold.length - 1)) * spread;
      homeX = HOUSE_X + offsetX;
      homeY = HOUSE_Y + 78 + (hIdx % 2 === 0 ? 12 : -10);
    } else {
      const nIdx = nonHousehold.findIndex((p) => p.id === person.id);
      // Check if they have conflict/cutoff with household -> place further away
      const hasCutoff = caseData.emotionalLinks.some(
        (l) => (l.sourceId === person.id || l.targetId === person.id) && (l.type === 'cutoff' || l.type === 'distant')
      );
      const radiusX = hasCutoff ? 335 : 235;
      const radiusY = hasCutoff ? 205 : 145;
      const ang = 0.55 + (nIdx / Math.max(1, nonHousehold.length)) * Math.PI * 1.4;
      homeX = clamp(HOUSE_X + Math.cos(ang) * radiusX, 175, WORLD_W - 175);
      homeY = clamp(HOUSE_Y + Math.sin(ang) * radiusY, 170, WORLD_H - 125);
    }

    if (existing) {
      return {
        ...existing,
        homeX,
        homeY,
        mood: person.isDeceased ? 'memorial' : existing.mood === 'memorial' ? 'neutral' : existing.mood,
        state: person.isDeceased ? 'memorial' : existing.state === 'memorial' ? 'idle' : existing.state,
      };
    }

    return {
      personId: person.id,
      x: homeX,
      y: homeY,
      homeX,
      homeY,
      targetX: homeX,
      targetY: homeY,
      vx: 0,
      vy: 0,
      facing: 1,
      walkPhase: Math.random() * Math.PI * 2,
      bounceOffset: 0,
      mood: person.isDeceased ? 'memorial' : 'neutral',
      state: person.isDeceased ? 'memorial' : 'idle',
      stateTimer: 1 + Math.random() * 2.5,
      speechTimer: 0,
      emoteTimer: 0,
      shakeTimer: 0,
      blinkTimer: 1.5 + Math.random() * 3,
      isBlinking: false,
    };
  });

  return {
    villagers,
    buildings,
    particles: prevWorld?.particles || [],
    trees: decor.trees,
    flowers: decor.flowers,
    time: prevWorld?.time || 0,
    nextParticleId: prevWorld?.nextParticleId || 1,
    smokeTimer: 0,
    orbTimer: 0,
    draggedPersonId: null,
  };
}

export function spawnParticle(
  world: VillageWorldState,
  x: number,
  y: number,
  kind: Particle['kind'],
  opts?: Partial<Particle>
): void {
  if (world.particles.length > 140) return;
  world.particles.push({
    id: world.nextParticleId++,
    x,
    y,
    vx: opts?.vx ?? (Math.random() - 0.5) * 18,
    vy: opts?.vy ?? -22 - Math.random() * 18,
    life: 0,
    maxLife: opts?.maxLife ?? 1.4,
    kind,
    color: opts?.color,
    size: opts?.size ?? 1,
  });
}

export function triggerGatherAtSquare(world: VillageWorldState, caseData: CaseRecord): void {
  const living = world.villagers.filter((v) => {
    const p = caseData.people.find((pp) => pp.id === v.personId);
    return p && !p.isDeceased;
  });
  living.forEach((v, idx) => {
    const person = caseData.people.find((pp) => pp.id === v.personId);
    const angle = (idx / Math.max(1, living.length)) * Math.PI * 2;
    v.targetX = HOUSE_X + Math.cos(angle) * 86;
    v.targetY = HOUSE_Y + 95 + Math.sin(angle) * 48;
    v.state = 'walk';
    v.stateTimer = 4;
    if (person) {
      v.speechText = getPersonalGreeting(person, caseData);
      v.speechTimer = 3.2;
    }
  });
  soundEngine.playHeart();
}

export function triggerCharacterGreeting(
  world: VillageWorldState,
  person: Person,
  caseData: CaseRecord
): void {
  const v = world.villagers.find((a) => a.personId === person.id);
  if (!v) return;

  const pitch = person.age !== undefined && person.age <= 14 ? 580 : person.gender === 'female' ? 490 : 350;
  soundEngine.playChirp(pitch, 3);

  v.bounceOffset = 14;
  v.speechText = getPersonalGreeting(person, caseData);
  v.speechTimer = 3.8;

  if (person.isDeceased) {
    spawnParticle(world, v.x, v.y - 45, 'sparkle', { maxLife: 1.6 });
    return;
  }

  const rels = caseData.emotionalLinks.filter(
    (l) => l.sourceId === person.id || l.targetId === person.id
  );
  const hasConflict = rels.some((r) => r.type === 'conflict');
  const hasClose = rels.some((r) => r.type === 'very-close' || r.type === 'close');

  if (person.isClient) {
    v.mood = 'happy';
    spawnParticle(world, v.x, v.y - 46, 'heart');
  } else if (hasConflict && !hasClose) {
    v.mood = 'sad';
    spawnParticle(world, v.x, v.y - 44, 'sweat');
  } else {
    v.mood = 'happy';
    spawnParticle(world, v.x, v.y - 46, 'note');
  }
}

export function stepVillageWorld(
  world: VillageWorldState,
  caseData: CaseRecord,
  dt: number,
  isNight: boolean
): void {
  world.time += dt;

  // 1. Chimney smoke from central household cottage
  world.smokeTimer += dt;
  if (world.smokeTimer > 0.7) {
    world.smokeTimer = 0;
    spawnParticle(world, HOUSE_X + 42, HOUSE_Y - 78, 'smoke', {
      vx: 6 + Math.random() * 8,
      vy: -20 - Math.random() * 8,
      maxLife: 2.3,
      size: 0.9,
    });
  }

  // 2. Ambient fireflies at night
  if (isNight && Math.random() < dt * 2.4) {
    spawnParticle(
      world,
      140 + Math.random() * (WORLD_W - 280),
      130 + Math.random() * (WORLD_H - 220),
      'firefly',
      {
        vx: (Math.random() - 0.5) * 22,
        vy: (Math.random() - 0.5) * 16,
        maxLife: 3.2,
      }
    );
  }

  // 3. Ecomap Energy Flow Orbs moving between buildings and family/person
  world.orbTimer += dt;
  if (world.orbTimer > 1.25) {
    world.orbTimer = 0;
    caseData.ecoLinks.forEach((link: EcoLink) => {
      if (link.relationType === 'cutoff' || link.energyFlow === 'none') return;
      const b = world.buildings.find((bb) => bb.systemId === link.systemId);
      if (!b) return;

      let destX = HOUSE_X;
      let destY = HOUSE_Y + 30;
      if (link.targetType === 'person' && link.personId) {
        const targetAgent = world.villagers.find((v) => v.personId === link.personId);
        if (targetAgent) {
          destX = targetAgent.x;
          destY = targetAgent.y - 18;
        }
      }

      const isStress = link.relationType === 'stressful';
      const toFamily = link.energyFlow === 'to-family' || (link.energyFlow === 'bidirectional' && Math.random() > 0.5);
      const sx = toFamily ? b.x : destX;
      const sy = toFamily ? b.y : destY;
      const ex = toFamily ? destX : b.x;
      const ey = toFamily ? destY : b.y;
      const duration = 2.1;

      spawnParticle(world, sx, sy, isStress ? 'orb-stress' : 'orb-good', {
        vx: (ex - sx) / duration,
        vy: (ey - sy) / duration,
        maxLife: duration,
        size: link.relationType === 'strong' ? 1.25 : 0.9,
      });
    });
  }

  const personMap = new Map<string, Person>();
  caseData.people.forEach((p) => personMap.set(p.id, p));

  // 4. Update each villager's autonomous AI
  for (const v of world.villagers) {
    const person = personMap.get(v.personId);
    if (!person) continue;

    // Blinking
    v.blinkTimer -= dt;
    if (v.blinkTimer <= 0) {
      v.isBlinking = !v.isBlinking;
      v.blinkTimer = v.isBlinking ? 0.13 : 2.2 + Math.random() * 3.4;
    }

    if (v.speechTimer > 0) v.speechTimer = Math.max(0, v.speechTimer - dt);
    if (v.emoteTimer > 0) v.emoteTimer = Math.max(0, v.emoteTimer - dt);
    if (v.shakeTimer > 0) v.shakeTimer = Math.max(0, v.shakeTimer - dt);
    if (v.bounceOffset > 0) v.bounceOffset = Math.max(0, v.bounceOffset - dt * 42);

    // If user is dragging this villager, skip AI motion
    if (world.draggedPersonId === v.personId) {
      v.walkPhase += dt * 10;
      continue;
    }

    // Memorial (deceased) gentle floating behavior
    if (person.isDeceased) {
      v.state = 'memorial';
      v.mood = 'memorial';
      v.x = v.homeX + Math.sin(world.time * 0.7 + v.homeX) * 18;
      v.y = v.homeY + Math.cos(world.time * 0.9) * 8;
      if (Math.random() < dt * 0.5) {
        spawnParticle(world, v.x + (Math.random() - 0.5) * 26, v.y - 26, 'sparkle', {
          vy: -12,
          maxLife: 1.5,
        });
      }
      continue;
    }

    // Cutoff repulsion & real-time proximity reactions
    for (const other of world.villagers) {
      if (other.personId === v.personId) continue;
      const otherPerson = personMap.get(other.personId);
      if (!otherPerson || otherPerson.isDeceased) continue;

      const link = getEmotionalLinkBetween(caseData, v.personId, other.personId);
      if (!link) continue;
      const rel = link.type;

      const dx = other.x - v.x;
      const dy = other.y - v.y;
      const dist = Math.hypot(dx, dy);

      // Cutoff: keep wide distance & turn away with intuitive paired cue
      if (rel === 'cutoff' && dist < 175 && dist > 1) {
        const push = (175 - dist) * 0.9;
        v.targetX = clamp(v.x - (dx / dist) * push, 140, WORLD_W - 140);
        v.targetY = clamp(v.y - (dy / dist) * push, 150, WORLD_H - 110);
        v.facing = dx > 0 ? -1 : 1;
        if (dist < 125 && v.speechTimer <= 0) {
          const ex = getPairDialogue(person, otherPerson, link);
          v.speechText = ex.speakerLine;
          v.speechTimer = 3.2;
          v.emote = 'dots';
          v.emoteTimer = 2.2;
          v.mood = 'sad';
          if (other.speechTimer <= 0) {
            other.speechText = ex.listenerLine;
            other.speechTimer = 3.2;
            other.emote = 'dots';
            other.emoteTimer = 2.0;
          }
        }
      }

      // Conflict encounter if close -> two-way clash dialogue!
      if (rel === 'conflict' && dist < 108 && v.state !== 'conflict' && v.shakeTimer <= 0) {
        const ex = getPairDialogue(person, otherPerson, link);
        v.state = 'conflict';
        v.stateTimer = 2.8;
        v.shakeTimer = 1.6;
        v.mood = 'conflict';
        v.emote = 'lightning';
        v.emoteTimer = 2.4;
        v.facing = dx >= 0 ? 1 : -1;
        if (v.speechTimer <= 0) {
          v.speechText = ex.speakerLine;
          v.speechTimer = 3.4;
        }
        if (other.speechTimer <= 0) {
          other.speechText = ex.listenerLine;
          other.speechTimer = 3.4;
          other.emote = 'lightning';
          other.emoteTimer = 2.2;
          other.shakeTimer = 1.2;
        }
        spawnParticle(world, (v.x + other.x) / 2, (v.y + other.y) / 2 - 38, 'lightning', {
          maxLife: 1.1,
        });
        if (dist > 1) {
          v.targetX = clamp(v.x - (dx / dist) * 90, 150, WORLD_W - 150);
          v.targetY = clamp(v.y - (dy / dist) * 70, 160, WORLD_H - 115);
        }
      }

      // Close / Very-close / Normal / Distant encounter -> two-way role-aware dialogue!
      if (
        (rel === 'very-close' || rel === 'close' || rel === 'normal' || rel === 'distant') &&
        dist < 84 &&
        v.state !== 'chat' &&
        v.state !== 'conflict' &&
        Math.random() < dt * (rel === 'very-close' || rel === 'close' ? 1.5 : 0.7)
      ) {
        const ex = getPairDialogue(person, otherPerson, link);
        v.state = 'chat';
        v.stateTimer = 3.5;
        v.partnerId = other.personId;
        v.mood = rel === 'distant' ? 'neutral' : 'happy';
        v.emote = rel === 'very-close' ? 'heart' : rel === 'close' ? 'note' : rel === 'distant' ? 'dots' : 'sparkle';
        v.emoteTimer = 2.8;
        v.facing = dx >= 0 ? 1 : -1;
        if (v.speechTimer <= 0) {
          v.speechText = ex.speakerLine;
          v.speechTimer = 3.6;
        }
        if (other.speechTimer <= 0 && other.state !== 'conflict') {
          other.speechText = ex.listenerLine;
          other.speechTimer = 3.6;
          other.facing = dx >= 0 ? -1 : 1;
          other.emote = v.emote;
          other.emoteTimer = 2.4;
        }
        if (rel === 'very-close' || rel === 'close') {
          spawnParticle(world, v.x, v.y - 46, rel === 'very-close' ? 'heart' : 'note', {
            maxLife: 1.5,
          });
        }
      }
    }

    // Occasional natural character-specific monologue while strolling/idling
    if (v.speechTimer <= 0 && Math.random() < dt * 0.085) {
      v.speechText = getPersonalGreeting(person, caseData);
      v.speechTimer = 3.4;
    }

    // State timer transitions
    v.stateTimer -= dt;

    if (v.state === 'chat' || v.state === 'conflict' || v.state === 'visit') {
      v.vx *= 0.8;
      v.vy *= 0.8;
      if (v.state === 'chat') {
        v.bounceOffset = Math.abs(Math.sin(world.time * 6)) * 4;
      }
      if (v.stateTimer <= 0) {
        v.state = 'idle';
        v.mood = 'neutral';
        v.stateTimer = 1.0 + Math.random() * 2.0;
        v.partnerId = undefined;
        v.visitSystemId = undefined;
      }
      continue;
    }

    if (v.state === 'idle' && v.stateTimer <= 0) {
      // Decide next meaningful autonomous behavior!
      const roll = Math.random();

      // A) Seek a very-close / close person to hang out with
      const closeLinks = caseData.emotionalLinks.filter(
        (l) =>
          (l.sourceId === v.personId || l.targetId === v.personId) &&
          (l.type === 'very-close' || l.type === 'close')
      );
      if (roll < 0.4 && closeLinks.length > 0) {
        const chosen = pickRandom(closeLinks);
        const targetId = chosen.sourceId === v.personId ? chosen.targetId : chosen.sourceId;
        const targetAgent = world.villagers.find((a) => a.personId === targetId);
        const targetPerson = personMap.get(targetId);
        if (targetAgent && targetPerson && !targetPerson.isDeceased) {
          const offsetAngle = Math.random() * Math.PI * 2;
          v.targetX = clamp(targetAgent.x + Math.cos(offsetAngle) * 52, 150, WORLD_W - 150);
          v.targetY = clamp(targetAgent.y + Math.sin(offsetAngle) * 38, 160, WORLD_H - 110);
          v.state = 'walk';
          v.stateTimer = 5.5;
          continue;
        }
      }

      // B) Visit a linked EcoSystem building (welfare, school, hospital, neighbor, etc.)
      const myEcoLinks = caseData.ecoLinks.filter(
        (l) =>
          l.relationType !== 'cutoff' &&
          ((l.targetType === 'person' && l.personId === v.personId) ||
            (l.targetType === 'family' && person.livesInHousehold))
      );
      if (roll >= 0.4 && roll < 0.72 && myEcoLinks.length > 0) {
        const chosenEco = pickRandom(myEcoLinks);
        const b = world.buildings.find((bb) => bb.systemId === chosenEco.systemId);
        if (b) {
          v.targetX = b.doorX + (Math.random() - 0.5) * 34;
          v.targetY = b.doorY + 14;
          v.visitSystemId = b.systemId;
          v.state = 'walk';
          v.stateTimer = 7.0;
          continue;
        }
      }

      // C) Occasionally wander near a conflict partner (creates realistic tension encounter!)
      const conflictLinks = caseData.emotionalLinks.filter(
        (l) => (l.sourceId === v.personId || l.targetId === v.personId) && l.type === 'conflict'
      );
      if (roll >= 0.72 && roll < 0.84 && conflictLinks.length > 0) {
        const chosen = pickRandom(conflictLinks);
        const targetId = chosen.sourceId === v.personId ? chosen.targetId : chosen.sourceId;
        const targetAgent = world.villagers.find((a) => a.personId === targetId);
        if (targetAgent) {
          v.targetX = clamp((v.x + targetAgent.x) / 2, 160, WORLD_W - 160);
          v.targetY = clamp((v.y + targetAgent.y) / 2, 170, WORLD_H - 115);
          v.state = 'walk';
          v.stateTimer = 4.5;
          continue;
        }
      }

      // D) Cozy stroll near home base
      const wanderR = person.livesInHousehold ? 95 : 70;
      v.targetX = clamp(v.homeX + (Math.random() - 0.5) * wanderR * 2, 150, WORLD_W - 150);
      v.targetY = clamp(v.homeY + (Math.random() - 0.5) * wanderR * 1.4, 165, WORLD_H - 110);
      v.state = 'walk';
      v.stateTimer = 4.5;
    }

    // Walking motion toward target
    if (v.state === 'walk') {
      const dx = v.targetX - v.x;
      const dy = v.targetY - v.y;
      const dist = Math.hypot(dx, dy);
      const speed = person.age !== undefined && person.age >= 68 ? 38 : person.age !== undefined && person.age <= 14 ? 64 : 52;

      if (dist < 8 || v.stateTimer <= 0) {
        v.vx = 0;
        v.vy = 0;
        // Arrived at an EcoSystem building?
        if (v.visitSystemId) {
          const b = world.buildings.find((bb) => bb.systemId === v.visitSystemId);
          const ecoLink = caseData.ecoLinks.find(
            (l) =>
              l.systemId === v.visitSystemId &&
              ((l.targetType === 'person' && l.personId === v.personId) || l.targetType === 'family')
          );
          if (b && ecoLink) {
            v.state = 'visit';
            v.stateTimer = 3.0;
            const isStress = ecoLink.relationType === 'stressful';
            v.mood = isStress ? 'conflict' : 'happy';
            v.emote = isStress ? 'sweat' : 'gift';
            v.emoteTimer = 2.6;
            v.speechText = getEcoVisitLine(b.category, ecoLink.relationType, b.name);
            v.speechTimer = 3.5;
            spawnParticle(world, v.x, v.y - 46, isStress ? 'sweat' : 'sparkle', { maxLife: 1.6 });
            continue;
          }
        }
        v.state = 'idle';
        v.stateTimer = 1.4 + Math.random() * 2.4;
      } else {
        v.vx = (dx / dist) * speed;
        v.vy = (dy / dist) * speed;
        v.x += v.vx * dt;
        v.y += v.vy * dt;
        if (Math.abs(v.vx) > 2) v.facing = v.vx >= 0 ? 1 : -1;
        v.walkPhase += dt * (speed * 0.19);
      }
    }
  }

  // 5. Update particles
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life += dt;
    if (pt.life >= pt.maxLife) {
      world.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.kind === 'smoke') {
      pt.size += dt * 0.35;
    }
  }
}
