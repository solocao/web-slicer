"use client";

import * as React from "react";
import { CARD_BASE } from "./shared";

type LayerHeightCardProps = {
  currentLayerIndex: number;
  currentLayerZ: number;
  totalLayers: number;
  setLayerIndex: (index: number) => void;
};

export function LayerHeightCard({
  currentLayerIndex,
  currentLayerZ,
  totalLayers,
  setLayerIndex,
}: LayerHeightCardProps) {
  const safeTotalLayers = Math.max(totalLayers, 1);
  const layerProgress = safeTotalLayers === 1 ? 1 : currentLayerIndex / (safeTotalLayers - 1);
  const markerBottom = `${Math.max(0, Math.min(1, layerProgress)) * 100}%`;
  const fillPct = `${((currentLayerIndex + 1) / safeTotalLayers) * 100}%`;
  const tickRows = [
    {
      key: "top",
      layer: String(totalLayers),
      height: (totalLayers * 0.2).toFixed(2),
      emphasize: true,
    },
    {
      key: "upper",
      layer: String(Math.round(totalLayers * 0.75)),
      height: null,
      emphasize: false,
    },
    {
      key: "middle",
      layer: String(Math.round(totalLayers * 0.5)),
      height: null,
      emphasize: false,
    },
    {
      key: "lower",
      layer: String(Math.round(totalLayers * 0.25)),
      height: null,
      emphasize: false,
    },
    {
      key: "bottom",
      layer: "1",
      height: "0.20",
      emphasize: true,
    },
  ] as const;

  return (
    <section
      className={`${CARD_BASE} flex w-[108px] flex-col items-center`}
      style={{ minHeight: "460px" }}
    >
      <div className="mb-4 whitespace-nowrap text-center text-[12px] font-semibold text-slate-700">
        层高 (mm)
      </div>

      <div className="mb-6 w-[78px] rounded-[10px] border border-slate-200 bg-white px-2 py-1.5 text-center text-[13px] font-semibold tabular-nums text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        {currentLayerZ.toFixed(2)}
      </div>

      <div className="relative flex w-full flex-1 justify-center pb-3">
        <div className="relative w-[96px] self-stretch">
          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2">
            <LayerSlider
              totalLayers={safeTotalLayers}
              currentLayerIndex={Math.max(currentLayerIndex, 0)}
              currentLayerZ={currentLayerZ}
              fillPct={fillPct}
              markerBottom={markerBottom}
              onChange={setLayerIndex}
            />
          </div>

          <div className="pointer-events-none absolute -top-4 left-1/2 flex -translate-x-[calc(100%+11px)] flex-col items-end text-[8px] font-medium leading-none text-slate-400">
            <span>层数</span>
          </div>

          <div className="pointer-events-none absolute -top-4 left-1/2 flex translate-x-[14px] flex-col text-[8px] font-medium leading-none text-slate-400">
            <span>高度</span>
          </div>

          <div className="pointer-events-none absolute inset-y-0 left-1/2 flex -translate-x-[calc(100%+11px)] flex-col justify-between text-right text-[9px] leading-none text-slate-500">
            {tickRows.map((row) => (
              <span
                key={`${row.key}-layer`}
                className={`tabular-nums ${row.emphasize ? "font-semibold text-slate-600" : ""}`}
              >
                {row.layer}
              </span>
            ))}
          </div>

          <div className="pointer-events-none absolute inset-y-0 left-1/2 flex translate-x-[14px] flex-col justify-between text-[9px] leading-none text-slate-400">
            {tickRows.map((row) => (
              <span
                key={`${row.key}-height`}
                className={`tabular-nums ${row.emphasize ? "font-medium text-slate-400" : "opacity-0"}`}
              >
                {row.height ?? "0.00"}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function LayerSlider({
  totalLayers,
  currentLayerIndex,
  currentLayerZ,
  fillPct,
  markerBottom,
  onChange,
}: {
  totalLayers: number;
  currentLayerIndex: number;
  currentLayerZ: number;
  fillPct: string;
  markerBottom: string;
  onChange: (index: number) => void;
}) {
  const trackRef = React.useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  const [hoverIndex, setHoverIndex] = React.useState<number | null>(null);

  const indexFromClientY = React.useCallback(
    (clientY: number) => {
      const el = trackRef.current;
      if (!el) return currentLayerIndex;
      const rect = el.getBoundingClientRect();
      const ratio = 1 - (clientY - rect.top) / rect.height;
      const clamped = Math.max(0, Math.min(1, ratio));
      return Math.round(clamped * (totalLayers - 1));
    },
    [currentLayerIndex, totalLayers]
  );

  const updateHover = React.useCallback(
    (clientY: number) => {
      setHoverIndex(indexFromClientY(clientY));
    },
    [indexFromClientY]
  );

  const startDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    setHovered(true);
    document.body.style.cursor = "ns-resize";
    const nextIndex = indexFromClientY(e.clientY);
    setHoverIndex(nextIndex);
    onChange(nextIndex);
  };

  const stopDrag = (e?: React.PointerEvent) => {
    if (e && e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
    document.body.style.cursor = "";
  };

  const displayIndex = hoverIndex ?? currentLayerIndex;
  const displayBottom =
    totalLayers <= 1 ? "100%" : `${(displayIndex / (totalLayers - 1)) * 100}%`;
  const displayHeight = hoverIndex === null ? currentLayerZ : (displayIndex + 1) * 0.2;
  const showTooltip = hovered || dragging;

  return (
    <div
      ref={trackRef}
      onPointerDown={startDrag}
      onPointerMove={(e) => {
        updateHover(e.clientY);
        if (dragging) {
          onChange(indexFromClientY(e.clientY));
        }
      }}
      onPointerEnter={(e) => {
        setHovered(true);
        updateHover(e.clientY);
      }}
      onPointerLeave={() => {
        if (!dragging) {
          setHovered(false);
          setHoverIndex(null);
        }
      }}
      onPointerUp={(e) => {
        stopDrag(e);
        updateHover(e.clientY);
      }}
      onPointerCancel={(e) => {
        stopDrag(e);
        setHovered(false);
        setHoverIndex(null);
      }}
      className="relative flex h-full w-[28px] cursor-ns-resize touch-none select-none justify-center"
      role="slider"
      aria-label="层数"
      aria-valuemin={0}
      aria-valuemax={Math.max(totalLayers - 1, 0)}
      aria-valuenow={currentLayerIndex}
    >
      <div
        className={`pointer-events-none absolute left-1/2 z-20 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium leading-none text-slate-600 shadow-[0_4px_12px_rgba(15,23,42,0.08)] ${
          showTooltip ? "visible" : "invisible"
        }`}
        style={{
          bottom: displayBottom,
          transform: "translate(-50%, calc(100% + 10px))",
        }}
      >
        <span className="tabular-nums text-slate-700">层 {displayIndex + 1}</span>
        <span className="mx-1 text-slate-300">·</span>
        <span className="tabular-nums text-slate-400">{displayHeight.toFixed(2)} mm</span>
      </div>
      <div className="relative z-0 h-full w-[4px] rounded-full bg-slate-200">
        <div
          className="absolute bottom-0 w-full rounded-full bg-emerald-500"
          style={{ height: fillPct }}
        />
      </div>
      <div
        className={`absolute left-1/2 z-10 h-[14px] w-[14px] -translate-x-1/2 rounded-full border border-white bg-emerald-500 ring-2 ring-white transition-shadow ${
          showTooltip
            ? "shadow-[0_6px_14px_rgba(16,185,129,0.32)]"
            : "shadow-[0_4px_10px_rgba(16,185,129,0.25)]"
        }`}
        style={{
          bottom: markerBottom,
          marginBottom: "-7px",
          pointerEvents: "none",
        }}
      />
    </div>
  );
}
