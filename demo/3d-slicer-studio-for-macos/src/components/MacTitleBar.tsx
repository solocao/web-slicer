import React from 'react';
import { ViewMode, PrinterProfile } from '../types';
import {
  Printer,
  Sun,
  Moon,
  Wifi,
  ChevronDown,
  Sparkles,
  FolderOpen,
  Save,
  Cpu,
  Activity
} from 'lucide-react';

interface MacTitleBarProps {
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  activePrinter: PrinterProfile;
  printers: PrinterProfile[];
  setActivePrinter: (p: PrinterProfile) => void;
  isDarkMode: boolean;
  setIsDarkMode: (val: boolean) => void;
  onOpenCommandPalette: () => void;
  onOpenSampleModal: () => void;
  isSliced: boolean;
  onStartSlice: () => void;
}

export const MacTitleBar: React.FC<MacTitleBarProps> = ({
  viewMode,
  setViewMode,
  activePrinter,
  printers,
  setActivePrinter,
  isDarkMode,
  setIsDarkMode,
  onOpenCommandPalette,
  onOpenSampleModal,
  isSliced,
  onStartSlice,
}) => {
  const [showPrinterDropdown, setShowPrinterDropdown] = React.useState(false);

  const navTabs: { id: ViewMode | 'project'; label: string }[] = [
    { id: 'prepare', label: '准备' },
    { id: 'preview', label: '预览' },
    { id: 'device', label: '设备' },
    { id: 'project', label: '项目' },
  ];

  return (
    <header className={`h-12 border-b flex items-center justify-between px-3 select-none z-50 shrink-0 transition-colors duration-200 ${
      isDarkMode
        ? 'bg-[#16181d] border-white/10 text-slate-100'
        : 'bg-white border-[#e5e7eb] text-[#1d1d1f]'
    }`}>
      {/* Left: Brand Mark & Navigation */}
      <div className="flex items-center gap-2">
        {/* macOS Traffic Lights */}
        <div className="flex items-center gap-1.5 mr-1">
          <button title="关闭 (Close)" className="w-3 h-3 rounded-full bg-[#ff5f57] border border-[#e0443e]" />
          <button title="最小化 (Minimize)" className="w-3 h-3 rounded-full bg-[#ffbd2e] border border-[#dea123]" />
          <button title="全屏 (Fullscreen)" className="w-3 h-3 rounded-full bg-[#28c940] border border-[#1aab29]" />
        </div>

        {/* Brand Mark */}
        <div className="flex items-center gap-1.5 mr-3">
          <div className="w-6 h-6 rounded-md bg-gradient-to-br from-[#10b981] to-[#059669] flex items-center justify-center text-white">
            <Cpu className="w-3.5 h-3.5" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-sm font-bold tracking-tight">Slicer Studio</span>
            <span className="text-[9px] font-semibold text-gray-400 px-1 py-0.5 rounded bg-gray-100 dark:bg-slate-800">Beta</span>
          </div>
        </div>

        {/* Primary Nav Tabs */}
        <nav className="flex items-center gap-1">
          {navTabs.map((tab) => {
            const active = tab.id === 'project' ? false : viewMode === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  if (tab.id !== 'project') setViewMode(tab.id);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  active
                    ? isDarkMode ? 'bg-white/10 text-white' : 'bg-[#10b981]/10 text-[#10b981] font-semibold'
                    : isDarkMode ? 'text-slate-400 hover:text-slate-100 hover:bg-white/5' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Right: Printer Selector + Primary Actions */}
      <div className="flex items-center gap-1.5">
        {/* Printer Selector */}
        <div className="relative">
          <button
            onClick={() => setShowPrinterDropdown(!showPrinterDropdown)}
            className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md transition-colors border ${
              isDarkMode
                ? 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-200'
                : 'bg-white border-[#e5e7eb] hover:bg-gray-50 text-gray-700'
            }`}
          >
            <div className={`w-1.5 h-1.5 rounded-full ${activePrinter.connectionStatus === 'connected' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            <Printer className="w-3.5 h-3.5 text-[#10b981]" />
            <span className="font-medium max-w-[120px] truncate">{activePrinter.name}</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>

          {showPrinterDropdown && (
            <div className={`absolute top-full right-0 mt-1 w-64 rounded-xl shadow-2xl border p-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150 ${
              isDarkMode
                ? 'bg-[#1c1c1e]/95 border-white/10 text-slate-200 backdrop-blur-2xl'
                : 'bg-white border-[#e5e7eb] text-gray-800 backdrop-blur-2xl shadow-lg'
            }`}>
              <div className={`text-[10px] font-semibold px-2 py-1 uppercase tracking-wider ${
                isDarkMode ? 'text-slate-400' : 'text-gray-400'
              }`}>
                选择 3D 打印机
              </div>
              {printers.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setActivePrinter(p);
                    setShowPrinterDropdown(false);
                  }}
                  className={`w-full text-left text-xs px-2.5 py-1.5 rounded-lg flex items-center justify-between transition-colors ${
                    activePrinter.id === p.id
                      ? 'bg-[#10b981] text-white font-medium'
                      : isDarkMode ? 'hover:bg-white/5' : 'hover:bg-gray-100'
                  }`}
                >
                  <div>
                    <div>{p.name}</div>
                    <div className={`text-[10px] ${activePrinter.id === p.id ? 'text-emerald-100' : isDarkMode ? 'text-slate-400' : 'text-gray-400'}`}>
                      {p.bedSize.join('×')} mm · {p.plateType}
                    </div>
                  </div>
                  <Wifi className={`w-3 h-3 ${p.connectionStatus === 'connected' ? 'text-emerald-400' : isDarkMode ? 'text-slate-500' : 'text-gray-400'}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Open Button */}
        <button
          onClick={onOpenSampleModal}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
            isDarkMode
              ? 'text-slate-300 hover:bg-white/5'
              : 'text-gray-700 hover:bg-gray-100'
          }`}
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">打开</span>
        </button>

        {/* Save Button */}
        <button
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
            isDarkMode
              ? 'text-slate-300 hover:bg-white/5'
              : 'text-gray-700 hover:bg-gray-100'
          }`}
        >
          <Save className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">保存</span>
        </button>

        {/* Theme Toggle */}
        <button
          onClick={() => setIsDarkMode(!isDarkMode)}
          className={`p-1.5 rounded-md transition-colors ${
            isDarkMode ? 'hover:bg-white/5 text-yellow-400' : 'hover:bg-gray-100 text-gray-600'
          }`}
          title={isDarkMode ? '切换浅色模式' : '切换深色模式'}
        >
          {isDarkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        {/* Slice Plate Primary Button (Creality-style green) */}
        <button
          onClick={onStartSlice}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold bg-[#10b981] hover:bg-[#059669] text-white shadow-sm transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>切片</span>
        </button>

        {/* User Avatar (Creality-style) */}
        <button
          className={`ml-1 w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
            isDarkMode ? 'bg-white/10 hover:bg-white/15' : 'bg-gray-100 hover:bg-gray-200'
          }`}
        >
          <Activity className={`w-3.5 h-3.5 ${isDarkMode ? 'text-slate-300' : 'text-gray-600'}`} />
        </button>
      </div>
    </header>
  );
};