"use client";

type PositionInfoCardProps = {
  currentPosition: [number, number, number];
  currentSpeed: number;
};

export function PositionInfoCard({
  currentPosition,
  currentSpeed,
}: PositionInfoCardProps) {
  return (
    <section className="pointer-events-auto flex items-center gap-5 rounded-[16px] border border-black/80 bg-black/92 px-8 py-3 shadow-[0_10px_24px_rgba(15,23,42,0.22)]">
      <Metric label="X" value={currentPosition[0].toFixed(3)} />
      <Metric label="Y" value={currentPosition[1].toFixed(3)} />
      <Metric label="Z" value={currentPosition[2].toFixed(3)} />
      <div className="text-[14px] font-semibold tabular-nums text-slate-100">
        <span className="mr-2 text-slate-200">速度:</span>
        {currentSpeed.toFixed(0)}
      </div>
    </section>
  );
}

function Metric({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="text-[14px] font-semibold tabular-nums text-slate-100">
      <span className="mr-2 text-slate-300">{label}:</span>
      {value}
    </div>
  );
}
