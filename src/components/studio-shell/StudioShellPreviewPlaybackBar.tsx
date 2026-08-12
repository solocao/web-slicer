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
  const controlIcon = theme === "dark" ? "text-slate-100" : "text-slate-800";
  const divider = theme === "dark" ? "bg-white/12" : "bg-slate-200";

  return (
    <>
      <div className="pointer-events-none absolute bottom-4 left-1/2 z-[25] w-[min(800px,calc(100%-4rem))] -translate-x-1/2">
        <div className={`pointer-events-auto flex flex-col rounded-2xl border border-white/20 px-4 py-3 shadow-lg backdrop-blur-md ${theme === "dark" ? "bg-slate-900/90" : "bg-white/90"}`}>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <PlaybackButton
                icon={playing ? Pause : Play}
                onClick={togglePlayback}
                title={playing ? "暂停播放" : "开始播放"}
                iconClassName={controlIcon}
              />
              <span className={`mx-1 h-5 w-px ${divider}`} />
              <PlaybackButton
                icon={SkipBack}
                onClick={() => stepBy(-1)}
                title="上一步"
                iconClassName={controlIcon}
              />
              <PlaybackButton
                icon={SkipForward}
                onClick={() => stepBy(1)}
                title="下一步"
                iconClassName={controlIcon}
              />
              <span className={`mx-1 h-5 w-px ${divider}`} />
              <PlaybackButton
                icon={RotateCcw}
                onClick={resetPlayback}
                title="重置播放"
                iconClassName={controlIcon}
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center justify-between text-[10px] font-bold">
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

            <div className="flex items-center gap-3 border-l border-gray-200 pl-3 dark:border-white/10">
              <div className="flex flex-col items-end">
                <span className={`text-[10px] font-bold uppercase tracking-wider ${subtle}`}>播放速度</span>
                <select
                  value={String(playbackSpeed)}
                  onChange={(e) => setPlaybackSpeed(Number(e.target.value) as 0.5 | 1 | 2 | 5 | 10)}
                  className={`h-7 rounded border bg-transparent px-2 text-[10px] font-bold outline-none ${t.input}`}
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
                <span className="text-[11px] font-bold font-mono">{formatDuration(elapsedTime)}</span>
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
  title,
  iconClassName,
}: {
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  title?: string;
  iconClassName?: string;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-black/4"
    >
      <Icon className={`h-[20px] w-[20px] stroke-[2.05] ${iconClassName ?? "text-current"}`} />
    </button>
  );
}
