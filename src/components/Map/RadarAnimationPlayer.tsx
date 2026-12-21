'use client';

import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  CloudRain,
  Clock,
  X,
  Loader2,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import { RadarFrameInfo } from '@/types/weather';

interface RadarAnimationPlayerProps {
  frames: RadarFrameInfo[];
  currentIndex: number;
  onSelectFrame: (index: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onClose?: () => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

function formatFrameSpanLabel(firstTimeSec?: number, lastTimeSec?: number): string {
  if (!firstTimeSec || !lastTimeSec || lastTimeSec <= firstTimeSec) return '';
  const diffMin = Math.round((lastTimeSec - firstTimeSec) / 60);
  if (diffMin <= 0) return '';
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hours > 0 && mins > 0) return `(-${hours} ชม. ${mins} นาที)`;
  if (hours > 0) return `(-${hours} ชม.)`;
  return `(-${mins} นาที)`;
}

export const RadarAnimationPlayer: React.FC<RadarAnimationPlayerProps> = ({
  frames,
  currentIndex,
  onSelectFrame,
  isPlaying,
  onTogglePlay,
  onClose,
  isLoading = false,
  error = null,
  onRetry,
}) => {
  const closeButton = onClose ? (
    <button
      type="button"
      onClick={onClose}
      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer flex-shrink-0"
      title="ปิดเรดาร์กลุ่มฝน"
      aria-label="ปิดเรดาร์กลุ่มฝน"
    >
      <X className="w-4 h-4" />
    </button>
  ) : null;

  if (isLoading && frames.length === 0) {
    return (
      <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-200/90 px-3 py-2.5 max-w-sm sm:max-w-md w-full mx-auto font-sans select-none animate-in fade-in slide-in-from-bottom-2 duration-200">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 min-w-0">
            <Loader2 className="w-4 h-4 text-indigo-600 animate-spin flex-shrink-0" />
            <span className="truncate">กำลังโหลดภาพเรดาร์กลุ่มฝน (RainViewer)...</span>
          </div>
          {closeButton}
        </div>
      </div>
    );
  }

  if (error && frames.length === 0) {
    return (
      <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-rose-200/90 px-3 py-2.5 max-w-sm sm:max-w-md w-full mx-auto font-sans select-none animate-in fade-in slide-in-from-bottom-2 duration-200">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-rose-700 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
            <span className="truncate font-medium">{error}</span>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold transition-colors cursor-pointer"
                title="ลองโหลดใหม่"
              >
                <RotateCcw className="w-3 h-3" />
                <span>ลองใหม่</span>
              </button>
            )}
            {closeButton}
          </div>
        </div>
      </div>
    );
  }

  if (frames.length === 0) return null;

  const safeIndex = Math.min(Math.max(currentIndex, 0), frames.length - 1);
  const currentFrame = frames[safeIndex] || frames[frames.length - 1];
  const spanLabel = formatFrameSpanLabel(frames[0]?.time, frames[frames.length - 1]?.time);

  const handlePrev = () => {
    const prev = safeIndex > 0 ? safeIndex - 1 : frames.length - 1;
    onSelectFrame(prev);
  };

  const handleNext = () => {
    const next = safeIndex < frames.length - 1 ? safeIndex + 1 : 0;
    onSelectFrame(next);
  };

  return (
    <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-200/90 p-2.5 sm:px-3 sm:py-2 max-w-sm sm:max-w-md w-full mx-auto font-sans select-none animate-in fade-in slide-in-from-bottom-2 duration-200">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="relative flex h-2.5 w-2.5 flex-shrink-0">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${isPlaying ? 'bg-indigo-400' : 'bg-emerald-400'} opacity-75`} />
            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${isPlaying ? 'bg-indigo-600' : 'bg-emerald-500'}`} />
          </span>
          <span className="text-[11px] sm:text-xs font-bold text-slate-800 truncate flex items-center gap-1">
            <CloudRain className="w-3.5 h-3.5 text-indigo-600 flex-shrink-0" />
            <span className="truncate">เรดาร์กลุ่มฝน (RainViewer)</span>
          </span>
          <span className="hidden sm:inline-flex text-[9px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-md flex-shrink-0">
            ข้อมูลเสริม
          </span>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          {/* Time Badge */}
          <div className="flex items-center gap-1 bg-indigo-50 border border-indigo-200/70 px-2 py-0.5 rounded-lg text-indigo-900 font-bold text-[11px] sm:text-xs">
            <Clock className="w-3 h-3 text-indigo-600" />
            <span>{currentFrame?.formattedTime}</span>
            {currentFrame?.isLatest && (
              <span className="bg-indigo-600 text-white text-[9px] px-1 rounded-sm ml-0.5">สด</span>
            )}
          </div>
          {closeButton}
        </div>
      </div>

      {/* Scrubber Slider */}
      <div className="px-1 py-1">
        <input
          type="range"
          min={0}
          max={frames.length - 1}
          value={safeIndex}
          onChange={(e) => onSelectFrame(parseInt(e.target.value, 10))}
          className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600 transition-all"
          aria-label="เลื่อนดูช่วงเวลาเรดาร์กลุ่มฝน"
        />
        <div className="flex justify-between text-[10px] text-slate-400 font-medium px-0.5 mt-0.5">
          <span>
            {frames[0]?.formattedTime}
            {spanLabel ? ` ${spanLabel}` : ''}
          </span>
          <span>{frames[frames.length - 1]?.formattedTime} (ล่าสุด)</span>
        </div>
      </div>

      {/* Control Buttons */}
      <div className="flex items-center justify-center gap-2 pt-1 border-t border-slate-100">
        <button
          type="button"
          onClick={handlePrev}
          className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
          title="เฟรมก่อนหน้า"
          aria-label="เฟรมก่อนหน้า"
        >
          <SkipBack className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
        >
          {isPlaying ? (
            <>
              <Pause className="w-3.5 h-3.5 fill-current" />
              <span>หยุด</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>เล่นภาพ ({frames.length} เฟรม)</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleNext}
          className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
          title="เฟรมถัดไป"
          aria-label="เฟรมถัดไป"
        >
          <SkipForward className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
