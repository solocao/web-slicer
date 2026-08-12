import React, { useState } from 'react';
import {
  ViewMode,
  TransformTool,
  PrinterProfile,
  Plate,
  FilamentSlot,
  Model3D,
  SlicerSettings,
  SliceResult,
  MeshType
} from './types';
import {
  DEFAULT_PRINTERS,
  DEFAULT_FILAMENTS,
  PRESET_SETTINGS,
  INITIAL_PLATES,
  INITIAL_MODELS
} from './data/defaultData';
import { MacTitleBar } from './components/MacTitleBar';
import { Toolbar } from './components/Toolbar';
import { LeftSidebar } from './components/LeftSidebar';
import { RightSidebar } from './components/RightSidebar';
import { ThreeViewport } from './components/ThreeViewport';
import { LayerSlider } from './components/LayerSlider';
import { SliceBottomBar } from './components/SliceBottomBar';
import { PrinterMonitorModal } from './components/PrinterMonitorModal';
import { CommandPalette } from './components/CommandPalette';
import { AddSampleModelModal } from './components/AddSampleModelModal';
import { CheckCircle2, AlertCircle } from 'lucide-react';

export default function App() {
  // Theme state (Default light mode)
  const [isDarkMode, setIsDarkMode] = useState(false);

  // View mode: 'prepare' | 'preview' | 'device'
  const [viewMode, setViewMode] = useState<ViewMode>('prepare');

  // Transform tool mode
  const [activeTool, setActiveTool] = useState<TransformTool>('select');

  // Printer & Plate selection
  const [printers] = useState<PrinterProfile[]>(DEFAULT_PRINTERS);
  const [activePrinter, setActivePrinter] = useState<PrinterProfile>(DEFAULT_PRINTERS[0]);

  const [plates, setPlates] = useState<Plate[]>(INITIAL_PLATES);
  const [activePlateId, setActivePlateId] = useState<string>(INITIAL_PLATES[0].id);

  // Filament slots (AMS 1-4)
  const [filaments, setFilaments] = useState<FilamentSlot[]>(DEFAULT_FILAMENTS);

  // Loaded 3D models
  const [models, setModels] = useState<Model3D[]>(INITIAL_MODELS);
  const [selectedModelId, setSelectedModelId] = useState<string | null>('model-benchy-1');

  // Print settings
  const [settings, setSettings] = useState<SlicerSettings>(PRESET_SETTINGS['0.20mm Standard']);

  // Slice status
  const [sliceResult, setSliceResult] = useState<SliceResult>({
    isSliced: false,
    isSlicing: false,
    progress: 0,
    estimatedTimeMinutes: 138, // 2h 18m
    filamentWeightGrams: 54.2,
    filamentLengthMeters: 18.1,
    estimatedCostUSD: 1.18,
    totalLayers: 250,
    featureBreakdown: {
      outerWallPct: 22,
      innerWallPct: 35,
      infillPct: 28,
      supportPct: 10,
      travelPct: 5
    }
  });

  // Active layer for G-code preview slider
  const [activeLayer, setActiveLayer] = useState<number>(180);

  // Modals & Notifications
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isSampleModalOpen, setIsSampleModalOpen] = useState(false);
  const [isPrinterMonitorOpen, setIsPrinterMonitorOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Model Operations
  const selectedModel = models.find((m) => m.id === selectedModelId) || null;

  const handleUpdateModel = (id: string, updates: Partial<Model3D>) => {
    setModels((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...updates } : m))
    );
    setSliceResult((prev) => ({ ...prev, isSliced: false }));
  };

  const handleDeleteModel = (id: string) => {
    setModels((prev) => prev.filter((m) => m.id !== id));
    if (selectedModelId === id) setSelectedModelId(null);
    showToast('模型已删除');
    setSliceResult((prev) => ({ ...prev, isSliced: false }));
  };

  const handleToggleModelVisibility = (id: string) => {
    setModels((prev) =>
      prev.map((m) => (m.id === id ? { ...m, visible: !m.visible } : m))
    );
  };

  const handleDuplicateModel = () => {
    if (!selectedModel) return;
    const newId = `model-${Date.now()}`;
    const newModel: Model3D = {
      ...selectedModel,
      id: newId,
      name: `${selectedModel.name.replace('.stl', '')}_Copy.stl`,
      position: [selectedModel.position[0] + 30, selectedModel.position[1] + 30, 0]
    };
    setModels((prev) => [...prev, newModel]);
    setSelectedModelId(newId);
    showToast('已复制所选模型');
    setSliceResult((prev) => ({ ...prev, isSliced: false }));
  };

  const handleAutoArrange = () => {
    // Auto-arrange models in clean grid on bed
    setModels((prev) => {
      const activeModels = prev.filter((m) => m.plateId === activePlateId);
      const cols = Math.ceil(Math.sqrt(activeModels.length));
      const spacing = 70;

      let idx = 0;
      return prev.map((m) => {
        if (m.plateId !== activePlateId) return m;
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = (col - (cols - 1) / 2) * spacing;
        const y = (row - (cols - 1) / 2) * spacing;
        idx++;
        return { ...m, position: [x, y, 0] };
      });
    });
    showToast('自动紧凑排版完成');
    setSliceResult((prev) => ({ ...prev, isSliced: false }));
  };

  const handleLayFlat = () => {
    if (selectedModelId) {
      handleUpdateModel(selectedModelId, { rotation: [0, 0, 0], position: [selectedModel?.position[0] || 0, selectedModel?.position[1] || 0, 0] });
      showToast('已将模型底层贴平至热床');
    }
  };

  const handleAddPlate = () => {
    const newId = `plate-${plates.length + 1}`;
    setPlates((prev) => [
      ...prev,
      { id: newId, name: `构建板 ${prev.length + 1} (Plate ${prev.length + 1})`, active: false }
    ]);
    setActivePlateId(newId);
    showToast(`新增构建板 ${plates.length + 1}`);
  };

  const handleAddModelFromModal = (meshType: MeshType, name: string, dimensions: [number, number, number]) => {
    const newId = `model-${Date.now()}`;
    const newModel: Model3D = {
      id: newId,
      name,
      meshType,
      position: [(Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: filaments[0].color,
      filamentSlot: 1,
      visible: true,
      locked: false,
      plateId: activePlateId,
      dimensions
    };
    setModels((prev) => [...prev, newModel]);
    setSelectedModelId(newId);
    showToast(`已加载 ${name}`);
    setSliceResult((prev) => ({ ...prev, isSliced: false }));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleAddModelFromModal('cube', file.name, [45, 45, 40]);
    }
  };

  // Slicing Engine Simulation
  const handleStartSlice = () => {
    setSliceResult((prev) => ({ ...prev, isSlicing: true, progress: 0 }));

    let currentProgress = 0;
    const interval = setInterval(() => {
      currentProgress += 12;
      if (currentProgress >= 100) {
        clearInterval(interval);
        setSliceResult((prev) => ({
          ...prev,
          isSlicing: false,
          isSliced: true,
          progress: 100,
          totalLayers: Math.round(50 / settings.layerHeight)
        }));
        setActiveLayer(Math.round(50 / settings.layerHeight));
        setViewMode('preview'); // Automatically switch to G-Code preview mode!
        showToast('切片计算完成，已切换至 G-Code 路径预览！');
      } else {
        setSliceResult((prev) => ({ ...prev, progress: currentProgress }));
      }
    }, 120);
  };

  const handleExportGCode = () => {
    const content = `; Slicer Studio for macOS Generated G-Code
; Printer: ${activePrinter.name}
; Filament: ${filaments[0].name}
; Nozzle Temp: ${settings.nozzleTemp}°C
; Bed Temp: ${settings.bedTemp}°C
; Layer Height: ${settings.layerHeight}mm
M104 S${settings.nozzleTemp}
M140 S${settings.bedTemp}
G28 ; Home all axes
G90 ; Absolute positioning
G1 Z0.2 F1200
G1 X10 Y10 E10 F1500
; Layer 1
G1 X20 Y10 E0.5 F2400
G1 X20 Y20 E0.5 F2400
:`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Slicer_${selectedModel?.name.replace('.stl', '') || 'Project'}.gcode`;
    a.click();
    showToast('G-Code 代码文件已导出下载');
  };

  const handleCommandPaletteSelect = (actionId: string) => {
    if (actionId === 'slice') handleStartSlice();
    if (actionId === 'add_model') setIsSampleModalOpen(true);
    if (actionId === 'arrange') handleAutoArrange();
    if (actionId === 'layflat') handleLayFlat();
    if (actionId === 'mode_prepare') setViewMode('prepare');
    if (actionId === 'mode_preview') setViewMode('preview');
    if (actionId === 'mode_device') setIsPrinterMonitorOpen(true);
  };

  return (
    <div className={`h-screen w-screen flex flex-col overflow-hidden font-sans select-none transition-colors duration-200 ${
      isDarkMode ? 'bg-[#0f1014] text-slate-100' : 'bg-[#f0f2f5] text-[#1d1d1f]'
    }`}>
      {/* 1. macOS Titlebar */}
      <MacTitleBar
        viewMode={viewMode}
        setViewMode={setViewMode}
        activePrinter={activePrinter}
        printers={printers}
        setActivePrinter={setActivePrinter}
        isDarkMode={isDarkMode}
        setIsDarkMode={setIsDarkMode}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onOpenSampleModal={() => setIsSampleModalOpen(true)}
        isSliced={sliceResult.isSliced}
        onStartSlice={handleStartSlice}
      />

      {/* 2. Slicer Toolbar (Prepare View Only) — minimal: file import + selected-model controls */}
      {viewMode === 'prepare' && (
        <Toolbar
          selectedModel={selectedModel}
          onUpdateModel={handleUpdateModel}
          onDeleteSelected={() => selectedModelId && handleDeleteModel(selectedModelId)}
          onDuplicateSelected={handleDuplicateModel}
          onFileUpload={handleFileUpload}
          isDarkMode={isDarkMode}
        />
      )}

      {/* 3. Main Studio Workspace */}
      <div className="flex-1 flex relative overflow-hidden">

        {/* Left Sidebar (Only in Prepare / Preview view) */}
        {viewMode !== 'device' && (
          <LeftSidebar
            plates={plates}
            activePlateId={activePlateId}
            setActivePlateId={setActivePlateId}
            filaments={filaments}
            setFilaments={setFilaments}
            models={models}
            selectedModelId={selectedModelId}
            setSelectedModelId={setSelectedModelId}
            onDeleteModel={handleDeleteModel}
            onToggleModelVisibility={handleToggleModelVisibility}
            onAddPlate={handleAddPlate}
            isDarkMode={isDarkMode}
            activePrinter={activePrinter}
          />
        )}

        {/* Center Interactive 3D Viewport */}
        <div className="flex-1 h-full relative">
          <ThreeViewport
            models={models.filter((m) => m.plateId === activePlateId)}
            selectedModelId={selectedModelId}
            setSelectedModelId={setSelectedModelId}
            activePrinter={activePrinter}
            viewMode={viewMode}
            activeTool={activeTool}
            setActiveTool={setActiveTool}
            settings={settings}
            activeLayer={activeLayer}
            totalLayers={sliceResult.totalLayers}
            isSliced={sliceResult.isSliced}
            onAutoArrange={handleAutoArrange}
            onLayFlat={handleLayFlat}
            onDeleteSelected={() => selectedModelId && handleDeleteModel(selectedModelId)}
            onDuplicateSelected={handleDuplicateModel}
            isDarkMode={isDarkMode}
          />

          {/* Layer Height Inspector Slider (Preview Mode Only) */}
          {viewMode === 'preview' && sliceResult.isSliced && (
            <LayerSlider
              activeLayer={activeLayer}
              setActiveLayer={setActiveLayer}
              totalLayers={sliceResult.totalLayers}
              layerHeight={settings.layerHeight}
              isDarkMode={isDarkMode}
            />
          )}

          {/* Floating Bottom Stats Bar */}
          <SliceBottomBar
            sliceResult={sliceResult}
            onStartSlice={handleStartSlice}
            onExportGCode={handleExportGCode}
            onSendToPrinter={() => setIsPrinterMonitorOpen(true)}
            isDarkMode={isDarkMode}
            viewMode={viewMode}
          />
        </div>

        {/* Right Inspector Sidebar (Settings) */}
        {viewMode !== 'device' && (
          <RightSidebar
            settings={settings}
            setSettings={setSettings}
            isDarkMode={isDarkMode}
            selectedModel={selectedModel}
            onUpdateModel={handleUpdateModel}
            activePrinter={activePrinter}
            setActivePrinter={setActivePrinter}
          />
        )}
      </div>

      {/* 4. Minimal Footer Status Bar */}
      <footer className={`h-6 border-t flex items-center px-4 text-[10px] justify-between shrink-0 select-none z-30 ${
        isDarkMode
          ? 'bg-[#16181d] border-white/10 text-gray-400'
          : 'bg-white border-[#e5e7eb] text-gray-500'
      }`}>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <div className={`w-1.5 h-1.5 rounded-full ${activePrinter.connectionStatus === 'connected' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            <span className="font-medium">{activePrinter.name} · Online</span>
          </div>
          <div className="w-[1px] h-3 bg-gray-300 dark:bg-gray-700" />
          <span className="font-mono">{activePrinter.bedSize.join(' × ')} mm</span>
        </div>
        <div className="flex items-center gap-4 font-mono">
          <span>Slicer Studio Web v4.2 · {activePrinter.plateType}</span>
        </div>
      </footer>

      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#10b981] text-white font-semibold text-xs shadow-2xl flex items-center space-x-2 animate-in fade-in slide-in-from-bottom-2 duration-150">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Modals */}
      <PrinterMonitorModal
        printer={activePrinter}
        isOpen={isPrinterMonitorOpen || viewMode === 'device'}
        onClose={() => {
          setIsPrinterMonitorOpen(false);
          if (viewMode === 'device') setViewMode('prepare');
        }}
        isDarkMode={isDarkMode}
      />

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onSelectAction={handleCommandPaletteSelect}
        isDarkMode={isDarkMode}
      />

      <AddSampleModelModal
        isOpen={isSampleModalOpen}
        onClose={() => setIsSampleModalOpen(false)}
        onAddModel={handleAddModelFromModal}
        isDarkMode={isDarkMode}
      />
    </div>
  );
}