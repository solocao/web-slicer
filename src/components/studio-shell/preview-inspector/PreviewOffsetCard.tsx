"use client";

import { CARD_BASE, INPUT_CLS, TITLE_CLS } from "./shared";

type PreviewOffsetCardProps = {
  offsetX: string;
  offsetZ: string;
  setOffsetX: (value: string) => void;
  setOffsetZ: (value: string) => void;
  onReset: () => void;
};

export function PreviewOffsetCard({
  offsetX,
  offsetZ,
  setOffsetX,
  setOffsetZ,
  onReset,
}: PreviewOffsetCardProps) {
  return (
    <section className={`${CARD_BASE} w-[208px] px-4 py-4`}>
      <div className="mb-3 flex items-center justify-between">
        <div className={TITLE_CLS}>预览偏移</div>
        <button
          type="button"
          onClick={onReset}
          className="text-[11px] font-medium text-emerald-600 transition-opacity hover:opacity-80"
        >
          归零
        </button>
      </div>

      <div className="space-y-2.5">
        <OffsetRow
          label="X"
          value={offsetX}
          onChange={setOffsetX}
        />
        <OffsetRow
          label="Z"
          value={offsetZ}
          onChange={setOffsetZ}
        />
      </div>

      <div className="mt-3 text-[11px] text-slate-400">单位 mm，输入后立即生效</div>
    </section>
  );
}

function OffsetRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex items-center gap-2">
      <span className="w-4 text-[12px] font-semibold text-slate-600">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode="decimal"
        className={`${INPUT_CLS} h-8 flex-1 px-2 text-[12px]`}
        placeholder="0"
      />
      <span className="text-[11px] text-slate-400">mm</span>
    </label>
  );
}
