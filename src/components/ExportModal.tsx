import React, { useState } from 'react';
import { AppViewMode, CaseRecord } from '../types/case';
import {
  buildInteractiveAnimatedHtml,
  exportAnimatedGenogramGif,
  exportAnimatedGenogramWebm,
  exportLiveCanvasGif,
  exportLiveCanvasWebm,
} from '../utils/animatedExport';
import { saveBlobExport, saveHtmlExport } from '../utils/storage';
import { soundEngine } from '../utils/sound';
import { Film, Globe, ImagePlay, Loader2, Sparkles, X } from 'lucide-react';

interface ExportModalProps {
  caseData: CaseRecord;
  viewMode: AppViewMode;
  villageCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  caseData,
  viewMode,
  villageCanvasRef,
  onClose,
  onToast,
}) => {
  const [target, setTarget] = useState<'genogram' | 'village'>(
    viewMode === 'village' ? 'village' : 'genogram'
  );
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const canRecordVillage = Boolean(villageCanvasRef.current) && viewMode === 'village';

  const handleExportHtml = async () => {
    try {
      setBusyLabel('앱과 동일한 3D 인터랙티브 HTML 생성 중...');
      setProgress(35);
      await new Promise((r) => setTimeout(r, 30));
      const html = buildInteractiveAnimatedHtml(caseData, target);
      setProgress(85);
      const ok = await saveHtmlExport(`${caseData.title}_움직이는가계도`, html);
      if (ok) {
        soundEngine.playHeart();
        onToast('앱과 동일한 3D 움직이는 인터랙티브 HTML을 저장했습니다!');
        onClose();
      }
    } catch (err) {
      console.error(err);
      onToast('HTML 내보내기 중 오류가 발생했습니다.');
    } finally {
      setBusyLabel(null);
      setProgress(0);
    }
  };

  const handleExportGif = async () => {
    try {
      setBusyLabel(
        target === 'village'
          ? '3D 관계 마을 움직이는 GIF 녹화 중...'
          : '움직이는 가계도 GIF 생성 중...'
      );
      setProgress(2);

      let blob: Blob;
      if (target === 'village' && villageCanvasRef.current && viewMode === 'village') {
        blob = await exportLiveCanvasGif(villageCanvasRef.current, setProgress, 3.2);
      } else {
        blob = await exportAnimatedGenogramGif(caseData, setProgress);
      }

      const suffix = target === 'village' && canRecordVillage ? '3D마을_움직이는' : '가계도_움직이는';
      const ok = await saveBlobExport(`${caseData.title}_${suffix}`, 'gif', blob, '움직이는 GIF 이미지');
      if (ok) {
        soundEngine.playHeart();
        onToast('움직이는 GIF 파일을 저장했습니다! (PPT·카톡에 바로 넣을 수 있어요)');
        onClose();
      }
    } catch (err) {
      console.error(err);
      onToast('GIF 생성 중 오류가 발생했습니다.');
    } finally {
      setBusyLabel(null);
      setProgress(0);
    }
  };

  const handleExportWebm = async () => {
    try {
      setBusyLabel(
        target === 'village'
          ? '3D 관계 마을 HD 동영상(6초) 녹화 중...'
          : '움직이는 가계도 HD 동영상(6초) 생성 중...'
      );
      setProgress(2);

      let blob: Blob;
      if (target === 'village' && villageCanvasRef.current && viewMode === 'village') {
        blob = await exportLiveCanvasWebm(villageCanvasRef.current, setProgress, 6);
      } else {
        blob = await exportAnimatedGenogramWebm(caseData, setProgress, 6);
      }

      const suffix = target === 'village' && canRecordVillage ? '3D마을_영상' : '가계도_움직이는영상';
      const ok = await saveBlobExport(`${caseData.title}_${suffix}`, 'webm', blob, '움직이는 WebM 동영상');
      if (ok) {
        soundEngine.playHeart();
        onToast('고화질 움직이는 동영상(.webm)을 저장했습니다!');
        onClose();
      }
    } catch (err) {
      console.error(err);
      onToast('동영상 생성 중 오류가 발생했습니다.');
    } finally {
      setBusyLabel(null);
      setProgress(0);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-lg rounded-3xl bg-[#FFFDF7] border-2 border-[#E4D5BA] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#FAF2E1] border-b border-[#E7D9BE]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#58B970] to-[#3B9A53] text-white flex items-center justify-center shadow-ac-sm">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#3E2F20]">움직이는 가계도 · 3D 마을 내보내기</h2>
              <p className="text-[11px] font-semibold text-[#8C7A66]">
                내보낸 파일에서도 3D 캐릭터와 관계선이 살아 움직입니다
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={Boolean(busyLabel)}
            className="p-1.5 rounded-xl text-[#7D664E] hover:bg-[#EFE3CA] disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Target selector for GIF / Video */}
          <div className="flex items-center justify-between gap-2 bg-[#FAF4E8] p-2.5 rounded-2xl border border-[#E8DBC2]">
            <span className="text-xs font-extrabold text-[#5C4936] pl-1">GIF · 영상 녹화 대상</span>
            <div className="flex items-center gap-1 bg-white p-0.5 rounded-full border border-[#DECFA9] text-[11px] font-bold">
              <button
                onClick={() => setTarget('genogram')}
                disabled={Boolean(busyLabel)}
                className={`px-3 py-1 rounded-full transition-colors ${
                  target === 'genogram'
                    ? 'bg-[#58B970] text-white'
                    : 'text-[#7C6853] hover:bg-[#FAF2E1]'
                }`}
              >
                📐 움직이는 가계도
              </button>
              <button
                onClick={() => canRecordVillage && setTarget('village')}
                disabled={Boolean(busyLabel) || !canRecordVillage}
                title={
                  canRecordVillage
                    ? '현재 화면의 3D 관계 마을을 그대로 녹화합니다'
                    : '3D 관계 마을 탭을 열었을 때 선택할 수 있습니다'
                }
                className={`px-3 py-1 rounded-full transition-colors ${
                  target === 'village' && canRecordVillage
                    ? 'bg-[#58B970] text-white'
                    : canRecordVillage
                      ? 'text-[#7C6853] hover:bg-[#FAF2E1]'
                      : 'text-stone-300 cursor-not-allowed'
                }`}
              >
                🌳 3D 관계 마을
              </button>
            </div>
          </div>

          {/* 3 Export Format Cards */}
          <div className="space-y-2.5">
            {/* 1. Interactive HTML */}
            <button
              onClick={handleExportHtml}
              disabled={Boolean(busyLabel)}
              className="w-full text-left flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#F2FAF3] hover:bg-[#E7F6E9] border-2 border-[#BCE3C5] transition-all disabled:opacity-50"
            >
              <div className="w-10 h-10 rounded-xl bg-[#48A96B] text-white flex items-center justify-center shrink-0 shadow-ac-sm">
                <Globe className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-extrabold text-[#225734]">
                    움직이는 인터랙티브 HTML (.html)
                  </span>
                  <span className="px-1.5 py-0.5 rounded-full bg-[#368F4D] text-white text-[9.5px] font-extrabold">
                    추천
                  </span>
                </div>
                <p className="text-[11px] text-[#496F53] mt-0.5 leading-snug">
                  앱과 <strong>100% 동일한 실제 3D 지점토 관계 마을 · 움직이는 가계도 · 생태도</strong>가 파일 하나로 저장되어 오프라인 브라우저에서 그대로 작동합니다.
                </p>
              </div>
            </button>

            {/* 2. Animated GIF */}
            <button
              onClick={handleExportGif}
              disabled={Boolean(busyLabel)}
              className="w-full text-left flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#FFF9EB] hover:bg-[#FFF2D4] border-2 border-[#EBD6A0] transition-all disabled:opacity-50"
            >
              <div className="w-10 h-10 rounded-xl bg-[#E59B2C] text-white flex items-center justify-center shrink-0 shadow-ac-sm">
                <ImagePlay className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-extrabold text-[#6E4910]">
                  움직이는 GIF 이미지 (.gif)
                </div>
                <p className="text-[11px] text-[#856530] mt-0.5 leading-snug">
                  파워포인트(PPT)·한글·블로그·카카오톡에 첨부하면 별도 재생 버튼 없이 자동으로 무한 반복 움직입니다.
                </p>
              </div>
            </button>

            {/* 3. HD WebM Video */}
            <button
              onClick={handleExportWebm}
              disabled={Boolean(busyLabel)}
              className="w-full text-left flex items-start gap-3.5 p-3.5 rounded-2xl bg-white hover:bg-[#FAF4E8] border-2 border-[#E4D5BA] transition-all disabled:opacity-50"
            >
              <div className="w-10 h-10 rounded-xl bg-[#5A8CC8] text-white flex items-center justify-center shrink-0 shadow-ac-sm">
                <Film className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-extrabold text-[#2D4D73]">
                  고화질 움직이는 동영상 (.webm · 6초)
                </div>
                <p className="text-[11px] text-[#66788E] mt-0.5 leading-snug">
                  30fps 부드러운 움직임으로 사례회의 발표 자료나 영상 편집에 바로 활용할 수 있습니다.
                </p>
              </div>
            </button>
          </div>

          {/* Live Progress Bar */}
          {busyLabel && (
            <div className="p-3 rounded-2xl bg-[#E9FBF0] border border-[#A3D9B5] space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-[#1E6B3A]">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {busyLabel}
                </span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-white overflow-hidden border border-[#B7E4C7]">
                <div
                  className="h-full bg-[#48A96B] transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
