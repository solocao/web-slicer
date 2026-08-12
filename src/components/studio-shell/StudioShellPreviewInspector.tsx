"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { type StudioThemeClasses } from "@/components/studio-shell/shared";

type StudioShellPreviewInspectorProps = {
  c: StudioThemeClasses;
  currentLayerIndex: number;
  currentLayerZ: number;
  totalLayers: number;
  currentPosition: [number, number, number];
  currentSpeed: number;
  showToolpath: boolean;
  setShowToolpath: (value: boolean) => void;
  showNozzle: boolean;
  setShowNozzle: (value: boolean) => void;
  travelVisible: boolean;
  toggleTravel: () => void;
  colorMode: "toolpath";
  setColorMode: (value: "toolpath") => void;
  typeRows: {
    type: string;
    label: string;
    color: string;
    visible: boolean;
  }[];
  setLayerIndex: (index: number) => void;
};

// ---- 公共样式（贴合设计稿；强制亮色，不随主题变化） ----
// 注意：常量字符串拼接在 Tailwind JIT 下能识别（只要文件中出现完整类名）。
// 强制统一为亮色样式（白底卡片 + 深灰文字），避免 dark 主题下颜色不一致。
const CARD_BASE =
  "pointer-events-auto rounded-xl border border-gray-200/70 bg-white px-5 py-5 shadow-[0_8px_24px_rgba(15,23,42,0.08)] backdrop-blur-sm";
const TITLE_CLS = "mb-4 text-[13px] font-semibold text-slate-700";
const INPUT_CLS =
  "h-9 w-full rounded-md border border-gray-200/80 bg-white px-3 text-[15px] font-medium text-slate-700 outline-none transition-colors focus:border-emerald-400 focus:ring-1 focus:ring-emerald-200";

