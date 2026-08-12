import React from 'react';
import { SlicerSettings, Model3D, PrinterProfile } from '../types';
import { PRESET_SETTINGS } from '../data/defaultData';
import {
  Sliders,
  ChevronDown,
  RotateCcw,
  Info,
  Settings2,
  Layers as LayersIcon,
  Grid3X3,
  ShieldCheck,
  Gauge,
  Thermometer,
  Move3D,
  Square
} from 'lucide-react';

interface RightSidebarProps {
  settings: SlicerSettings;
  setSettings: React.Dispatch<React.SetStateAction<SlicerSettings>>;
  isDarkMode: boolean;
  selectedModel: Model3D | null;
  onUpdateModel: (id: string, updates: Partial<Model3D>) => void;
  activePrinter: PrinterProfile;
  setActivePrinter: (p: PrinterProfile) => void;
}

const TABS = [
  { id: 'process', label: '工艺', icon: Sliders },
  { id: 'quality', label: '质量', icon: Settings2 },
  { id: 'speed', label: '速度', icon: Gauge },
  { id: 'support', label: '支撑', icon: ShieldCheck },
  { id: 'cooling', label: '其他', icon: Thermometer },
] as const;

type TabId = typeof TABS[number]['id'];

// 热床类型选项 (Build Plate Types)
const PLATE_TYPES: { value: PrinterProfile['plateType']; label: string; desc: string; color: string }[] = [
  { value: 'PEI Textured', label: 'PEI 纹理', desc: '哑光质感，强附着', color: '#a8a29e' },
  { value: 'PEI Smooth', label: 'PEI 光面', desc: '光滑底面，适合光面件', color: '#cbd5e1' },
  { value: 'Engineering Plate', label: '工程板', desc: '高温工程材料专用', color: '#78716c' },
  { value: 'Cool Plate', label: '低温板', desc: 'PLA / TPU 低温打印', color: '#bfdbfe' },
];

