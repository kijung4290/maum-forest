import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CaseRecord, VillageTimeOfDay } from '../types/case';
import {
  createInitialVillageWorld,
  stepVillageWorld,
  triggerCharacterGreeting,
  triggerGatherAtSquare,
  VillageWorldState,
  WORLD_H,
  WORLD_W,
} from '../village/simulation';
import { OverlayMode, renderVillageWorld } from '../village/renderer';
import { soundEngine } from '../utils/sound';
import {
  Building2,
  MessageCircle,
  Moon,
  Music,
  Pause,
  Play,
  Sun,
  Sunrise,
  Sunset,
  Users,
  Volume2,
  VolumeX,
  Waypoints,
} from 'lucide-react';

export type VillageSelection =
  | { kind: 'person'; id: string }
  | { kind: 'ecoSystem'; id: string }
  | null;

interface VillageCanvasProps {
  caseData: CaseRecord;
  selection: VillageSelection;
  onSelect: (sel: VillageSelection) => void;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
}

export const VillageCanvas: React.FC<VillageCanvasProps> = ({
  caseData,
  selection,
  onSelect,
  canvasRef,
}) => {
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [timeOfDay, setTimeOfDay] = useState<VillageTimeOfDay>('afternoon');
  const [overlayMode, setOverlayMode] = useState<OverlayMode>('all');
  const [showEcoBuildings, setShowEcoBuildings] = useState(true);
  const [showSpeechBubbles, setShowSpeechBubbles] = useState(true);
  const [soundOn, setSoundOn] = useState(soundEngine.isEnabled());
  const [bgmOn, setBgmOn] = useState(soundEngine.isBgmPlaying());

  const worldRef = useRef<VillageWorldState | null>(null);
  const caseDataRef = useRef(caseData);
  const optsRef = useRef({
    isPlaying,
    speed,
    timeOfDay,
    overlayMode,
    showEcoBuildings,
    showSpeechBubbles,
    selection,
  });

  caseDataRef.current = caseData;
  optsRef.current = {
    isPlaying,
    speed,
    timeOfDay,
    overlayMode,
    showEcoBuildings,
    showSpeechBubbles,
    selection,
  };

  // Re-sync world agents & buildings whenever caseData changes (live reaction to edits!)
  useEffect(() => {
    worldRef.current = createInitialVillageWorld(caseData, worldRef.current || undefined);
  }, [caseData]);

  // Main 60fps animation loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const world = worldRef.current;
      const canvas = canvasRef.current;
      const o = optsRef.current;

      if (world && canvas) {
        if (o.isPlaying) {
          stepVillageWorld(world, caseDataRef.current, rawDt * o.speed, o.timeOfDay === 'night');
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const scaleX = canvas.width / WORLD_W;
          const scaleY = canvas.height / WORLD_H;
          ctx.scale(scaleX, scaleY);

          renderVillageWorld(ctx, world, caseDataRef.current, {
            timeOfDay: o.timeOfDay,
            overlayMode: o.overlayMode,
            selectedPersonId: o.selection?.kind === 'person' ? o.selection.id : null,
            selectedSystemId: o.selection?.kind === 'ecoSystem' ? o.selection.id : null,
            showEcoBuildings: o.showEcoBuildings,
            showSpeechBubbles: o.showSpeechBubbles,
          });
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [canvasRef]);

  const toWorldCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * WORLD_W,
      y: ((e.clientY - rect.top) / rect.height) * WORLD_H,
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const world = worldRef.current;
    if (!world) return;
    const pt = toWorldCoords(e);

    // 1. Hit-test villagers (top-most by Y first)
    const sorted = [...world.villagers].sort((a, b) => b.y - a.y);
    for (const v of sorted) {
      const dx = pt.x - v.x;
      const dy = pt.y - (v.y - 24);
      if (Math.hypot(dx, dy) < 34) {
        world.draggedPersonId = v.personId;
        onSelect({ kind: 'person', id: v.personId });
        const person = caseData.people.find((p) => p.id === v.personId);
        if (person) {
          triggerCharacterGreeting(world, person, caseData);
        }
        return;
      }
    }

    // 2. Hit-test external system buildings
    if (showEcoBuildings) {
      for (const b of world.buildings) {
        if (Math.abs(pt.x - b.x) < 46 && Math.abs(pt.y - (b.y - 10)) < 42) {
          soundEngine.playPop();
          onSelect({ kind: 'ecoSystem', id: b.systemId });
          return;
        }
      }
    }

    onSelect(null);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const world = worldRef.current;
    if (!world || !world.draggedPersonId) return;
    const pt = toWorldCoords(e);
    const v = world.villagers.find((a) => a.personId === world.draggedPersonId);
    if (v) {
      v.x = Math.max(100, Math.min(WORLD_W - 100, pt.x));
      v.y = Math.max(115, Math.min(WORLD_H - 85, pt.y));
      v.targetX = v.x;
      v.targetY = v.y;
    }
  };

  const handleMouseUp = () => {
    if (worldRef.current) {
      worldRef.current.draggedPersonId = null;
    }
  };

  const stats = useMemo(() => {
    const closeCount = caseData.emotionalLinks.filter(
      (l) => l.type === 'very-close' || l.type === 'close'
    ).length;
    const conflictCount = caseData.emotionalLinks.filter((l) => l.type === 'conflict').length;
    const cutoffCount = caseData.emotionalLinks.filter((l) => l.type === 'cutoff').length;
    const supportEco = caseData.ecoLinks.filter(
      (l) => l.relationType === 'strong' || l.relationType === 'moderate'
    ).length;
    const stressEco = caseData.ecoLinks.filter((l) => l.relationType === 'stressful').length;
    return { closeCount, conflictCount, cutoffCount, supportEco, stressEco };
  }, [caseData]);

  const toggleSound = () => {
    const next = !soundOn;
    soundEngine.setEnabled(next);
    setSoundOn(next);
    if (!next) setBgmOn(false);
  };

  const toggleBgm = () => {
    if (!soundOn) {
      soundEngine.setEnabled(true);
      setSoundOn(true);
    }
    const playing = soundEngine.toggleBgm();
    setBgmOn(playing);
  };

  return (
    <div className="relative flex flex-col w-full h-full overflow-hidden rounded-2xl border-2 border-[#D9C7A5] bg-[#6BC4DE] shadow-ac">
      {/* Top Cozy Village Controls */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#FAF2E1] border-b border-[#E5D7BC]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setIsPlaying((p) => !p)}
            className={`ac-pill-btn flex items-center gap-1 px-3 py-1.5 text-xs font-bold ${
              isPlaying
                ? 'bg-ac-leaf text-white shadow-ac-sm'
                : 'bg-amber-500 text-white shadow-ac-sm'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? '일시정지' : '재생'}
          </button>

          {/* Speed selector */}
          <div className="flex items-center bg-white border border-[#E2D3B8] rounded-full p-0.5 text-[11px] font-bold">
            {[0.5, 1, 1.8].map((s) => (
              <button
                key={s}
                onClick={() => setSpeed(s)}
                className={`px-2 py-0.5 rounded-full ${
                  speed === s ? 'bg-[#58B970] text-white' : 'text-ac-ink hover:bg-[#FAF2E1]'
                }`}
              >
                {s === 1.8 ? '빠르게' : `${s}x`}
              </button>
            ))}
          </div>

          <button
            onClick={() => worldRef.current && triggerGatherAtSquare(worldRef.current, caseData)}
            className="ac-pill-btn flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-[#FFF2CC] border border-[#E6C973] text-[#7D5813] hover:bg-[#FFE9AA]"
            title="모든 캐릭터를 마을 광장으로 모아 관계 상호작용을 한눈에 관찰합니다"
          >
            <Users className="w-3.5 h-3.5" />
            광장으로 모으기
          </button>

          <div className="h-5 w-px bg-[#DFD0B4] mx-0.5" />

          {/* Relationship overlay mode */}
          <div className="flex items-center gap-1 bg-white border border-[#E2D3B8] rounded-full px-2 py-1 text-[11px] font-bold">
            <Waypoints className="w-3.5 h-3.5 text-ac-leaf" />
            <select
              value={overlayMode}
              onChange={(e) => setOverlayMode(e.target.value as OverlayMode)}
              className="bg-transparent outline-none text-ac-ink cursor-pointer"
            >
              <option value="all">관계선: 모두 표시</option>
              <option value="selected">관계선: 선택 인물만</option>
              <option value="none">관계선: 숨기기</option>
            </select>
          </div>

          <button
            onClick={() => setShowEcoBuildings((v) => !v)}
            className={`ac-pill-btn flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border ${
              showEcoBuildings
                ? 'bg-[#E9FBF0] border-[#9AD8B1] text-[#286B3E]'
                : 'bg-white border-[#E2D3B8] text-stone-500'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            생태도 건물
          </button>

          <button
            onClick={() => setShowSpeechBubbles((v) => !v)}
            className={`ac-pill-btn flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border ${
              showSpeechBubbles
                ? 'bg-[#E9FBF0] border-[#9AD8B1] text-[#286B3E]'
                : 'bg-white border-[#E2D3B8] text-stone-500'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
            말풍선
          </button>
        </div>

        {/* Time of Day & Cozy Audio */}
        <div className="flex items-center gap-1.5">
          <div className="flex items-center bg-white border border-[#E2D3B8] rounded-full p-0.5">
            {(
              [
                ['morning', Sunrise, '아침'],
                ['afternoon', Sun, '오후'],
                ['sunset', Sunset, '노을'],
                ['night', Moon, '밤'],
              ] as const
            ).map(([key, Icon, title]) => (
              <button
                key={key}
                onClick={() => setTimeOfDay(key)}
                title={title}
                className={`p-1.5 rounded-full transition-colors ${
                  timeOfDay === key
                    ? 'bg-[#F7C948] text-[#5C3D22]'
                    : 'text-[#8C7862] hover:bg-[#FAF2E1]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>

          <button
            onClick={toggleBgm}
            className={`ac-pill-btn flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold border ${
              bgmOn
                ? 'bg-[#FEF3C7] border-[#EAB308] text-[#854D0E]'
                : 'bg-white border-[#E2D3B8] text-ac-ink hover:bg-[#FAF2E1]'
            }`}
            title="힐링 마을 배경음 켜기/끄기"
          >
            <Music className="w-3.5 h-3.5" />
            BGM
          </button>

          <button
            onClick={toggleSound}
            className="ac-pill-btn p-1.5 bg-white border border-[#E2D3B8] text-ac-ink hover:bg-[#FAF2E1]"
            title={soundOn ? '효과음 끄기' : '효과음 켜기'}
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-ac-leaf" /> : <VolumeX className="w-4 h-4 text-stone-400" />}
          </button>
        </div>
      </div>

      {/* Interactive Live Canvas */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-[#6BC4DE]">
        <canvas
          ref={canvasRef}
          width={WORLD_W}
          height={WORLD_H}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className="w-full h-full object-contain cursor-pointer select-none"
        />

        {/* Floating Live Relationship Summary Pill (bottom-left) */}
        <div className="no-print absolute bottom-3 left-3 flex flex-wrap items-center gap-2 px-3.5 py-2 rounded-full bg-[#FFFDF7]/95 border-2 border-[#E2D3B8] shadow-ac-sm text-xs font-bold text-ac-ink">
          <span className="text-[#2E9E5B]">♥ 친밀 {stats.closeCount}</span>
          <span className="text-[#E04F45]">⚡ 갈등 {stats.conflictCount}</span>
          <span className="text-[#755353]">🚧 단절 {stats.cutoffCount}</span>
          <span className="text-[#D4C3A3]">|</span>
          <span className="text-[#3A8F58]">🌿 지지자원 {stats.supportEco}</span>
          {stats.stressEco > 0 && <span className="text-[#D9534F]">💧 스트레스원 {stats.stressEco}</span>}
        </div>

        {/* Helpful Interaction Hint (bottom-right) */}
        <div className="no-print absolute bottom-3 right-3 hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFDF7]/92 border border-[#E2D3B8] text-[11px] font-semibold text-[#7A6652]">
          <span>💡 캐릭터를 <strong>클릭</strong>해 대화하거나 <strong>드래그</strong>해서 다른 인물 옆에 놓아보세요!</span>
        </div>
      </div>
    </div>
  );
};
