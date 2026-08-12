import React from 'react';
import { SliceResult } from '../types';
import {
  Play,
  Download,
  Send,
  Clock,
  Weight,
  Ruler,
  DollarSign,
  Sparkles,
  RotateCcw,
  Cpu
} from 'lucide-react';

interface SliceBottomBarProps {
  sliceResult: SliceResult;
  onStartSlice: () => void;
  onExportGCode: () => void;
  onSendToPrinter: () => void;
  isDarkMode: boolean;
  viewMode: 'prepare' | 'preview' | 'device';
}

export const SliceBottomBar: React.FC<SliceBottomBarProps> = ({
  sliceResult,
  onStartSlice,
  onExportGCode,
  onSendToPrinter,
  isDarkMode,
  viewMode
}) => {
  if (viewMode === 'device') return null;

  return (
    <div className={`absolute bottom-4 left-1/2 -translate-x-1/2 z-20 select-none w-[min(720px,calc(100%-2rem))]`}>
      <div className={`px-4 py-2.5 rounded-2xl border flex items-center justify-between shadow-xl backdrop-blur-2xl transition-colors ${
        isDarkMode
          ? 'bg-[#16181d]/95 border-white/10 text-slate-100'
          : 'bg-white/95 border-[#e5e7eb] text-[#1d1d1f]'
      }`}>

        {/* Left: Stats Pills */}
        {sliceResult.isSlicing ? (
          /* Slicing Progress */
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <Cpu className="w-4 h-4 text-[#10b981] animate-spin shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="flex justify-between text-xs font-medium mb-1">
                <span className="text-[#10b981]">正在生成 G-Code 工具路径...</span>
                <span className="font-mono">{sliceResult.progress}%</span>
              </div>
              <div className={`w-full h-1 rounded-full overflow-hidden ${isDarkMode ? 'bg-white/10' : 'bg-gray-200'}`}>
                <div
                  className="bg-[#10b981] h-full transition-all duration-200"
                  style={{ width: `${sliceResult.progress}%` }}
                />
              </div>
            </div>
          </div>
        ) : sliceResult.isSliced ? (
          /* Sliced Stats Pills (Creality style) */
          <div className="flex items-center gap-1 flex-1">
            <StatPill
              icon={<Clock className="w-3.5 h-3.5" />}
              label="打印时间"
              value={`${Math.floor(sliceResult.estimatedTimeMinutes / 60)}h ${sliceResult.estimatedTimeMinutes % 60}m`}
              color="text-[#10b981]"
              isDarkMode={isDarkMode}
            />
            <StatPill
              icon={<Ruler className="w-3.5 h-3.5" />}
              label="耗材用量"
              value={`${sliceResult.filamentLengthMeters} m`}
              color="text-blue-500"
              isDarkMode={isDarkMode}
            />
            <StatPill
              icon={<Weight className="w-3.5 h-3.5" />}
              label="预估重量"
              value={`${sliceResult.filamentWeightGrams.toFixed(1)} g`}
              color="text-purple-500"
              isDarkMode={isDarkMode}
            />
            <StatPill
              icon={<DollarSign className="w-3.5 h-3.5" />}
              label="成本预估"
              value={`¥${(sliceResult.estimatedCostUSD * 7.3).toFixed(2)}`}
              color="text-amber-500"
              isDarkMode={isDarkMode}
            />
          </div>
        ) : (
          /* Unsliced Prompt */
          <div className={`flex items-center gap-2 text-xs ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
            <Sparkles className="w-3.5 h-3.5 text-[#10b981] animate-pulse" />
            <span>模型已就绪，点击「切片」按钮开始计算线轨路径</span>
          </div>
        )}

        {/* Divider */}
        <div className={`mx-3 h-8 w-px shrink-0 ${isDarkMode ? 'bg-white/10' : 'bg-gray-200'}`} />

        {/* Right: Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          {sliceResult.isSliced && !sliceResult.isSlicing ? (
            <>
              <button
                onClick={onStartSlice}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  isDarkMode
                    ? 'text-slate-300 hover:bg-white/5'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
                title="重新计算切片"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重新切片</span>
              </button>
              <button
                onClick={onExportGCode}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  isDarkMode
                    ? 'text-slate-300 hover:bg-white/5'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>导出 G-Code</span>
              </button>
              <button
                onClick={onSendToPrinter}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#10b981] hover:bg-[#059669] text-white shadow-sm transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>发送至打印机</span>
              </button>
            </>
          ) : (
            <button
              onClick={onStartSlice}
              disabled={sliceResult.isSlicing}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white shadow-sm transition-colors ${
                sliceResult.isSlicing
                  ? 'bg-gray-400 cursor-not-allowed opacity-60'
                  : 'bg-[#10b981] hover:bg-[#059669]'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>Slice Plate (开始切片)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// Reusable stat pill component (Creality-style)
const StatPill: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
  isDarkMode: boolean;
}> = ({ icon, label, value, color, isDarkMode }) => (
  <div className={`flex items-center gap-2 px-2.5 py-1 rounded-lg ${isDarkMode ? 'hover:bg-white/5' : 'hover:bg-gray-50'} transition-colors`}>
    <div className={color}>{icon}</div>
    <div className="leading-tight">
      <div className={`text-[10px] font-medium ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>{label}</div>
      <div className={`text-xs font-bold font-mono ${isDarkMode ? 'text-slate-100' : 'text-gray-800'}`}>{value}</div>
    </div>
  </div>
);