"use client";

import { Download, Gauge, Layers3, Package2, Palette, RotateCcw, Sparkles, Thermometer, Upload } from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  ActionButton,
  Card,
  InfoLine,
  InfoTile,
  SliderRow,
  ToggleRow,
  type SidebarToolsPanelProps,
} from "@/components/studio-right-sidebar/shared";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function StudioRightSidebarToolsPanel({
  c,
  nozzleOptions,
  presetNames,
  modelDimensions,
  presetName,
  setPresetName,
  selectedPreset,
  setSelectedPreset,
  importPresetInputRef,
}: SidebarToolsPanelProps) {
  const ctx = useApp();

  return (
    <div className="space-y-5">
      <Card title="打印机" icon={<Package2 className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
        <label className="mb-1 block text-[11px] font-medium">喷嘴</label>
        <div className="mb-3">
          <Select
            value={ctx.sliceParams.machine || "__empty__"}
            onValueChange={(value) =>
              ctx.setSliceParam("machine", value === "__empty__" ? "" : value)
            }
            disabled={!ctx.selectedMachine}
          >
            <SelectTrigger className={`h-10 rounded-md px-2 py-1.5 text-xs shadow-none ${c.input}`}>
              <SelectValue placeholder={ctx.selectedMachine ? "-- 选择喷嘴 --" : "请先选择打印机"} />
            </SelectTrigger>
            <SelectContent className="max-h-[360px]">
              <SelectItem value="__empty__">
                {ctx.selectedMachine ? "-- 选择喷嘴 --" : "请先选择打印机"}
              </SelectItem>
              {nozzleOptions.map((variant) => (
                <SelectItem key={variant.name} value={variant.name}>
                  {variant.nozzle}mm 喷嘴
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <InfoLine label="机型" value={ctx.selectedMachine?.printer_model || "未选择"} muted={c.muted} />
        <InfoLine label="热床尺寸" value={`${ctx.bedWidth} × ${ctx.bedDepth} × ${ctx.printableHeight} mm`} muted={c.muted} />
        <InfoLine label="工艺" value={ctx.sliceParams.process || "未选择"} muted={c.muted} />
        <InfoLine label="耗材" value={ctx.sliceParams.filament || "未选择"} muted={c.muted} />
      </Card>

      <Card title="耗材" icon={<Palette className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
        <label className="mb-1 block text-[11px] font-medium">耗材配置</label>
        <div className="mb-3">
          <Select
            value={ctx.sliceParams.filament || "__empty__"}
            onValueChange={(value) =>
              ctx.setSliceParam("filament", value === "__empty__" ? "" : value)
            }
            disabled={!ctx.sliceParams.machine}
          >
            <SelectTrigger className={`h-10 rounded-md px-2 py-1.5 text-xs shadow-none ${c.input}`}>
              <SelectValue placeholder={ctx.sliceParams.machine ? "-- 选择耗材 --" : "请先选择机型"} />
            </SelectTrigger>
            <SelectContent className="max-h-[320px]">
              <SelectItem value="__empty__">
                {ctx.sliceParams.machine ? "-- 选择耗材 --" : "请先选择机型"}
              </SelectItem>
              {ctx.compatibleFilaments.map((filament) => (
                <SelectItem key={filament} value={filament}>
                  {filament}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {ctx.filamentColors.map((color, index) => (
            <div key={`${color}-${index}`} className={`rounded-md border px-2 py-1.5 ${c.section}`}>
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 rounded-sm border border-black/10" style={{ backgroundColor: color }} />
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-medium">料槽 {index + 1}</div>
                  <div className={`truncate text-[10px] ${c.muted}`}>{color.toUpperCase()}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {ctx.modelInfo && (
        <Card title="模型信息" icon={<Layers3 className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <InfoTile label="尺寸" value={modelDimensions || "--"} muted={c.muted} />
            <InfoTile label="三角面" value={String(ctx.modelInfo.facets)} muted={c.muted} />
            <InfoTile label="体积" value={`${(ctx.modelInfo.volume / 1000).toFixed(2)} cm³`} muted={c.muted} />
            <InfoTile label="流形" value={ctx.modelInfo.manifold ? "是" : "否"} muted={c.muted} />
          </div>
        </Card>
      )}

      <Card title="视图" icon={<Thermometer className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
        <ToggleRow label="显示热床" checked={ctx.showBed} onChange={() => ctx.toggleBed()} />
        <ToggleRow label="显示网格" checked={ctx.showGrid} onChange={() => ctx.toggleGrid()} />
        <ToggleRow label="自动旋转" checked={ctx.autoRotate} onChange={() => ctx.toggleAutoRotate()} />
        <button
          onClick={ctx.resetCamera}
          className={`mt-2 flex w-full items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors ${c.input} ${c.hover}`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置相机
        </button>
      </Card>

      <Card title="光照" icon={<Gauge className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
        <SliderRow label="环境光" value={ctx.lightValues.ambient} min={0} max={2} step={0.01} onChange={(v) => ctx.updateLight("ambient", v)} muted={c.muted} />
        <SliderRow label="主光源" value={ctx.lightValues.key} min={0} max={3} step={0.01} onChange={(v) => ctx.updateLight("key", v)} muted={c.muted} />
        <SliderRow label="补光" value={ctx.lightValues.fill} min={0} max={3} step={0.01} onChange={(v) => ctx.updateLight("fill", v)} muted={c.muted} />
        <SliderRow label="背光" value={ctx.lightValues.back} min={0} max={3} step={0.01} onChange={(v) => ctx.updateLight("back", v)} muted={c.muted} />
        <button onClick={ctx.resetLight} className="mt-2 text-[11px] font-medium text-[#10b981]">
          重置光照
        </button>
      </Card>

      <Card title="工艺预设" icon={<Sparkles className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
        <div className="mb-2 flex gap-1.5">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="预设名称"
            className={`min-w-0 flex-1 rounded-md border px-2 py-1.5 text-xs outline-none ${c.input}`}
          />
          <button
            onClick={() => {
              ctx.savePreset(presetName);
              setPresetName("");
            }}
            className="rounded-md bg-[#10b981] px-2.5 py-1.5 text-[11px] font-semibold text-white"
          >
            保存
          </button>
        </div>

        {presetNames.length > 0 && (
          <div className="mb-2 flex gap-1.5">
            <select
              value={selectedPreset}
              onChange={(e) => setSelectedPreset(e.target.value)}
              className={`min-w-0 flex-1 rounded-md border px-2 py-1.5 text-xs outline-none ${c.input}`}
            >
              <option value="">-- 选择预设 --</option>
              {presetNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <button onClick={() => selectedPreset && ctx.loadPreset(selectedPreset)} className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium ${c.input}`}>
              应用
            </button>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          <button onClick={() => selectedPreset && ctx.exportPreset(selectedPreset)} disabled={!selectedPreset} className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium disabled:opacity-40 ${c.input}`}>
            <Download className="mr-1 inline h-3.5 w-3.5" />
            导出
          </button>
          <button onClick={() => selectedPreset && ctx.deletePreset(selectedPreset)} disabled={!selectedPreset} className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium text-red-500 disabled:opacity-40 ${c.input}`}>
            删除
          </button>
          <button onClick={() => importPresetInputRef.current?.click()} className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium ${c.input}`}>
            <Upload className="mr-1 inline h-3.5 w-3.5" />
            导入
          </button>
          <input
            ref={importPresetInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                ctx.importPreset(String(reader.result || ""));
              };
              reader.readAsText(file);
              e.target.value = "";
            }}
          />
        </div>
      </Card>

      <Card title="导出" icon={<Download className="h-3.5 w-3.5 text-[#10b981]" />} theme={ctx.theme}>
        <div className="flex flex-wrap gap-1.5">
          <ActionButton label="G-code" onClick={ctx.downloadGcode} disabled={!ctx.sliceResultUrl} />
          <ActionButton label="3MF 工程" onClick={ctx.downloadProject3mf} disabled={!ctx.project3mfUrl} />
          <ActionButton label="导出 STL" onClick={() => void ctx.downloadStl()} disabled={!ctx.currentFile} />
          <ActionButton label="全部 G-code ZIP" onClick={ctx.downloadAllGcode} disabled={!ctx.gcodeList || ctx.gcodeList.length === 0} />
        </div>
        {ctx.sliceError && (
          <div className="mt-3 rounded-md border border-red-500/20 bg-red-500/10 p-2 text-[11px] text-red-500">
            {ctx.sliceError}
          </div>
        )}
      </Card>
    </div>
  );
}
