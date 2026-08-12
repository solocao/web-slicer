import React, { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, ChevronUp, ChevronDown, Layers } from 'lucide-react';

interface LayerSliderProps {
  activeLayer: number;
  setActiveLayer: React.Dispatch<React.SetStateAction<number>>;
  totalLayers: number;
  layerHeight: number;
  isDarkMode: boolean;
}

export const LayerSlider: React.FC<LayerSliderProps> = ({
  activeLayer,
  setActiveLayer,
  totalLayers,
  layerHeight,
  isDarkMode
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState<1 | 2 | 5>(2);

  // Auto-play layer animation loop
  useEffect(() => {
    let interval: any;
    if (isPlaying) {
      interval = setInterval(() => {
        setActiveLayer((prev) => {
          if (prev >= totalLayers) {
            setIsPlaying(false);
            return totalLayers;
          }
          return prev + 1;
        });
      }, 100 / playSpeed);
    }
    return () => clearInterval(interval);
  }, [isPlaying, totalLayers, playSpeed, setActiveLayer]);

  const currentHeightMm = (activeLayer * layerHeight).toFixed(2);
  const totalHeightMm = (totalLayers * layerHeight).toFixed(2);

  return (
    <div className={`absolute right-4 top-24 bottom-24 z-20 w-16 p-2 rounded-2xl border flex flex-col items-center justify-between shadow-2xl backdrop-blur-xl select-none animate-in slide-in-from-right-4 duration-300 ${
      isDarkMode 
        ? 'bg-slate-900/90 border-slate-700/80 text-slate-100' 
        : 'bg-white/90 border-slate-200 text-slate-800'
    }`}>
      {/* Top Height Badge */}
      <div className="flex flex-col items-center text-center space-y-0.5">
        <span className="text-[10px] font-bold text-orange-500 font-mono">
          {currentHeightMm} mm
        </span>
        <span className="text-[9px] text-slate-400 font-mono">
          / {totalHeightMm}mm
        </span>
      </div>

      {/* Layer Step Up Button */}
      <button
        onClick={() => setActiveLayer(Math.min(totalLayers, activeLayer + 1))}
        className={`p-1 rounded-lg transition-colors ${
          isDarkMode ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-700'
        }`}
        title="上一层 (+1 Layer)"
      >
        <ChevronUp className="w-4 h-4" />
      </button>

      {/* Vertical Slider Bar */}
      <div className="flex-1 my-2 flex items-center justify-center relative w-full">
        <input
          type="range"
          min="1"
          max={totalLayers}
          value={activeLayer}
          onChange={(e) => setActiveLayer(parseInt(e.target.value))}
          className="h-full -rotate-90 w-44 origin-center accent-orange-500 cursor-pointer"
        />
      </div>

      {/* Layer Step Down Button */}
      <button
        onClick={() => setActiveLayer(Math.max(1, activeLayer - 1))}
        className={`p-1 rounded-lg transition-colors ${
          isDarkMode ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-700'
        }`}
        title="下一层 (-1 Layer)"
      >
        <ChevronDown className="w-4 h-4" />
      </button>

      {/* Play / Pause Toggle Button */}
      <div className="flex flex-col items-center space-y-1 pt-1 border-t border-slate-700/40 w-full">
        <button
          onClick={() => {
            if (activeLayer >= totalLayers) setActiveLayer(1);
            setIsPlaying(!isPlaying);
          }}
          className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-md transition-all ${
            isPlaying 
              ? 'bg-amber-500 text-white animate-pulse' 
              : 'bg-orange-500 hover:bg-orange-600 text-white'
          }`}
          title={isPlaying ? '暂停切片路径预览' : '播放层构建过程动画'}
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>

        <span className="text-[9px] font-mono font-bold text-slate-400">
          L{activeLayer}
        </span>
      </div>
    </div>
  );
};
