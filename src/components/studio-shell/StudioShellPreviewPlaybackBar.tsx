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
  currentPosition: [number, number, number];
  currentSpeed: number;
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
  currentPosition,
  currentSpeed,
  elapsedTime,
}: StudioShellPreviewPlaybackBarProps) {
  const subtle = theme === "dark" ? "text-slate-400" : "text-gray-500";

  return (
    <>
      <div className="pointer-events-none absolute bottom-5 left-1/2 z-[15] w-[min(520px,calc(100%-2rem))] -translate-x-1/2">
        <div className={`pointer-events-auto rounded-2xl border px-4 py-3 shadow-xl backdrop-blur-2xl ${t.panel}`}>
          <div className="flex items-center gap-3">
            <PlaybackButton icon={playing ? Pause : Play} onClick={togglePlayback} />
            <PlaybackButton icon={SkipBack} onClick={() => stepBy(-1)} />
            <PlaybackButton icon={SkipForward} onClick={() => stepBy(1)} />

            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className={subtle}>步骤</span>
                <span className="font-mono">{currentStep} / {totalSteps}</span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(totalSteps, 0)}
                value={currentStep}
                onChange={(e) => seekStep(Number(e.target.value))}
                className="w-full accent-[#10b981]"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={String(playbackSpeed)}
                onChange={(e) => setPlaybackSpeed(Number(e.target.value) as 0.5 | 1 | 2 | 5 | 10)}
                className={`h-9 rounded-md border px-2 text-[11px] font-medium shadow-none outline-none ${t.input}`}
              >
                {playbackSpeeds.map((speed) => (
                  <option key={speed} value={speed}>
                    {speed}x
                  </option>
                ))}
              </select>
              <button
                onClick={resetPlayback}
                className={`rounded-lg p-2 transition-colors ${t.hover}`}
                title="重置播放"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className={`mt-2 text-center text-[10px] ${subtle}`}>
            已播放 {formatDuration(elapsedTime)}
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-6 right-4 z-[15]">
        <div className={`pointer-events-auto min-w-[188px] rounded-2xl border px-4 py-3 text-[12px] shadow-xl backdrop-blur-xl ${t.panel}`}>
          <div className="grid grid-cols-[18px_1fr] gap-y-1.5">
            <span className={subtle}>X</span>
            <span className="font-mono">{currentPosition[0].toFixed(3)}</span>
            <span className={subtle}>Y</span>
            <span className="font-mono">{currentPosition[1].toFixed(3)}</span>
            <span className={subtle}>Z</span>
            <span className="font-mono">{currentPosition[2].toFixed(3)}</span>
            <span className={subtle}>速</span>
            <span className="font-mono">{currentSpeed.toFixed(1)} mm/s</span>
          </div>
        </div>
      </div>
    </>
  );
}

function PlaybackButton({
  icon: Icon,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="rounded-full border border-[#d1d5db] bg-white/90 p-2 text-[#374151] shadow-sm transition-colors hover:bg-white dark:border-white/10 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15"
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
