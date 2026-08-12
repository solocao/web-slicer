import React from 'react';
import { FilamentSlot, Plate, Model3D, PrinterProfile } from '../types';
import {
  Layers,
  Eye,
  EyeOff,
  Trash2,
  Plus,
  Box,
  ChevronRight,
  ChevronDown,
  Droplet,
  Cpu,
  Edit3,
  Download,
  Move,
  MoreHorizontal,
  Minus,
  Save,
  Settings as SettingsIcon,
  Sparkles,
  Droplets
} from 'lucide-react';

interface LeftSidebarProps {
  plates: Plate[];
  activePlateId: string;
  setActivePlateId: (id: string) => void;
  filaments: FilamentSlot[];
  setFilaments: React.Dispatch<React.SetStateAction<FilamentSlot[]>>;
  models: Model3D[];
  selectedModelId: string | null;
  setSelectedModelId: (id: string | null) => void;
  onDeleteModel: (id: string) => void;
  onToggleModelVisibility: (id: string) => void;
  onAddPlate: () => void;
  isDarkMode: boolean;
  activePrinter: PrinterProfile;
}

// Helper: calculate text color (white/black) based on background brightness
function getContrastTextColor(hexColor: string): string {
  const hex = hexColor.replace('#', '');
  const r = parseInt(hex.substr(0, 2), 16);
  const g = parseInt(hex.substr(2, 2), 16);
  const b = parseInt(hex.substr(4, 2), 16);
  // YIQ formula gives perceptual brightness
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 140 ? '#1d1d1f' : '#ffffff';
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  plates,
  activePlateId,
  setActivePlateId,
  filaments,
  setFilaments,
  models,
  selectedModelId,
  setSelectedModelId,
  onDeleteModel,
  onToggleModelVisibility,
  onAddPlate,
  isDarkMode,
  activePrinter
}) => {
  const activePlateModels = models.filter((m) => m.plateId === activePlateId);
  const selectedModelData = models.find((m) => m.id === selectedModelId) || null;

  const handleColorChange = (slotId: number, newColor: string) => {
    setFilaments((prev) =>
      prev.map((f) => (f.id === slotId ? { ...f, color: newColor } : f))
    );
  };

  // Shared class tokens
  const labelClass = `text-[11px] font-semibold mb-2 ${
    isDarkMode ? 'text-slate-200' : 'text-gray-700'
  }`;
  const labelDescClass = `text-[10px] font-normal ${
    isDarkMode ? 'text-slate-500' : 'text-gray-400'
  }`;

  return (
    <aside className={`w-72 border-r flex flex-col z-10 select-none shrink-0 transition-all duration-200 overflow-y-auto ${
      isDarkMode
        ? 'bg-[#16181d] border-white/10 text-slate-200'
        : 'bg-white border-[#e5e7eb] text-[#1d1d1f]'
    }`}>
      <div className="flex-1 p-4 space-y-5">

        {/* ============ Section 1: Printers ============ */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <div className={labelClass}>打印机</div>
            <button
              onClick={onAddPlate}
              className={`p-0.5 rounded transition-colors ${
                isDarkMode ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-gray-100 text-gray-500'
              }`}
              title="添加打印机"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className={`flex items-center justify-between px-2.5 py-2 rounded-lg border ${
            isDarkMode ? 'bg-white/5 border-white/10' : 'bg-[#f8f9fa] border-[#e5e7eb]'
          }`}>
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span className="text-xs font-medium truncate">{activePrinter.name}</span>
            </div>
            <ChevronRight className={`w-3 h-3 ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`} />
          </div>
        </section>

        {/* ============ Section 2: Build Plates ============ */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <div className={labelClass}>构建板</div>
            <span className={`text-[10px] font-mono ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
              {plates.length} 个
            </span>
          </div>
          <div className="space-y-1">
            {plates.map((plate) => {
              const isCurrent = plate.id === activePlateId;
              const plateModelCount = models.filter((m) => m.plateId === plate.id).length;
              return (
                <button
                  key={plate.id}
                  onClick={() => setActivePlateId(plate.id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between transition-colors text-xs ${
                    isCurrent
                      ? isDarkMode ? 'bg-white/10 text-white font-semibold' : 'bg-[#10b981]/10 text-[#10b981] font-semibold'
                      : isDarkMode ? 'hover:bg-white/5 text-slate-300' : 'hover:bg-gray-100 text-gray-700'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Layers className={`w-3.5 h-3.5 shrink-0 ${isCurrent ? 'text-[#10b981]' : isDarkMode ? 'text-slate-500' : 'text-gray-400'}`} />
                    <span className="truncate">{plate.name}</span>
                  </div>
                  <span className={`text-[10px] font-mono ${isCurrent ? 'text-[#10b981]' : isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                    {plateModelCount}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* ============ Section 3: Filament Manager (Bambu Lab-style) ============ */}
        <section>
          {/* Header row */}
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className={`w-3.5 h-3.5 ${isDarkMode ? 'text-[#10b981]' : 'text-[#10b981]'}`} />
              <div className={labelClass}>耗材列表</div>
            </div>
            <div className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold flex items-center gap-1 ${
              isDarkMode ? 'bg-white/5 text-slate-300 border border-white/10' : 'bg-[#f8f9fa] text-gray-600 border border-[#e5e7eb]'
            }`}>
              <Droplets className="w-2.5 h-2.5" />
              <span>冲刷体积</span>
            </div>
          </div>

          {/* Sub-header row: "耗材丝" + action icons */}
          <div className={`flex items-center justify-between mb-2 px-1 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
            <span className="text-[10px] font-medium">耗材丝</span>
            <div className="flex items-center gap-1.5">
              <button
                className={`p-0.5 rounded transition-colors ${isDarkMode ? 'hover:bg-white/10' : 'hover:bg-gray-100'}`}
                title="添加耗材"
              >
                <Plus className="w-3 h-3" />
              </button>
              <button
                className={`p-0.5 rounded transition-colors ${isDarkMode ? 'hover:bg-white/10' : 'hover:bg-gray-100'}`}
                title="减少耗材"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                className={`p-0.5 rounded transition-colors ${isDarkMode ? 'hover:bg-white/10' : 'hover:bg-gray-100'}`}
                title="耗材库"
              >
                <Save className="w-3 h-3" />
              </button>
              <button
                className={`p-0.5 rounded transition-colors ${isDarkMode ? 'hover:bg-white/10' : 'hover:bg-gray-100'}`}
                title="设置"
              >
                <SettingsIcon className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Filament grid: 2 columns */}
          <div className="grid grid-cols-2 gap-1.5">
            {filaments.map((slot) => (
              <div
                key={slot.id}
                className={`flex items-center gap-1.5 px-1.5 py-1 rounded-md border transition-colors group ${
                  isDarkMode
                    ? 'bg-white/5 border-white/10 hover:bg-white/10'
                    : 'bg-white border-[#e5e7eb] hover:border-gray-300 hover:bg-gray-50'
                }`}
              >
                {/* Numbered color square */}
                <div className="relative group/swatch shrink-0">
                  <input
                    type="color"
                    value={slot.color}
                    onChange={(e) => handleColorChange(slot.id, e.target.value)}
                    className="opacity-0 absolute inset-0 w-full h-full cursor-pointer z-10"
                  />
                  <div
                    className="w-5 h-5 rounded-md border border-black/10 flex items-center justify-center font-bold text-[10px] shadow-xs cursor-pointer transition-transform hover:scale-105"
                    style={{
                      backgroundColor: slot.color,
                      color: getContrastTextColor(slot.color),
                    }}
                  >
                    {slot.id}
                  </div>
                </div>

                {/* Brand icon + material name (truncated) */}
                <div className="flex-1 min-w-0 flex items-center gap-1">
                  <Box className={`w-3 h-3 shrink-0 ${isDarkMode ? 'text-slate-400' : 'text-gray-400'}`} />
                  <span className={`text-[11px] font-medium truncate ${isDarkMode ? 'text-slate-200' : 'text-gray-800'}`}>
                    {slot.type}
                  </span>
                </div>

                {/* More menu (⋯) */}
                <button
                  className={`shrink-0 p-0.5 rounded transition-colors ${
                    isDarkMode ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-gray-100 text-gray-400'
                  }`}
                  title="更多选项"
                >
                  <MoreHorizontal className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          {/* Add mixed filament button */}
          <button
            className={`mt-2 w-full py-1.5 rounded-md text-xs font-medium transition-colors border border-dashed flex items-center justify-center gap-1 ${
              isDarkMode
                ? 'border-white/15 text-slate-400 hover:bg-white/5 hover:border-[#10b981]/40 hover:text-[#10b981]'
                : 'border-gray-300 text-gray-500 hover:bg-gray-50 hover:border-[#10b981]/40 hover:text-[#10b981]'
            }`}
          >
            <Plus className="w-3 h-3" />
            添加混色耗材
          </button>
        </section>

        {/* ============ Section 4: Object List (Models) ============ */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <div className={labelClass}>对象列表</div>
            <span className={`text-[10px] font-mono ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
              {activePlateModels.length} Items
            </span>
          </div>
          <div className="space-y-1">
            {activePlateModels.length === 0 ? (
              <div className={`text-center py-6 px-3 border border-dashed rounded-lg text-xs ${
                isDarkMode ? 'text-slate-500 border-slate-700' : 'text-gray-400 border-gray-300'
              }`}>
                <Box className="w-5 h-5 mx-auto mb-1.5 opacity-50" />
                <div>当前构建板为空</div>
                <div className={`text-[10px] mt-0.5 ${isDarkMode ? 'text-slate-600' : 'text-gray-400'}`}>请导入 3D 模型文件</div>
              </div>
            ) : (
              activePlateModels.map((model) => {
                const isSelected = model.id === selectedModelId;
                const assignedFilament = filaments.find((f) => f.id === model.filamentSlot) || filaments[0];
                return (
                  <div
                    key={model.id}
                    onClick={() => setSelectedModelId(model.id)}
                    className={`group px-2.5 py-2 rounded-lg flex items-center justify-between cursor-pointer transition-colors ${
                      isSelected
                        ? isDarkMode ? 'bg-white/10' : 'bg-[#10b981]/8 ring-1 ring-[#10b981]/30'
                        : isDarkMode ? 'hover:bg-white/5' : 'hover:bg-gray-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div
                        className="w-3 h-3 rounded-sm shrink-0 border border-black/10"
                        style={{ backgroundColor: model.color || assignedFilament.color }}
                        title={`AMS #${model.filamentSlot}`}
                      />
                      <div className="min-w-0">
                        <div className={`text-xs truncate ${isSelected ? 'font-semibold' : 'font-medium'} ${
                          isDarkMode ? 'text-slate-100' : 'text-gray-800'
                        }`}>
                          {model.name}
                        </div>
                        <div className={`text-[10px] font-mono ${
                          isDarkMode ? 'text-slate-500' : 'text-gray-400'
                        }`}>
                          {model.dimensions ? `${model.dimensions[0]}×${model.dimensions[1]}×${model.dimensions[2]}mm` : 'Standard'}
                        </div>
                      </div>
                    </div>
                    <div className={`flex items-center gap-1 ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} transition-opacity`}>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleModelVisibility(model.id);
                        }}
                        className={`p-1 rounded transition-colors ${
                          isDarkMode ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-gray-200 text-gray-500'
                        }`}
                        title={model.visible ? '隐藏' : '显示'}
                      >
                        {model.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-red-400" />}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteModel(model.id);
                        }}
                        className={`p-1 rounded transition-colors ${
                          isDarkMode ? 'hover:bg-red-500/10 text-slate-400 hover:text-red-400' : 'hover:bg-red-50 text-gray-500 hover:text-red-500'
                        }`}
                        title="删除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* ============ Section 5: Model Operations (Position/Rotation/Scale) ============ */}
        {selectedModelData && (
          <section>
            <div className={labelClass}>模型操作</div>
            <div className={`mt-2 grid grid-cols-3 gap-1 text-[10px] ${
              isDarkMode ? 'text-slate-400' : 'text-gray-500'
            }`}>
              <div className="text-center font-mono">位置</div>
              <div className="text-center font-mono">旋转</div>
              <div className="text-center font-mono">缩放</div>
            </div>
            <div className={`mt-1 grid grid-cols-3 gap-1 text-xs font-mono font-semibold ${
              isDarkMode ? 'text-slate-200' : 'text-gray-800'
            }`}>
              <div className="text-center">{selectedModelData.position[0].toFixed(2)}, {selectedModelData.position[1].toFixed(2)}, {selectedModelData.position[2].toFixed(2)}</div>
              <div className="text-center">{selectedModelData.rotation[0].toFixed(0)}, {selectedModelData.rotation[1].toFixed(0)}, {selectedModelData.rotation[2].toFixed(0)}</div>
              <div className="text-center">{(selectedModelData.scale[0] * 100).toFixed(0)}, {(selectedModelData.scale[1] * 100).toFixed(0)}, {(selectedModelData.scale[2] * 100).toFixed(0)}</div>
            </div>
            <div className={`mt-2 flex items-center gap-2 text-[10px] ${
              isDarkMode ? 'text-slate-400' : 'text-gray-500'
            }`}>
              <input
                type="checkbox"
                checked={selectedModelData.locked}
                readOnly
                className="w-3 h-3 accent-[#10b981]"
              />
              <span>等比例缩放</span>
            </div>
            <button
              onClick={onAddPlate}
              className={`mt-3 w-full py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                isDarkMode
                  ? 'bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10'
                  : 'bg-white hover:bg-gray-50 text-[#10b981] border border-[#10b981]'
              }`}
            >
              重置
            </button>
          </section>
        )}
      </div>
    </aside>
  );
};