export const RightSidebar: React.FC<RightSidebarProps> = ({
  settings,
  setSettings,
  isDarkMode,
  selectedModel,
  onUpdateModel,
  activePrinter,
  setActivePrinter
}) => {
  const [activeTab, setActiveTab] = React.useState<TabId>('process');

  const handlePresetChange = (presetKey: string) => {
    if (PRESET_SETTINGS[presetKey]) {
      setSettings(PRESET_SETTINGS[presetKey]);
    }
  };

  const handlePlateTypeChange = (plateType: PrinterProfile['plateType']) => {
    setActivePrinter({ ...activePrinter, plateType });
  };

  const updateField = <K extends keyof SlicerSettings>(key: K, value: SlicerSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  // Shared styling tokens
  const asideBg = isDarkMode ? 'bg-[#16181d] border-white/10 text-slate-200' : 'bg-white border-[#e5e7eb] text-[#1d1d1f]';
  const labelClass = `text-[11px] font-medium block mb-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`;
  const valueLabelClass = `text-[11px] font-medium block mb-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`;
  const inputClass = `w-full px-2 py-1.5 text-xs rounded border outline-none font-mono transition-colors ${
    isDarkMode
      ? 'bg-white/5 border-white/10 text-slate-100 focus:border-[#10b981]/50'
      : 'bg-white border-[#e5e7eb] text-gray-800 focus:border-[#10b981]/50 hover:border-gray-300'
  }`;
  const sectionTitleClass = `text-xs font-semibold mb-3 flex items-center gap-2 ${
    isDarkMode ? 'text-slate-200' : 'text-gray-700'
  }`;
  const groupLabelClass = `text-[10px] font-bold uppercase tracking-wider mb-2 ${
    isDarkMode ? 'text-slate-500' : 'text-gray-400'
  }`;

  return (
    <aside className={`w-72 border-l flex flex-col z-10 select-none shrink-0 transition-all duration-200 ${asideBg}`}>
      {/* ============ Process Profile Header (Creality-style) ============ */}
      <div className={`px-4 py-3 border-b ${isDarkMode ? 'border-white/10' : 'border-[#e5e7eb]'}`}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-[#10b981]" />
            <span className="text-xs font-semibold">切片参数 (Process)</span>
          </div>
          <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
            isDarkMode ? 'bg-white/10 text-slate-300' : 'bg-[#10b981]/10 text-[#10b981]'
          }`}>
            {settings.presetName}
          </span>
        </div>

        {/* Profile Selector */}
        <div className="relative">
          <select
            value={settings.presetName}
            onChange={(e) => handlePresetChange(e.target.value)}
            className={`w-full text-xs font-medium pl-2.5 pr-7 py-1.5 rounded border outline-none cursor-pointer appearance-none transition-colors ${
              isDarkMode
                ? 'bg-white/5 border-white/10 text-slate-100 hover:bg-white/10'
                : 'bg-white border-[#e5e7eb] text-gray-800 hover:border-gray-300'
            }`}
          >
            {Object.keys(PRESET_SETTINGS).map((preset) => (
              <option key={preset} value={preset}>
                {preset}
              </option>
            ))}
          </select>
          <ChevronDown className={`absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none ${isDarkMode ? 'text-slate-400' : 'text-gray-400'}`} />
        </div>

        {/* Category Tabs */}
        <div className={`mt-2.5 flex items-center gap-0.5 p-0.5 rounded-lg border ${
          isDarkMode ? 'bg-white/5 border-white/10' : 'bg-[#f8f9fa] border-[#e5e7eb]'
        }`}>
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 flex items-center justify-center gap-1 py-1 rounded text-[10px] font-medium transition-colors ${
                  isActive
                    ? isDarkMode ? 'bg-white/15 text-white shadow-xs' : 'bg-white text-[#10b981] shadow-xs font-semibold'
                    : isDarkMode ? 'text-slate-400 hover:text-slate-200' : 'text-gray-500 hover:text-gray-700'
                }`}
                title={tab.label}
              >
                <Icon className="w-3 h-3" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ============ Form Scroll Area ============ */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* PROCESS TAB */}
        {activeTab === 'process' && (
          <>
            {/* Build Plate Type Group (热床类型) — compact dropdown */}
            <BuildPlateDropdown
              isDarkMode={isDarkMode}
              activePlateType={activePrinter.plateType}
              onChange={handlePlateTypeChange}
            />

            {/* Layer Height Group */}
            <div>
              <h3 className={sectionTitleClass}><LayersIcon className="w-3.5 h-3.5 text-[#10b981]" />层高</h3>
              <div className="space-y-3">
                <div>
                  <label className={labelClass}>层高 (Layer Height)</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="0.01"
                      value={settings.layerHeight}
                      onChange={(e) => updateField('layerHeight', parseFloat(e.target.value) || 0.2)}
                      className={inputClass}
                    />
                    <span className={`text-[10px] font-mono ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>mm</span>
                  </div>
                </div>
                <div>
                  <label className={labelClass}>首层层高 (First Layer Height)</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="0.01"
                      value={settings.firstLayerHeight}
                      onChange={(e) => updateField('firstLayerHeight', parseFloat(e.target.value) || 0.2)}
                      className={inputClass}
                    />
                    <span className={`text-[10px] font-mono ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>mm</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Line Width Group */}
            <div>
              <h3 className={sectionTitleClass}><Move3D className="w-3.5 h-3.5 text-[#10b981]" />线宽</h3>
              <div>
                <label className={labelClass}>默认线宽 (Default Line Width)</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    value={settings.lineWidth}
                    onChange={(e) => updateField('lineWidth', parseFloat(e.target.value) || 0.42)}
                    className={inputClass}
                  />
                  <span className={`text-[10px] font-mono ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>mm</span>
                </div>
              </div>
            </div>

            {/* Walls Group */}
            <div>
              <h3 className={sectionTitleClass}><Grid3X3 className="w-3.5 h-3.5 text-[#10b981]" />壁</h3>
              <div className="space-y-3">
                <div>
                  <label className={labelClass}>壁层数 (Wall Loops)</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={settings.wallLoops}
                    onChange={(e) => updateField('wallLoops', parseInt(e.target.value) || 3)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>顶层厚度 (Top Shell Thickness)</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="0.01"
                      value={settings.topShellLayers * settings.layerHeight}
                      readOnly
                      className={`${inputClass} cursor-default`}
                    />
                    <span className={`text-[10px] font-mono ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>mm</span>
                  </div>
                </div>
                <div>
                  <label className={labelClass}>底层厚度 (Bottom Shell Thickness)</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="0.01"
                      value={settings.bottomShellLayers * settings.layerHeight}
                      readOnly
                      className={`${inputClass} cursor-default`}
                    />
                    <span className={`text-[10px] font-mono ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>mm</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Restore Defaults */}
            <button
              onClick={() => setSettings(PRESET_SETTINGS['0.20mm Standard'])}
              className={`w-full mt-2 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                isDarkMode
                  ? 'border-white/10 text-slate-300 hover:bg-white/5'
                  : 'border-[#e5e7eb] text-gray-600 hover:bg-gray-50 hover:border-gray-300'
              }`}
            >
              <RotateCcw className="w-3 h-3 inline-block mr-1" />
              恢复默认
            </button>
          </>
        )}

        {/* QUALITY TAB */}
        {activeTab === 'quality' && (
          <>
            <div>
              <h3 className={sectionTitleClass}><Settings2 className="w-3.5 h-3.5 text-[#10b981]" />填充 (Infill)</h3>
              <div className="space-y-3">
                <div>
                  <label className={labelClass}>填充密度 (Infill Density)</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={settings.infillDensity}
                      onChange={(e) => updateField('infillDensity', parseInt(e.target.value))}
                      className="flex-1 accent-[#10b981] cursor-pointer"
                    />
                    <span className={`text-xs font-mono font-semibold w-10 text-right ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}>{settings.infillDensity}%</span>
                  </div>
                </div>
                <div>
                  <label className={labelClass}>填充图案 (Infill Pattern)</label>
                  <div className="relative">
                    <select
                      value={settings.infillPattern}
                      onChange={(e) => updateField('infillPattern', e.target.value as any)}
                      className={`${inputClass} appearance-none pr-7 cursor-pointer`}
                    >
                      <option value="gyroid">陀螺仪 (Gyroid - 强烈推荐)</option>
                      <option value="grid">网格 (Grid)</option>
                      <option value="honeycomb">蜂窝 (Honeycomb)</option>
                      <option value="cubic">立方体 (Cubic)</option>
                      <option value="triangles">三角形 (Triangles)</option>
                    </select>
                    <ChevronDown className={`absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none ${isDarkMode ? 'text-slate-400' : 'text-gray-400'}`} />
                  </div>
                </div>
              </div>
            </div>

            <div>
              <h3 className={groupLabelClass}>缝合线 (Seam)</h3>
              <div>
                <label className={labelClass}>Z 缝合线位置 (Seam Position)</label>
                <div className="relative">
                  <select
                    value={settings.seamPosition}
                    onChange={(e) => updateField('seamPosition', e.target.value as any)}
                    className={`${inputClass} appearance-none pr-7 cursor-pointer`}
                  >
                    <option value="aligned">对齐 (Aligned)</option>
                    <option value="back">背面 (Back)</option>
                    <option value="nearest">最近 (Nearest)</option>
                    <option value="random">随机 (Random)</option>
                  </select>
                  <ChevronDown className={`absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none ${isDarkMode ? 'text-slate-400' : 'text-gray-400'}`} />
                </div>
              </div>
            </div>
          </>
        )}

        {/* SPEED TAB */}
        {activeTab === 'speed' && (
          <>
            <div>
              <h3 className={sectionTitleClass}><Gauge className="w-3.5 h-3.5 text-[#10b981]" />打印速度</h3>
              <div className="space-y-3">
                {[
                  { key: 'outerWallSpeed', label: '外壁打印速度 (Outer Wall)', min: 30, max: 300, step: 10 },
                  { key: 'innerWallSpeed', label: '内壁打印速度 (Inner Wall)', min: 50, max: 400, step: 10 },
                  { key: 'infillSpeed', label: '填充速度 (Infill)', min: 100, max: 500, step: 20 },
                ].map((item) => (
                  <div key={item.key}>
                    <label className={labelClass}>{item.label}</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min={item.min}
                        max={item.max}
                        step={item.step}
                        value={(settings as any)[item.key]}
                        onChange={(e) => updateField(item.key as any, parseInt(e.target.value))}
                        className="flex-1 accent-[#10b981] cursor-pointer"
                      />
                      <span className={`text-xs font-mono font-semibold w-14 text-right ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}>
                        {(settings as any)[item.key]} mm/s
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* SUPPORT TAB */}
        {activeTab === 'support' && (
          <>
            <div>
              <h3 className={sectionTitleClass}><ShieldCheck className="w-3.5 h-3.5 text-[#10b981]" />支撑 (Support)</h3>
              <div className={`flex items-center justify-between p-2.5 rounded-lg border ${
                isDarkMode ? 'bg-white/5 border-white/10' : 'bg-[#f8f9fa] border-[#e5e7eb]'
              }`}>
                <div>
                  <label className="text-xs font-medium block">生成支撑 (Generate Support)</label>
                  <span className={`text-[10px] ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                    自动检测悬空部位并生成支撑
                  </span>
                </div>
                <button
                  onClick={() => updateField('supportEnabled', !settings.supportEnabled)}
                  className={`w-9 h-5 rounded-full relative transition-colors shrink-0 ${
                    settings.supportEnabled ? 'bg-[#10b981]' : isDarkMode ? 'bg-slate-700' : 'bg-gray-300'
                  }`}
                >
                  <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-transform shadow-xs ${
                    settings.supportEnabled ? 'right-0.5' : 'left-0.5'
                  }`} />
                </button>
              </div>

              {settings.supportEnabled && (
                <div className="space-y-3 mt-3">
                  <div>
                    <label className={labelClass}>支撑样式 (Support Style)</label>
                    <div className="relative">
                      <select
                        value={settings.supportStyle}
                        onChange={(e) => updateField('supportStyle', e.target.value as any)}
                        className={`${inputClass} appearance-none pr-7 cursor-pointer`}
                      >
                        <option value="tree">树状支撑 (Tree - 易拆除)</option>
                        <option value="normal">常规支撑 (Normal Grid)</option>
                      </select>
                      <ChevronDown className={`absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none ${isDarkMode ? 'text-slate-400' : 'text-gray-400'}`} />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>悬空临界角 (Overhang Angle)</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        value={settings.supportThresholdAngle}
                        onChange={(e) => updateField('supportThresholdAngle', parseInt(e.target.value) || 30)}
                        className={inputClass}
                      />
                      <span className={`text-[10px] font-mono ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>°</span>
                    </div>
                  </div>
                  <div className={`flex items-center gap-2 pt-1 text-xs ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>
                    <input
                      type="checkbox"
                      checked={settings.supportOnBedOnly}
                      onChange={(e) => updateField('supportOnBedOnly', e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#10b981]"
                    />
                    <span>仅在热床上生成支撑</span>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* COOLING TAB */}
        {activeTab === 'cooling' && (
          <>
            <div>
              <h3 className={sectionTitleClass}><Thermometer className="w-3.5 h-3.5 text-[#10b981]" />温度</h3>
              <div className="space-y-3">
                <div>
                  <label className={labelClass}>喷头温度 (Nozzle Temp)</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="180"
                      max="320"
                      value={settings.nozzleTemp}
                      onChange={(e) => updateField('nozzleTemp', parseInt(e.target.value) || 220)}
                      className={inputClass}
                    />
                    <span className={`text-[10px] font-mono ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>°C</span>
                  </div>
                </div>
                <div>
                  <label className={labelClass}>热床温度 (Bed Temp)</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      max="120"
                      value={settings.bedTemp}
                      onChange={(e) => updateField('bedTemp', parseInt(e.target.value) || 60)}
                      className={inputClass}
                    />
                    <span className={`text-[10px] font-mono ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>°C</span>
                  </div>
                </div>
              </div>
            </div>
            <div>
              <h3 className={groupLabelClass}>冷却</h3>
              <div>
                <label className={labelClass}>部件冷却风扇 (Fan Speed)</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={settings.fanSpeedPercent}
                    onChange={(e) => updateField('fanSpeedPercent', parseInt(e.target.value))}
                    className="flex-1 accent-[#10b981] cursor-pointer"
                  />
                  <span className={`text-xs font-mono font-semibold w-10 text-right ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}>{settings.fanSpeedPercent}%</span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* ============ Footer: Quick Toggles (Creality-style) ============ */}
      <div className={`px-4 py-3 border-t space-y-2 ${isDarkMode ? 'border-white/10' : 'border-[#e5e7eb]'}`}>
        <h3 className={groupLabelClass}>附加功能</h3>
        {[
          { key: 'supportEnabled' as const, label: 'Auto Supports' },
          { key: 'supportOnBedOnly' as const, label: 'Brim / Skirt', alwaysOn: true },
          { key: 'supportOnBedOnly' as const, label: 'Top Surface Ironing' },
        ].map((toggle) => (
          <div key={toggle.label} className="flex items-center justify-between">
            <span className={`text-xs font-medium ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>{toggle.label}</span>
            <button
              onClick={() => !toggle.alwaysOn && updateField(toggle.key, !settings[toggle.key])}
              className={`w-9 h-5 rounded-full relative transition-colors shrink-0 ${
                toggle.label === 'Auto Supports' ? (settings.supportEnabled ? 'bg-[#10b981]' : isDarkMode ? 'bg-slate-700' : 'bg-gray-300')
                : toggle.label === 'Brim / Skirt' ? 'bg-[#10b981]'
                : isDarkMode ? 'bg-slate-700' : 'bg-gray-300'
              }`}
            >
              <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-transform shadow-xs ${
                (toggle.label === 'Auto Supports' ? settings.supportEnabled
                  : toggle.label === 'Brim / Skirt' ? true : false)
                  ? 'right-0.5' : 'left-0.5'
              }`} />
            </button>
          </div>
        ))}
      </div>
    </aside>
  );
};

// ============ Build Plate Type Dropdown ============
// 默认只展示当前选中的热床类型，点击后展开下拉列表选择其他类型
const BuildPlateDropdown: React.FC<{
  isDarkMode: boolean;
  activePlateType: PrinterProfile['plateType'];
  onChange: (plateType: PrinterProfile['plateType']) => void;
}> = ({ isDarkMode, activePlateType, onChange }) => {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  const activeItem = PLATE_TYPES.find((pt) => pt.value === activePlateType) || PLATE_TYPES[0];

  // Close dropdown when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const plateSwatchStyle = (pt: (typeof PLATE_TYPES)[number]) => ({
    backgroundColor: pt.color,
    backgroundImage:
      pt.value === 'PEI Textured'
        ? 'repeating-linear-gradient(45deg, rgba(0,0,0,0.06) 0px, rgba(0,0,0,0.06) 1px, transparent 1px, transparent 3px)'
        : pt.value === 'Cool Plate'
          ? 'repeating-linear-gradient(0deg, rgba(255,255,255,0.4) 0px, rgba(255,255,255,0.4) 1px, transparent 1px, transparent 4px)'
          : 'none',
  });

  return (
    <div ref={ref}>
      <h3 className={`text-xs font-semibold mb-2 flex items-center gap-2 ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}>
        <Square className="w-3.5 h-3.5 text-[#10b981]" />
        热床类型
      </h3>

      {/* Trigger: shows only current selection */}
      <button
        onClick={() => setOpen((o) => !o)}
        className={`w-full text-left p-2 rounded-lg border transition-colors flex items-center gap-2.5 ${
          isDarkMode
            ? 'bg-white/5 border-white/10 hover:bg-white/10'
            : 'bg-white border-[#e5e7eb] hover:border-[#10b981]/40 hover:bg-[#f8f9fa]'
        }`}
      >
        <div className="w-7 h-7 rounded-md shrink-0 border border-black/10" style={plateSwatchStyle(activeItem)} />
        <div className="flex-1 min-w-0">
          <div className={`text-xs font-semibold ${isDarkMode ? 'text-slate-100' : 'text-gray-800'}`}>
            {activeItem.label}
          </div>
          <div className={`text-[10px] truncate ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
            {activeItem.desc}
          </div>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
          open ? 'rotate-180 text-[#10b981]' : isDarkMode ? 'text-slate-400' : 'text-gray-400'
        }`} />
      </button>

      {/* Dropdown panel: shows all options when open */}
      {open && (
        <div className={`mt-1.5 overflow-hidden rounded-lg border animate-in fade-in slide-in-from-top-1 duration-150 ${
          isDarkMode ? 'border-white/10' : 'border-[#e5e7eb]'
        }`}>
          {PLATE_TYPES.map((pt) => {
            const isActive = pt.value === activePlateType;
            return (
              <button
                key={pt.value}
                onClick={() => {
                  onChange(pt.value);
                  setOpen(false);
                }}
                className={`w-full text-left p-2 flex items-center gap-2.5 transition-colors ${
                  isActive
                    ? isDarkMode ? 'bg-[#10b981]/15' : 'bg-[#10b981]/8'
                    : isDarkMode ? 'hover:bg-white/5' : 'hover:bg-gray-50'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-md shrink-0 border ${
                    isActive ? 'border-[#10b981] shadow-xs' : 'border-black/10'
                  }`}
                  style={plateSwatchStyle(pt)}
                />
                <div className="flex-1 min-w-0">
                  <div className={`text-xs font-semibold ${
                    isActive
                      ? 'text-[#10b981]'
                      : isDarkMode ? 'text-slate-100' : 'text-gray-800'
                  }`}>
                    {pt.label}
                  </div>
                  <div className={`text-[10px] truncate ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                    {pt.desc}
                  </div>
                </div>
                {isActive && (
                  <div className="w-1.5 h-1.5 rounded-full bg-[#10b981] shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};