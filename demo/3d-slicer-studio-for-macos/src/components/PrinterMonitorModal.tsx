import React, { useState, useEffect } from 'react';
import { PrinterProfile } from '../types';
import { 
  Printer, 
  Video, 
  Thermometer, 
  Wind, 
  Sun, 
  Play, 
  Pause, 
  Square, 
  RotateCcw, 
  Wifi, 
  X,
  Gauge,
  CheckCircle2,
  Sparkles,
  Zap,
  Activity
} from 'lucide-react';

interface PrinterMonitorModalProps {
  printer: PrinterProfile;
  isOpen: boolean;
  onClose: () => void;
  isDarkMode: boolean;
}

export const PrinterMonitorModal: React.FC<PrinterMonitorModalProps> = ({
  printer,
  isOpen,
  onClose,
  isDarkMode
}) => {
  const [isPrinting, setIsPrinting] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(68);
  const [nozzleTemp, setNozzleTemp] = useState(219.8);
  const [bedTemp, setBedTemp] = useState(60.1);
  const [lightOn, setLightOn] = useState(true);
  const [fanSpeed, setFanSpeed] = useState(100);
  const [printSpeedMode, setPrintSpeedMode] = useState<'Standard' | 'Silent' | 'Sport' | 'Ludicrous'>('Standard');

  // Simulate temperature fluctuations & live printing progress
  useEffect(() => {
    if (!isOpen || !isPrinting || isPaused) return;

    const interval = setInterval(() => {
      setNozzleTemp(220 + (Math.random() - 0.5) * 0.8);
      setBedTemp(60 + (Math.random() - 0.5) * 0.4);
      setProgress((prev) => (prev >= 100 ? 100 : prev + 0.1));
    }, 1500);

    return () => clearInterval(interval);
  }, [isOpen, isPrinting, isPaused]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200 select-none">
      <div className={`w-full max-w-4xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col ${
        isDarkMode 
          ? 'bg-slate-900 border-slate-700 text-slate-100' 
          : 'bg-white border-slate-200 text-slate-800'
      }`}>
        {/* macOS Window Header */}
        <div className={`px-4 py-3 border-b flex items-center justify-between ${
          isDarkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-100 border-slate-200'
        }`}>
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2">
              <button onClick={onClose} className="w-3 h-3 rounded-full bg-red-500 hover:bg-red-600 transition-all" />
              <button className="w-3 h-3 rounded-full bg-yellow-500 hover:bg-yellow-600 transition-all" />
              <button className="w-3 h-3 rounded-full bg-green-500 hover:bg-green-600 transition-all" />
            </div>
            <div className="flex items-center space-x-2 text-xs font-semibold">
              <Printer className="w-4 h-4 text-orange-500" />
              <span>{printer.name} • 实时打印监视器</span>
            </div>
          </div>

          <div className="flex items-center space-x-2 text-xs font-mono">
            <span className="flex items-center space-x-1 text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              <Wifi className="w-3 h-3" />
              <span>{printer.ipAddress}</span>
            </span>
            <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-800 transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
          
          {/* Left Column: Simulated Camera Feed & Layer Progress */}
          <div className="md:col-span-7 space-y-4">
            <div className="relative rounded-2xl overflow-hidden border border-slate-700 aspect-video bg-black flex items-center justify-center group shadow-xl">
              {/* Simulated Live Camera Stream Frame */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40 z-10" />

              {/* Nozzle Printing Visual Animation */}
              <div className="relative z-0 flex flex-col items-center">
                <div className="w-16 h-12 border-t-4 border-orange-500 rounded-t-lg bg-slate-800 flex items-center justify-center animate-bounce-subtle">
                  <Activity className="w-6 h-6 text-orange-400 animate-pulse" />
                </div>
                <div className="w-1 h-8 bg-amber-400 animate-pulse" />
                <div className="w-24 h-1 bg-gradient-to-r from-orange-500 via-amber-400 to-emerald-400 rounded-full shadow-lg shadow-orange-500/50" />
              </div>

              {/* Camera Overlay Badges */}
              <div className="absolute top-3 left-3 z-20 flex items-center space-x-2">
                <span className="flex items-center space-x-1 px-2 py-0.5 rounded-md bg-red-600/90 text-white text-[10px] font-bold tracking-wider uppercase shadow-md">
                  <Video className="w-3 h-3 animate-pulse" />
                  <span>LIVE 1080P</span>
                </span>
                {lightOn && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/80 text-black text-[10px] font-bold">
                    腔体灯: ON
                  </span>
                )}
              </div>

              <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between text-xs text-white">
                <div className="font-mono font-medium">
                  模型: 3D_Benchy_V2.stl
                </div>
                <div className="font-mono text-emerald-400 font-bold">
                  层 170 / 250
                </div>
              </div>
            </div>

            {/* Quick Controls below camera */}
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setLightOn(!lightOn)}
                  className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                    lightOn 
                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-400' 
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>照明灯</span>
                </button>

                <div className="flex items-center space-x-1 bg-slate-800 p-1 rounded-xl border border-slate-700 text-[10px]">
                  <span className="px-1.5 text-slate-400 font-bold">速度:</span>
                  {(['Standard', 'Silent', 'Sport', 'Ludicrous'] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => setPrintSpeedMode(m)}
                      className={`px-2 py-0.5 rounded-lg font-bold transition-all ${
                        printSpeedMode === m ? 'bg-orange-500 text-white' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Telemetry & Controls */}
          <div className="md:col-span-5 space-y-4">
            
            {/* Progress Card */}
            <div className={`p-4 rounded-2xl border ${
              isDarkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-100 border-slate-200'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">
                  打印状态 (Progress)
                </span>
                <span className="text-xs font-mono font-bold text-orange-500">
                  {progress.toFixed(1)}%
                </span>
              </div>

              <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden mb-3">
                <div
                  className="bg-gradient-to-r from-orange-500 via-amber-400 to-emerald-400 h-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="p-2 rounded-xl bg-slate-900/40 border border-slate-800">
                  <div className="text-[10px] text-slate-400">已耗时</div>
                  <div className="font-bold">1h 14m</div>
                </div>
                <div className="p-2 rounded-xl bg-slate-900/40 border border-slate-800">
                  <div className="text-[10px] text-slate-400">剩余时间</div>
                  <div className="font-bold text-orange-400">32m 10s</div>
                </div>
              </div>
            </div>

            {/* Temperatures Telemetry */}
            <div className="grid grid-cols-2 gap-3">
              <div className={`p-3 rounded-2xl border ${
                isDarkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-100 border-slate-200'
              }`}>
                <div className="flex items-center space-x-1.5 text-xs text-orange-400 font-bold mb-1">
                  <Thermometer className="w-4 h-4" />
                  <span>喷头温度 (Nozzle)</span>
                </div>
                <div className="text-xl font-bold font-mono">
                  {nozzleTemp.toFixed(1)}°C
                </div>
                <div className="text-[10px] text-slate-400 font-mono">
                  目标: 220.0°C
                </div>
              </div>

              <div className={`p-3 rounded-2xl border ${
                isDarkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-100 border-slate-200'
              }`}>
                <div className="flex items-center space-x-1.5 text-xs text-emerald-400 font-bold mb-1">
                  <Thermometer className="w-4 h-4" />
                  <span>热床温度 (Bed)</span>
                </div>
                <div className="text-xl font-bold font-mono">
                  {bedTemp.toFixed(1)}°C
                </div>
                <div className="text-[10px] text-slate-400 font-mono">
                  目标: 60.0°C
                </div>
              </div>
            </div>

            {/* Main Action Buttons */}
            <div className="space-y-2 pt-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setIsPaused(!isPaused)}
                  className={`py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1.5 shadow-md transition-all ${
                    isPaused 
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white' 
                      : 'bg-amber-500 hover:bg-amber-600 text-white'
                  }`}
                >
                  {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  <span>{isPaused ? '恢复打印' : '暂停任务'}</span>
                </button>

                <button
                  onClick={() => {
                    setIsPrinting(false);
                    setProgress(0);
                  }}
                  className="py-2.5 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white flex items-center justify-center space-x-1.5 shadow-md transition-all"
                >
                  <Square className="w-4 h-4" />
                  <span>终止打印</span>
                </button>
              </div>

              <button
                onClick={onClose}
                className="w-full py-2 rounded-xl text-xs font-medium border border-slate-700 hover:bg-slate-800 transition-colors"
              >
                返回切片视图
              </button>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};
