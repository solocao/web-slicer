"use client";

import { useEffect } from "react";
import { AppProvider, useApp } from "@/context/AppContext";
import Viewer3D from "@/components/Viewer3D";
import PlateList from "@/components/PlateList";
import ControlPanel from "@/components/ControlPanel";
import GCodeOverlay from "@/components/GCodeOverlay";

function AppShell() {
  const ctx = useApp();

  // Apply theme attribute on mount and on change
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", ctx.theme);
  }, [ctx.theme]);

  return (
    <div className="grid h-full" style={{ gridTemplateColumns: "280px 1fr 320px" }}>
      {/* Left: Plate list */}
      <PlateList />

      {/* Center: 3D Viewer */}
      <Viewer3D />

      {/* G-code overlay (rendered when in gcode view mode) */}
      {ctx.viewMode === "gcode" && ctx.gcodePreview && (
        <GCodeOverlay preview={ctx.gcodePreview} />
      )}

      {/* Right: Controls */}
      <ControlPanel />
    </div>
  );
}

export default function Home() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
