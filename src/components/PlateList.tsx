"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import * as THREE from "three";

export default function PlateList() {
  const ctx = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const handleFile = useCallback(
    (file: File) => {
      const ext = file.name.split(".").pop()?.toLowerCase() || "";
      if (["3mf", "stl", "obj", "step", "stp"].includes(ext)) {
        ctx.loadFile(file).catch((err) => {
          console.error("加载模型失败:", err);
          alert(`加载失败: ${err.message}`);
        });
      }
    },
    [ctx]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const onInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  // Collect plate colors
  const getPlateColors = (idx: number) => {
    const plate = ctx.plates[idx];
    if (!plate?.group) return [];
    const used = new Set<string>();
    plate.group.traverse((o) => {
      if (o instanceof THREE.Mesh && o.userData.extruder != null) {
        const color = ctx.filamentColors[o.userData.extruder - 1];
        if (color) used.add(color);
      }
    });
    return Array.from(used);
  };

  // Update thumbnails when plates/theme changes
  const plateThumbsRef = useRef<HTMLDivElement>(null);

  return (
    <div className="p-4 overflow-y-auto bg-[var(--panel-bg)] h-full">
      <h2 className="text-[15px] font-medium mb-4">盘子列表</h2>

      {/* Dropzone */}
      <label
        className={`block border-1.5 border-dashed rounded-xl px-3 py-7 text-center cursor-pointer transition-all mb-5 ${
          dragOver
            ? "border-[var(--primary)] bg-[var(--dropzone-hover)]"
            : "border-[var(--dropzone-border)]"
        }`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
      >
        <div className="text-[13px]">
          {ctx.currentFile ? ctx.currentFile.name : "拖入或选择模型文件"}
        </div>
        <small className="text-[#8b8b8e] text-[11px] block mt-1.5">
          {ctx.currentFile ? "点击更换文件" : "支持 3MF / STL / OBJ / STEP"}
        </small>
        <input
          ref={fileInputRef}
          type="file"
          accept=".3mf,.stl,.obj,.step,.stp"
          className="hidden"
          onChange={onInputChange}
        />
      </label>

      {/* Plate list */}
      <div ref={plateThumbsRef}>
        {ctx.plates.map((p, i) => {
          const colors = getPlateColors(i);
          const isActive = i === ctx.currentPlate;
          const layout = ctx.plateLayouts[p.index];
          const isEmpty = !layout || layout.instances.length === 0;

          return (
            <div
              key={p.index}
              className={`flex items-center gap-3 p-2.5 rounded-lg cursor-pointer mb-1.5 border transition-colors ${
                isActive
                  ? "bg-[var(--accent-bg)] border-[var(--accent-border)]"
                  : "bg-[var(--surface)] border-transparent hover:bg-[var(--surface-hover)]"
              }`}
              onClick={() => ctx.switchPlate(i)}
            >
              {/* thumbnail */}
              <div className="w-12 h-12 rounded-md bg-[var(--thumb-bg)] flex items-center justify-center shrink-0 overflow-hidden">
                {/* thumbnail rendered on the fly */}
                <PlateThumbnail
                  idx={i}
                  plate={p}
                  theme={ctx.theme}
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-medium">盘 {p.index}</span>
                  <span className="text-[10px] text-[var(--text-secondary)]">
                    {p.objectIds.length} 对象
                  </span>
                  {isEmpty && (
                    <span className="text-[10px] text-[var(--text-tertiary, #8b8b8e)]">空盘</span>
                  )}
                </div>
                <div className="flex items-center gap-1 mt-1 flex-wrap">
                  {colors.map((c) => (
                    <span
                      key={c}
                      className="w-2.5 h-2.5 rounded-full border border-white/15"
                      style={{ background: c, boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.1)" }}
                      title={c}
                    />
                  ))}
                </div>
              </div>
              {/* Delete (empty plates only) */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (isEmpty) ctx.deletePlate(p.index);
                }}
                disabled={!isEmpty}
                title={isEmpty ? "删除空盘" : "请先移走盘内对象"}
                className="w-6 h-6 rounded-md flex items-center justify-center text-[13px] shrink-0 transition-colors disabled:opacity-25 disabled:cursor-not-allowed hover:bg-[var(--surface-hover)] text-[var(--text-secondary)]"
              >
                ×
              </button>
            </div>
          );
        })}

        {/* Create plate */}
        <button
          onClick={ctx.createPlate}
          className="w-full py-2 rounded-lg border border-dashed border-[var(--border)] text-[12px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)] transition-colors flex items-center justify-center gap-1"
        >
          <span className="text-[14px] leading-none">+</span> 新建盘
        </button>
      </div>

      {/* Current plate objects: cross-plate move */}
      {(() => {
        const cur = ctx.plates[ctx.currentPlate];
        if (!cur) return null;
        const layout = ctx.plateLayouts[cur.index];
        if (!layout || layout.instances.length === 0) return null;
        const objIds = Array.from(new Set(layout.instances.map((i) => i.objId)));
        const otherPlates = ctx.plates.filter((p) => p.index !== cur.index);
        if (otherPlates.length === 0) return null;
        return (
          <div className="mt-3 rounded-lg border border-[var(--border)] px-3 py-2.5" style={{ background: "var(--surface-hover, rgba(128,128,128,0.06))" }}>
            <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-2">
              移动对象到其它盘
            </div>
            <div className="space-y-1.5">
              {objIds.map((oid) => (
                <div key={oid} className="flex items-center gap-2">
                  <span className="text-[11px] text-[var(--text-secondary)] flex-1 truncate">
                    {layout.instances.filter((i) => i.objId === oid).length > 1
                      ? `对象 ${oid} ×${layout.instances.filter((i) => i.objId === oid).length}`
                      : `对象 ${oid}`}
                  </span>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const t = parseInt(e.target.value);
                      if (!isNaN(t)) ctx.moveObject(cur.index, oid, t);
                    }}
                    className="w-[92px] bg-[var(--btn-bg)] border border-[var(--border)] text-[var(--btn-text)] rounded text-[11px] px-1.5 py-1 cursor-pointer focus:outline-none"
                  >
                    <option value="">移到…</option>
                    {otherPlates.map((p) => (
                      <option key={p.index} value={p.index}>盘 {p.index}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Meta info */}
      {ctx.plates.length > 0 && (
        <div className="mt-4 text-xs text-[var(--text-secondary)] leading-relaxed">
          <span className="inline-block px-2 py-0.5 bg-[var(--badge-bg)] text-[var(--badge-text)] rounded text-[11px] mr-1">
            {ctx.plates.length} 盘
          </span>
          <span className="inline-block px-2 py-0.5 bg-[var(--badge-bg)] text-[var(--badge-text)] rounded text-[11px]">
            {ctx.bedWidth}×{ctx.bedDepth}mm 床
          </span>
        </div>
      )}
    </div>
  );
}

/* ---- Mini thumbnail renderer ---- */
function PlateThumbnail({
  idx,
  plate,
  theme,
}: {
  idx: number;
  plate: { group: THREE.Group | null; objectIds: number[] };
  theme: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Render once per plate; re-render when the plate's object set changes (move between plates)
  useEffect(() => {
    if (!plate.group || plate.group.children.length === 0) return;

    const size = 64;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(theme === "dark" ? 0x0f0f10 : 0xe0e0e5);

    const camera = new THREE.PerspectiveCamera(35, 1, 1, 5000);
    const tempGroup = plate.group.clone();
    tempGroup.visible = true;
    tempGroup.traverse((o) => {
      if (o instanceof THREE.Mesh) o.visible = true;
    });
    scene.add(tempGroup);

    const bbox = new THREE.Box3().setFromObject(tempGroup);
    if (bbox.isEmpty()) return;
    const center = bbox.getCenter(new THREE.Vector3());
    const size3 = bbox.getSize(new THREE.Vector3());
    const dist = Math.max(size3.x, size3.y, size3.z) * 1.8 || 100;
    camera.position.set(center.x + dist, center.y + dist * 0.8, center.z + dist);
    camera.lookAt(center);

    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dir = new THREE.DirectionalLight(0xffffff, 0.8);
    dir.position.set(50, 100, 50);
    scene.add(dir);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(size, size);
    renderer.setPixelRatio(2);
    renderer.render(scene, camera);

    const container = document.getElementById(`thumb-container-${idx}`);
    if (container) {
      container.innerHTML = "";
      container.appendChild(renderer.domElement);
    }

    // Cleanup on unmount
    return () => {
      renderer.dispose();
      tempGroup.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry?.dispose();
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material?.dispose();
        }
      });
    };
  }, [plate.group, plate.objectIds.join(","), theme]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div id={`thumb-container-${idx}`} className="w-full h-full" />;
}