export default function StudioShellPreviewInspector({
  c,
  currentLayerIndex,
  currentLayerZ,
  totalLayers,
  currentPosition,
  currentSpeed,
  showToolpath,
  setShowToolpath,
  showNozzle,
  setShowNozzle,
  travelVisible,
  toggleTravel,
  colorMode,
  setColorMode,
  typeRows,
  setLayerIndex,
}: StudioShellPreviewInspectorProps) {
  const ctx = useApp();
  const safeTotalLayers = Math.max(totalLayers, 1);
  const layerProgress = safeTotalLayers === 1 ? 1 : currentLayerIndex / (safeTotalLayers - 1);
  const markerBottom = `${Math.max(0, Math.min(1, layerProgress)) * 100}%`;
  const fillPct = `${((currentLayerIndex + 1) / safeTotalLayers) * 100}%`;

  return (
    <div className="pointer-events-none absolute right-4 top-[20px] z-[20] flex items-start gap-3">
      {/* === 左：层高 + 滑块（高度铺满整个浮窗组） === */}
      <section className={`${CARD_BASE} flex w-[120px] flex-col`} style={{ minHeight: "460px" }}>
        <div className="mb-3 whitespace-nowrap text-[13px] font-semibold text-slate-700">
          层高 (mm)
        </div>

        {/* 当前层高数值框 */}
        <div className="mb-5 rounded-md border border-gray-200 bg-white px-2 py-1.5 text-center text-[15px] font-semibold tabular-nums text-slate-700">
          {currentLayerZ.toFixed(2)}
        </div>

        {/* 滑块区：竖线在左，刻度数字在右 */}
        <div className="relative flex flex-1 items-stretch pl-3 pr-1 pb-2">
          {/* 刻度数字（在右侧，纵向铺满 5 个刻度） */}
          <div className="relative flex flex-1 flex-col justify-between text-[10px] leading-none text-slate-500">
            <span className="font-semibold tabular-nums text-slate-600">
              {totalLayers}
              <span className="ml-1 font-normal text-slate-400 tabular-nums">
                ({(totalLayers * 0.2).toFixed(2)})
              </span>
            </span>
            <span className="tabular-nums">{Math.round(totalLayers * 0.75)}</span>
            <span className="tabular-nums">{Math.round(totalLayers * 0.5)}</span>
            <span className="tabular-nums">{Math.round(totalLayers * 0.25)}</span>
            <span className="font-semibold tabular-nums text-slate-600">
              1
              <span className="ml-1 font-normal text-slate-400 tabular-nums">
                (0.20)
              </span>
            </span>
          </div>

          {/* 竖条滑块：铺满整个高度，绝对定位在容器最左侧，自定义拖拽 */}
          <LayerSlider
            totalLayers={safeTotalLayers}
            currentLayerIndex={Math.max(currentLayerIndex, 0)}
            fillPct={fillPct}
            markerBottom={markerBottom}
            onChange={setLayerIndex}
          />
        </div>
      </section>

      {/* === 右：视图选项 / 色彩方案 / XYZ === */}
      <div className="flex flex-col gap-3">
        {/* 视图选项 */}
        <section className={`${CARD_BASE} w-[192px]`}>
          <div className={TITLE_CLS}>视图选项</div>
          <div className="space-y-3">
            <PreviewCheckbox label="打印平台" checked={ctx.showBed} onClick={ctx.toggleBed} />
            <PreviewCheckbox label="喷嘴" checked={showNozzle} onClick={() => setShowNozzle(!showNozzle)} />
            <PreviewCheckbox label="走线" checked={showToolpath} onClick={() => setShowToolpath(!showToolpath)} />
            <PreviewCheckbox label="空驶移动" checked={travelVisible} onClick={toggleTravel} />
            <PreviewCheckbox label="打印头" checked={false} onClick={() => {}} disabled />
            <PreviewCheckbox label="Z 跳跃" checked={false} onClick={() => {}} disabled />
          </div>
        </section>

        {/* 色彩方案 */}
        <section className={`${CARD_BASE} flex max-h-[420px] w-[192px] flex-col`}>
          <div className={TITLE_CLS}>色彩方案</div>
          <select
            value={colorMode}
            onChange={() => setColorMode("toolpath")}
            className={INPUT_CLS}
          >
            <option value="toolpath">走线类型</option>
          </select>

          <div className="mt-3 flex-1 overflow-y-auto pr-1 custom-scrollbar">
            <div className="space-y-2">
              {typeRows.map((row) => (
                <button
                  key={row.type}
                  onClick={() => ctx.toggleGcodeType(row.type)}
                  className="flex w-full items-center gap-3 rounded-md px-0.5 py-1 text-left text-[12px] font-medium text-slate-700 transition-opacity hover:opacity-80"
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-[2px] shadow-sm"
                    style={{ backgroundColor: row.color, opacity: row.visible ? 1 : 0.3 }}
                  />
                  <span
                    className={`truncate font-medium ${
                      row.visible ? "text-slate-700" : "opacity-45"
                    }`}
                  >
                    {row.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 底部：X / Y / Z + 速度（横向并排） */}
        <section className={`${CARD_BASE} w-[192px]`}>
          <div className="flex items-center gap-4 text-[12px] tabular-nums text-slate-500">
            <div className="flex-1">
              <div className="text-[10px] font-normal text-slate-400">X</div>
              <div className="text-[13px] font-semibold text-slate-700 tabular-nums">
                {currentPosition[0].toFixed(3)}
              </div>
            </div>
            <div className="flex-1">
              <div className="text-[10px] font-normal text-slate-400">Y</div>
              <div className="text-[13px] font-semibold text-slate-700 tabular-nums">
                {currentPosition[1].toFixed(3)}
              </div>
            </div>
            <div className="flex-1">
              <div className="text-[10px] font-normal text-slate-400">Z</div>
              <div className="text-[13px] font-semibold text-slate-700 tabular-nums">
                {currentPosition[2].toFixed(3)}
              </div>
            </div>
          </div>
          <div className="mt-3 border-t border-gray-100 pt-3 text-[12px]">
            <span className="text-slate-400">速度: </span>
            <span className="font-semibold tabular-nums text-slate-700">
              {currentSpeed.toFixed(0)}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

function PreviewCheckbox({
  label,
  checked,
  onClick,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center gap-3 text-[12px] font-medium transition-opacity ${
        disabled
          ? "cursor-not-allowed text-slate-300"
          : "text-slate-700 hover:opacity-80"
      }`}
    >
      <span
        className={`flex h-[18px] w-[18px] items-center justify-center rounded-[4px] border transition-colors ${
          checked
            ? "border-emerald-500 bg-emerald-500 text-white"
            : "border-slate-300 bg-white text-transparent"
        }`}
      >
        <Check className="h-3 w-3" strokeWidth={3} />
      </span>
      <span>{label}</span>
    </button>
  );
}

// 自定义竖向滑块：支持按住圆点/竖线拖拽，跟手更新
function LayerSlider({
  totalLayers,
  currentLayerIndex,
  fillPct,
  markerBottom,
  onChange,
}: {
  totalLayers: number;
  currentLayerIndex: number;
  fillPct: string;
  markerBottom: string;
  onChange: (index: number) => void;
}) {
  const trackRef = React.useRef<HTMLDivElement | null>(null);
  const draggingRef = React.useRef(false);

  const indexFromClientY = React.useCallback(
    (clientY: number) => {
      const el = trackRef.current;
      if (!el) return currentLayerIndex;
      const rect = el.getBoundingClientRect();
      const ratio = 1 - (clientY - rect.top) / rect.height; // 底=0，顶=1
      const clamped = Math.max(0, Math.min(1, ratio));
      return Math.round(clamped * (totalLayers - 1));
    },
    [currentLayerIndex, totalLayers]
  );

  React.useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      onChange(indexFromClientY(e.clientY));
    };
    const onUp = () => {
      draggingRef.current = false;
      document.body.style.cursor = "";
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [indexFromClientY, onChange]);

  const startDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    draggingRef.current = true;
    document.body.style.cursor = "ns-resize";
    onChange(indexFromClientY(e.clientY));
  };

  return (
    <div
      ref={trackRef}
      onPointerDown={startDrag}
      className="absolute left-0 top-0 bottom-0 w-[24px] cursor-pointer touch-none select-none"
      style={{ paddingLeft: "8px" }}
      role="slider"
      aria-label="层数"
      aria-valuemin={0}
      aria-valuemax={Math.max(totalLayers - 1, 0)}
      aria-valuenow={currentLayerIndex}
    >
      {/* 竖线（3px 宽，居中在 24px 容器内） */}
      <div className="relative h-full w-[3px] -translate-x-1/2 rounded-full bg-slate-200">
        <div
          className="absolute bottom-0 w-full rounded-full bg-emerald-500"
          style={{ height: fillPct }}
        />
      </div>
      {/* 实心绿色圆点手柄（更大、显眼、贴竖线左外侧） */}
      <div
        className="absolute h-[14px] w-[14px] rounded-full bg-emerald-500 shadow-md ring-2 ring-white"
        style={{
          left: "-1px",
          bottom: markerBottom,
          marginBottom: "-7px",
          pointerEvents: "none",
        }}
      />
    </div>
  );
}