"use client";

import { useApp } from "@/context/AppContext";
import { ToggleRow, type SidebarThemeClasses } from "@/components/studio-right-sidebar/shared";

export default function StudioRightSidebarFooter({ c }: { c: SidebarThemeClasses }) {
  const ctx = useApp();

  return (
    <div className={`border-t px-4 py-3 ${ctx.theme === "dark" ? "border-white/10" : "border-[#e5e7eb]"}`}>
      <h3 className={`mb-2 text-[11px] font-semibold ${c.muted}`}>附加功能</h3>
      <div className="space-y-2">
        <ToggleRow label="Auto Supports" checked={ctx.support.enabled} onChange={(checked) => ctx.setSupport({ enabled: checked })} compact />
        <ToggleRow label="Brim / Skirt" checked={true} onChange={() => undefined} compact disabled />
        <ToggleRow label="Top Surface Ironing" checked={false} onChange={() => undefined} compact disabled />
      </div>
    </div>
  );
}
