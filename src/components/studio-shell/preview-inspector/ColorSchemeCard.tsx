"use client";

import { useApp } from "@/context/AppContext";
import {
  PREVIEW_COLOR_MODE_OPTIONS,
  type PreviewColorMode,
  type PreviewColorSchemeRow,
} from "@/lib/gcode-color-modes";
import { CARD_BASE, INPUT_CLS, TITLE_CLS } from "./shared";

type ColorSchemeCardProps = {
  colorMode: PreviewColorMode;
  setColorMode: (value: PreviewColorMode) => void;
  rows: PreviewColorSchemeRow[];
};

export function ColorSchemeCard({
  colorMode,
  setColorMode,
  rows,
}: ColorSchemeCardProps) {
  const ctx = useApp();

  return (
    <section className={`${CARD_BASE} flex max-h-[420px] w-[192px] flex-col`}>
      <div className={TITLE_CLS}>色彩方案</div>
      <select
        value={colorMode}
        onChange={(e) => setColorMode(e.target.value as PreviewColorMode)}
        className={INPUT_CLS}
      >
        {PREVIEW_COLOR_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <div className="mt-3 custom-scrollbar flex-1 overflow-y-auto pr-1">
        <div className="space-y-2">
          {rows.map((row) => (
            <button
              key={row.key}
              onClick={() => row.interactive && row.type && ctx.toggleGcodeType(row.type)}
              className={`flex w-full items-center gap-3 rounded-md px-0.5 py-1 text-left text-[12px] font-medium text-slate-700 ${
                row.interactive ? "transition-opacity hover:opacity-80" : "cursor-default"
              }`}
            >
              <span
                className="h-3 w-3 shrink-0 rounded-[2px] shadow-sm"
                style={{ backgroundColor: row.color, opacity: row.visible ? 1 : 0.3 }}
              />
              <span className={`truncate font-medium ${row.visible ? "text-slate-700" : "opacity-45"}`}>
                {row.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
