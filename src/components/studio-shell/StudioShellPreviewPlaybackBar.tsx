"use client";

import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { formatDuration, type StudioTheme, type StudioThemeClasses } from "@/components/studio-shell/shared";

type StudioShellPreviewPlaybackBarProps = {
  t: StudioThemeClasses;
  theme: StudioTheme;
  currentStep: number;
  totalSteps: number;
  playing: boolean;
  togglePlayback: () => void;
  resetPlayback: () => void;
  stepBy: (delta: number) => void;
  seekStep: (step: number) => void;
  playbackSpeed: 0.5 | 1 | 2 | 5 | 10;
  playbackSpeeds: readonly (0.5 | 1 | 2 | 5 | 10)[];
  setPlaybackSpeed: (value: 0.5 | 1 | 2 | 5 | 10) => void;
  elapsedTime: number;
};

export default function StudioShellPreviewPlaybackBar({
  t,
  theme,
  currentStep,
  totalSteps,
  playing,
  togglePlayback,
  resetPlayback,
  stepBy,
  seekStep,
  playbackSpeed,
  playbackSpeeds,
  setPlaybackSpeed,
  elapsedTime,
}: StudioShellPreviewPlaybackBarProps) {
  const subtle = theme === "dark" ? "text-slate-400" : "text-gray-500";

  return (
    <>
      <div className="pointer-events-none absolute bottom-4 left-1/2 z-[25] w-[min(800px,calc(100%-4rem))] -translate-x-1/2">
        <div className={`pointer-events-auto flex flex-col rounded-2xl border border-white/20 p-4 shadow-lg backdrop-blur-md ${theme === "dark" ? "bg-slate-900/90" : "bg-white/90"}`}>
          <div className="flex items-center gap-5">
            <div className="flex items-center gap-1.5">
              <PlaybackButton icon={playing ? Pause : Play} onClick={togglePlayback} t={t} />
              <PlaybackButton icon={SkipBack} onClick={() => stepBy(-1)} t={t} />
              <PlaybackButton icon={SkipForward} onClick={() => stepBy(1)} t={t} />
              <PlaybackButton icon={RotateCcw} onClick={resetPlayback} t={t} title="重置播放" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold">
                <span className="opacity-40 uppercase tracking-wider">步骤: {currentStep} / {totalSteps}</span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(totalSteps, 0)}
                value={currentStep}
                onChange={(e) => seekStep(Number(e.target.value))}
                className="w-full cursor-pointer accent-[#10b981]"
              />
            </div>

            <div className="flex items-center gap-4 border-l pl-4 border-gray-200 dark:border-white/10">
              <div className="flex flex-col items-end">
                <span className={`text-[10px] font-bold uppercase tracking-wider ${subtle}`}>播放速度</span>
                <select
                  value={String(playbackSpeed)}
                  onChange={(e) => setPlaybackSpeed(Number(e.target.value) as 0.5 | 1 | 2 | 5 | 10)}
                  className={`h-8 rounded border bg-transparent px-2 text-[11px] font-bold outline-none ${t.input}`}
                >
                  {playbackSpeeds.map((speed) => (
                    <option key={speed} value={speed}>
                      {speed}x
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col items-end">
                <span className={`text-[10px] font-bold uppercase tracking-wider ${subtle}`}>累计时间</span>
                <span className="text-xs font-bold font-mono">{formatDuration(elapsedTime)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function PlaybackButton({
  icon: Icon,
  onClick,
  t,
  title,
}: {
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  t: StudioThemeClasses;
  title?: string;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${t.hover}`}
    >
      <Icon className="h-4.5 w-4.5" />
    </button>
  );
}
