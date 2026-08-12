"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { Grid3X3, Layers3, RefreshCw, RotateCcw } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { mat12To4, threeTo3mf } from "@/lib/transform";
import type { PlateData } from "@/lib/types";

// 3MF -> three rotation
const R = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
const Ri = new THREE.Matrix4().makeRotationX(Math.PI / 2);

type TransformMode = "translate" | "rotate" | "scale" | null;

export default function Viewer3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const ctx = useApp();

  const bedRef = useRef<THREE.Mesh | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const tcRef = useRef<TransformControls | null>(null);
  const plateRootsRef = useRef<Map<number, THREE.Group>>(new Map());

  const [transformMode, setTransformMode] = useState<TransformMode>(null);
  const [arrayOpen, setArrayOpen] = useState(false);
  const [arrayNx, setArrayNx] = useState(2);
  const [arrayNy, setArrayNy] = useState(1);
  const [arrayDx, setArrayDx] = useState(25);
  const [arrayDy, setArrayDy] = useState(25);
  const [cameraZoom, setCameraZoom] = useState(1);

  // Measurement
  const [measuring, setMeasuring] = useState(false);
  const [measurePoints, setMeasurePoints] = useState<THREE.Vector3[]>([]);
  const measureGroupRef = useRef<THREE.Group | null>(null);
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);

  const currentPlateData = ctx.plates[ctx.currentPlate];
  const currentBedCenterX = currentPlateData?.bedCenterX ?? ctx.bedWidth / 2;
  const currentBedCenterZ = currentPlateData?.bedCenterZ ?? -ctx.bedDepth / 2;
  const currentBedSize = currentPlateData?.bedSize ?? Math.max(ctx.bedWidth, ctx.bedDepth);

  const getThemeBg = useCallback(() => {
    if (typeof window === "undefined") return "#1a1a1c";
    return getComputedStyle(document.documentElement).getPropertyValue("--viewer-bg").trim() || "#1a1a1c";
  }, []);

  /* ---- Initialize scene ---- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const w = container.clientWidth;
    const h = container.clientHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(getThemeBg());
    ctx.sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 10000);
    camera.position.set(320, 260, 190);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    rendererRef.current = renderer;
    scene.userData.renderer = renderer;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(130, 20, -130);
    controlsRef.current = controls;

    const tc = new TransformControls(camera, renderer.domElement);
    tc.addEventListener("dragging-changed", (e: any) => {
      controls.enabled = !e.value;
      if (e.value === false && tc.object) {
        // Drag finished -> persist user transform (three space) to 3MF space
        const root = tc.object as THREE.Group;
        const plateIdx = root.userData.plateIdx as number;
        if (typeof plateIdx === "number") {
          ctx.setPlateUserMatrix(plateIdx, threeTo3mf(root.matrix));
        }
      }
    });
    tc.visible = false;
    scene.add(tc);
    tcRef.current = tc;

    // Lights
    const ambient = new THREE.AmbientLight(0xffffff, 0.75);
    scene.add(ambient);
    ctx.ambientLightRef.current = ambient;

    const key = new THREE.DirectionalLight(0xffffff, 1.0);
    key.position.set(250, 400, 250);
    scene.add(key);
    ctx.keyLightRef.current = key;

    const fill = new THREE.DirectionalLight(0xffffff, 0.5);
    fill.position.set(-250, 200, -250);
    scene.add(fill);
    ctx.fillLightRef.current = fill;

    const back = new THREE.DirectionalLight(0xffffff, 0.35);
    back.position.set(-200, 150, -200);
    scene.add(back);
    ctx.backLightRef.current = back;

    function animate() {
      animFrameRef.current = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    }
    animate();

    function onResize() {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      if (cameraRef.current) {
        cameraRef.current.aspect = w / h;
        cameraRef.current.updateProjectionMatrix();
      }
      rendererRef.current?.setSize(w, h);
    }
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      tc.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
      controls.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---- Build / rebuild the printer bed ---- */
  useEffect(() => {
    const scene = ctx.sceneRef.current;
    if (!scene) return;

    const bedColor = ctx.theme === "dark" ? 0x111114 : 0xd8d8dc;
    const gridCenter = ctx.theme === "dark" ? 0x444444 : 0xb0b0b8;
    const gridSub = ctx.theme === "dark" ? 0x2a2a2a : 0xdbdbe0;

      const w = ctx.bedWidth;
      const d = ctx.bedDepth;
      const size = Math.max(currentBedSize, w, d);
      const cx = currentBedCenterX;
      const cz = currentBedCenterZ;

    if (bedRef.current) {
      scene.remove(bedRef.current);
      bedRef.current.geometry.dispose();
      (bedRef.current.material as THREE.Material).dispose();
      bedRef.current = null;
    }
    if (gridRef.current) {
      scene.remove(gridRef.current);
      gridRef.current.geometry.dispose();
      (gridRef.current.material as THREE.Material).dispose();
      gridRef.current = null;
    }

      const bedGeo = new THREE.PlaneGeometry(size, size);
    const bedMat = new THREE.MeshStandardMaterial({ color: bedColor, roughness: 0.9, metalness: 0.1 });
    const bed = new THREE.Mesh(bedGeo, bedMat);
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(cx, 0, cz);
    scene.add(bed);
    bedRef.current = bed;

      const grid = new THREE.GridHelper(size, Math.round(size / 10), new THREE.Color(gridCenter), new THREE.Color(gridSub));
    grid.position.set(cx, 0.05, cz);
    scene.add(grid);
    gridRef.current = grid;

    bed.visible = ctx.showBed && ctx.viewMode === "model";
    grid.visible = ctx.showBed && ctx.showGrid && ctx.viewMode === "model";
    }, [ctx.bedWidth, ctx.bedDepth, ctx.theme, currentBedCenterX, currentBedCenterZ, currentBedSize]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- Render plate instances (user transform + array copies) ---- */
  useEffect(() => {
    const scene = ctx.sceneRef.current;
    if (!scene) return;

    // Remove old roots
    for (const root of plateRootsRef.current.values()) {
      scene.remove(root);
    }
    plateRootsRef.current.clear();
    if (tcRef.current?.object) tcRef.current.detach();

    for (const plate of ctx.plates) {
      if (!plate.group) continue;
      const layout = ctx.plateLayouts[plate.index];
      if (!layout) continue;

      const root = new THREE.Group();
      root.name = `plateRoot_${plate.index}`;
      root.userData.plateIdx = plate.index;
      applyUserToRoot(root, layout.userMatrix);
      scene.add(root);
      plateRootsRef.current.set(plate.index, root);

      for (const inst of layout.instances) {
          const template = plate.group.children.find((child) => child.name === `object_${inst.objId}`);
          if (!template) continue;

        const wrapper = new THREE.Group();
        // instance matrix in three space = R * base
        const baseThree = new THREE.Matrix4().multiplyMatrices(R, mat12To4(inst.matrix));
        const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3();
        baseThree.decompose(pos, quat, scl);
        wrapper.position.copy(pos);
        wrapper.quaternion.copy(quat);
        wrapper.scale.copy(scl);

          const objectClone = template.clone(true);
          const originalBuild = ctx.getOriginalBuildMatrix(inst.objId);
          if (originalBuild) {
            const inverseBuild = mat12To4(originalBuild).invert();
            objectClone.applyMatrix4(inverseBuild);
          }

          wrapper.add(objectClone);
        root.add(wrapper);
      }

      // Visibility: only current plate (compare by plate index, currentPlate is array index)
      root.visible =
        plate.index === ctx.plates[ctx.currentPlate]?.index && ctx.viewMode === "model";
    }

    // Re-attach transform controls if a mode is active
    if (transformMode && tcRef.current) {
      const root = plateRootsRef.current.get(ctx.currentPlate);
      if (root) {
        tcRef.current.attach(root);
        tcRef.current.setMode(transformMode);
        tcRef.current.visible = true;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx.plates, ctx.plateLayouts, ctx.currentPlate, ctx.viewMode, transformMode]);

  /* ---- Transform controls mode ---- */
  useEffect(() => {
    const tc = tcRef.current;
    if (!tc) return;
    if (!transformMode || ctx.viewMode !== "model") {
      tc.detach();
      tc.visible = false;
      return;
    }
    const root = plateRootsRef.current.get(ctx.currentPlate);
    if (root) {
      tc.attach(root);
      tc.setMode(transformMode);
      tc.visible = true;
    }
  }, [transformMode, ctx.currentPlate, ctx.viewMode]);

  /* ---- W / E / R shortcuts for transform modes (skip when typing) ---- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.closest("input, textarea, select") || target.isContentEditable)
      ) {
        return;
      }
      if (!ctx.currentFile || ctx.viewMode !== "model") return;
      const k = e.key.toLowerCase();
      if (k === "w" || k === "e" || k === "r") {
        e.preventDefault();
        const mode = k === "w" ? "translate" : k === "e" ? "rotate" : "scale";
        setMeasuring(false);
        setTransformMode((m) => (m === mode ? null : mode));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ctx.currentFile, ctx.viewMode]);

  function applyUserToRoot(root: THREE.Group, user12: number[]) {
    const uThree = new THREE.Matrix4().multiplyMatrices(R, mat12To4(user12)).multiply(Ri);
    const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3();
    uThree.decompose(pos, quat, scl);
    root.position.copy(pos);
    root.quaternion.copy(quat);
    root.scale.copy(scl);
    root.updateMatrixWorld(true);
  }

  /* ---- Fit camera to bed ---- */
  const fitCameraToBed = useCallback(() => {
    if (!cameraRef.current || !controlsRef.current) return;
      const w = Math.max(ctx.bedWidth, currentBedSize);
      const d = Math.max(ctx.bedDepth, currentBedSize);
      const cx = currentBedCenterX;
      const cz = currentBedCenterZ;
      const maxDim = Math.max(w, d, ctx.printableHeight, 100);
    const dist = maxDim * 1.9;
    controlsRef.current.target.set(cx, ctx.printableHeight * 0.15, cz);
    cameraRef.current.position.set(cx + dist * 0.65, dist * 0.55, cz + dist * 0.85);
    cameraRef.current.zoom = 1;
    cameraRef.current.updateProjectionMatrix();
    setCameraZoom(1);
    }, [ctx.bedWidth, ctx.bedDepth, ctx.printableHeight, currentBedCenterX, currentBedCenterZ, currentBedSize]);

  const setPresetView = useCallback((preset: "top" | "front" | "right" | "iso") => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    const target = controls.target.clone();
    const distance = camera.position.distanceTo(target) || 300;

    switch (preset) {
      case "top":
        camera.position.set(target.x, target.y + distance, target.z + 0.001);
        break;
      case "front":
        camera.position.set(target.x, target.y + distance * 0.16, target.z + distance);
        break;
      case "right":
        camera.position.set(target.x + distance, target.y + distance * 0.16, target.z);
        break;
      case "iso":
      default:
        camera.position.set(
          target.x + distance * 0.62,
          target.y + distance * 0.55,
          target.z + distance * 0.82
        );
        break;
    }

    camera.lookAt(target);
    controls.update();
  }, []);

  const applyZoom = useCallback((zoom: number) => {
    const camera = cameraRef.current;
    if (!camera) return;
    const next = Math.min(2.5, Math.max(0.6, zoom));
    camera.zoom = next;
    camera.updateProjectionMatrix();
    setCameraZoom(next);
  }, []);

  /* ---- Register scene callbacks ---- */
  useEffect(() => {
    ctx.onLoadPlates.current = () => fitCameraToBed();
    ctx.onSwitchPlate.current = () => fitCameraToBed();
    ctx.onResetCamera.current = () => fitCameraToBed();
    return () => {
      ctx.onLoadPlates.current = null;
      ctx.onSwitchPlate.current = null;
      ctx.onResetCamera.current = null;
    };
  }, [fitCameraToBed]);

  /* ---- React to toggles ---- */
  useEffect(() => {
    if (bedRef.current) bedRef.current.visible = ctx.showBed && ctx.viewMode === "model";
    if (gridRef.current) gridRef.current.visible = ctx.showBed && ctx.showGrid && ctx.viewMode === "model";
  }, [ctx.showBed, ctx.showGrid, ctx.viewMode]);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = ctx.autoRotate;
      controlsRef.current.autoRotateSpeed = 2;
    }
  }, [ctx.autoRotate]);

  useEffect(() => {
    if (ctx.sceneRef.current) {
      ctx.sceneRef.current.background = new THREE.Color(getThemeBg());
    }
  }, [ctx.theme]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- React to viewMode (camera fit for g-code) ---- */
  useEffect(() => {
    if (ctx.viewMode === "gcode" && ctx.gcodePreview && cameraRef.current && controlsRef.current) {
      const bb = ctx.gcodePreview.boundingBox;
      const tx = (bb.min[0] + bb.max[0]) / 2;
      const ty = (bb.min[2] + bb.max[2]) / 2;
      const tz = -(bb.min[1] + bb.max[1]) / 2;
      const maxDim = Math.max(bb.max[0] - bb.min[0], bb.max[1] - bb.min[1], bb.max[2] - bb.min[2], 100);
      const dist = maxDim * 1.8;
      controlsRef.current.target.set(tx, ty, tz);
      cameraRef.current.position.set(tx + dist * 0.6, ty + dist * 0.5, tz + dist * 0.8);
      cameraRef.current.zoom = 1;
      cameraRef.current.updateProjectionMatrix();
      setCameraZoom(1);
    } else if (ctx.viewMode === "model") {
      fitCameraToBed();
    }
  }, [ctx.viewMode, ctx.gcodePreview, fitCameraToBed]);

  /* ---- Measurement: pick points on model surface ---- */
  useEffect(() => {
    const dom = rendererRef.current?.domElement;
    const camera = cameraRef.current;
    if (!dom || !camera || !measuring) return;

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const onDown = (e: PointerEvent) => {
      pointerDownRef.current = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      const down = pointerDownRef.current;
      pointerDownRef.current = null;
      if (!down) return;
      // Ignore drags (camera orbit)
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      const rect = dom.getBoundingClientRect();
      ndc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const targets: THREE.Object3D[] = [];
      for (const root of plateRootsRef.current.values()) {
        if (root.visible) {
          root.traverse((o) => {
            if (o instanceof THREE.Mesh) targets.push(o);
          });
        }
      }
      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length === 0) return;
      const pt = hits[0].point.clone();
      setMeasurePoints((prev) => [...prev, pt]);
    };

    dom.addEventListener("pointerdown", onDown);
    dom.addEventListener("pointerup", onUp);
    return () => {
      dom.removeEventListener("pointerdown", onDown);
      dom.removeEventListener("pointerup", onUp);
    };
  }, [measuring]);

  /* ---- Render measurement overlay (points + lines + labels) ---- */
  useEffect(() => {
    const scene = ctx.sceneRef.current;
    if (!scene) return;
    // Remove previous measure group
    if (measureGroupRef.current) {
      scene.remove(measureGroupRef.current);
      disposeMeasureGroup(measureGroupRef.current);
      measureGroupRef.current = null;
    }
    if (measurePoints.length === 0) return;

    const group = new THREE.Group();
    const ptMat = new THREE.MeshBasicMaterial({ color: 0x2f81f7 });
    const ptGeo = new THREE.SphereGeometry(1.1, 12, 12);
    for (const p of measurePoints) {
      const m = new THREE.Mesh(ptGeo, ptMat);
      m.position.copy(p);
      group.add(m);
    }
    for (let i = 0; i + 1 < measurePoints.length; i += 2) {
      const a = measurePoints[i];
      const b = measurePoints[i + 1];
      const lineGeo = new THREE.BufferGeometry().setFromPoints([a, b]);
      const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x2f81f7, linewidth: 1 }));
      group.add(line);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const dist = a.distanceTo(b);
      const sprite = makeLabelSprite(`${dist.toFixed(1)} mm`);
      sprite.position.copy(mid);
      group.add(sprite);
    }
    scene.add(group);
    measureGroupRef.current = group;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measurePoints]);

  const clearMeasure = useCallback(() => setMeasurePoints([]), []);

  // Clear measurement state when a new model is loaded
  useEffect(() => {
    setMeasurePoints([]);
    setMeasuring(false);
  }, [ctx.currentFile]);

  const toolbarBtn = (active: boolean, onClick: () => void, label: string, title: string) => (
    <button
      onClick={onClick}
      title={title}
      className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors border ${
        active
          ? "bg-[var(--primary)] text-[var(--primary-text)] border-transparent"
          : "bg-[var(--panel-bg)] text-[var(--text-secondary)] border-[var(--border)] hover:text-[var(--text)]"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden bg-[var(--viewer-bg)]">
      {/* Model toolbar */}
      {ctx.viewMode === "model" && ctx.currentFile && (
        <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1.5 items-center bg-[var(--panel-bg)]/80 backdrop-blur-sm rounded-lg p-1.5 border border-[var(--border)]">
          {toolbarBtn(transformMode === "translate", () => { setTransformMode(transformMode === "translate" ? null : "translate"); setMeasuring(false); }, "移动", "移动模型 (W)")}
          {toolbarBtn(transformMode === "rotate", () => { setTransformMode(transformMode === "rotate" ? null : "rotate"); setMeasuring(false); }, "旋转", "旋转模型 (E)")}
          {toolbarBtn(transformMode === "scale", () => { setTransformMode(transformMode === "scale" ? null : "scale"); setMeasuring(false); }, "缩放", "缩放模型 (R)")}
          <span className="w-px h-5 bg-[var(--border)] mx-0.5" />
          {toolbarBtn(false, () => ctx.mirrorPlate(ctx.currentPlate), "镜像", "沿 X 轴镜像")}
          {toolbarBtn(false, () => ctx.autoArrange(ctx.currentPlate), "排列", "自动摆放")}
          <span className="w-px h-5 bg-[var(--border)] mx-0.5" />
          {toolbarBtn(false, () => ctx.resetPlate(ctx.currentPlate), "重置", "重置变换")}
          <div className="relative">
            {toolbarBtn(arrayOpen, () => setArrayOpen(!arrayOpen), "阵列", "复制阵列")}
            {arrayOpen && (
              <div className="absolute top-full left-0 mt-1 z-30 rounded-lg border border-[var(--border)] bg-[var(--panel-bg)] p-3 shadow-lg w-[220px]">
                <div className="grid grid-cols-2 gap-2 mb-2">
                  <label className="text-[10px] text-[var(--text-secondary)] block">数量 X
                    <input type="number" min={1} value={arrayNx} onChange={(e) => setArrayNx(parseInt(e.target.value) || 1)}
                      className="w-full bg-[var(--btn-bg)] border border-[var(--border)] rounded px-1.5 py-1 text-[11px] mt-0.5" />
                  </label>
                  <label className="text-[10px] text-[var(--text-secondary)] block">数量 Y
                    <input type="number" min={1} value={arrayNy} onChange={(e) => setArrayNy(parseInt(e.target.value) || 1)}
                      className="w-full bg-[var(--btn-bg)] border border-[var(--border)] rounded px-1.5 py-1 text-[11px] mt-0.5" />
                  </label>
                  <label className="text-[10px] text-[var(--text-secondary)] block">间距 X (mm)
                    <input type="number" min={0} step={1} value={arrayDx} onChange={(e) => setArrayDx(parseFloat(e.target.value) || 0)}
                      className="w-full bg-[var(--btn-bg)] border border-[var(--border)] rounded px-1.5 py-1 text-[11px] mt-0.5" />
                  </label>
                  <label className="text-[10px] text-[var(--text-secondary)] block">间距 Y (mm)
                    <input type="number" min={0} step={1} value={arrayDy} onChange={(e) => setArrayDy(parseFloat(e.target.value) || 0)}
                      className="w-full bg-[var(--btn-bg)] border border-[var(--border)] rounded px-1.5 py-1 text-[11px] mt-0.5" />
                  </label>
                </div>
                <button
                  onClick={() => { ctx.addArray(ctx.currentPlate, arrayNx, arrayNy, arrayDx, arrayDy); setArrayOpen(false); }}
                  className="w-full py-1.5 bg-[var(--primary)] text-[var(--primary-text)] rounded-md text-[11px] font-medium"
                >
                  应用阵列
                </button>
              </div>
            )}
          </div>
          <span className="w-px h-5 bg-[var(--border)] mx-0.5" />
          {toolbarBtn(measuring, () => { setMeasuring(!measuring); setTransformMode(null); }, "测量", "点击模型表面测距")}
          {measurePoints.length > 0 && (
            <button
              onClick={clearMeasure}
              title="清除测量"
              className="px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors border bg-[var(--panel-bg)] text-[#e5484d] border-[var(--border)] hover:bg-[var(--surface-hover)]"
            >
              清除测量
            </button>
          )}
          <span className="w-px h-5 bg-[var(--border)] mx-0.5" />
          <button
            onClick={ctx.undo}
            disabled={!ctx.canUndo}
            title="撤销 (⌘Z)"
            className="px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors border bg-[var(--panel-bg)] text-[var(--text-secondary)] border-[var(--border)] hover:text-[var(--text)] disabled:opacity-35 disabled:cursor-not-allowed"
          >
            ↺ 撤销
          </button>
          <button
            onClick={ctx.redo}
            disabled={!ctx.canRedo}
            title="重做 (⇧⌘Z)"
            className="px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors border bg-[var(--panel-bg)] text-[var(--text-secondary)] border-[var(--border)] hover:text-[var(--text)] disabled:opacity-35 disabled:cursor-not-allowed"
          >
            ↻ 重做
          </button>
        </div>
      )}

      {/* Measure hint */}
      {measuring && (
        <div className="absolute top-14 left-3 z-10 pointer-events-none">
          <div className="bg-black/70 text-white px-3 py-1.5 rounded-md text-xs">
            {measurePoints.length % 2 === 0
              ? `测量模式 · 点击模型表面选取起点${measurePoints.length > 0 ? `（已选 ${measurePoints.length} 点）` : ""}`
              : "再点击一点完成测量"}
          </div>
        </div>
      )}

      {/* Status overlay */}
      <div className="absolute top-14 left-3 z-10 pointer-events-none">
        {ctx.currentFile && ctx.viewMode === "gcode" && ctx.gcodePreview && (
          <div className="bg-black/70 text-green-400 px-3 py-1.5 rounded-md text-xs mb-2">
            路径预览 · {ctx.gcodePreview.totalLayers} 层
            {ctx.gcodeLayerIndex >= 0 && ` · 第 ${ctx.gcodeLayerIndex + 1} 层`}
          </div>
        )}
        {ctx.currentFile && ctx.viewMode === "model" && (
          <div className="bg-black/70 text-white px-3 py-1.5 rounded-md text-xs">
            {ctx.plates.length > 0
              ? `${ctx.plates.length} 盘 · 当前: ${ctx.plates[ctx.currentPlate]?.index || "-"}`
              : "加载中…"}
          </div>
        )}
        {!ctx.currentFile && (
          <div className="bg-black/70 text-white px-3 py-1.5 rounded-md text-xs">
            {ctx.selectedMachine
              ? `${ctx.selectedMachine.printer_model || ctx.selectedMachine.name} · 拖入 .3mf 文件开始预览`
              : "拖入 .3mf 文件开始预览"}
          </div>
        )}
      </div>

      {/* Bed size badge */}
      <div className="absolute bottom-3 left-3 z-10 pointer-events-none">
        <div className="bg-black/50 text-white/80 px-2.5 py-1 rounded text-[11px]">
          {ctx.bedWidth} × {ctx.bedDepth} × {ctx.printableHeight} mm
        </div>
      </div>

      {/* View cube + zoom rail */}
      {ctx.currentFile && ctx.viewMode === "model" && (
        <div className="absolute right-4 top-4 z-20 flex items-start gap-3">
          <div className="relative rounded-[22px] border border-black/8 bg-white/92 p-3 shadow-[0_10px_30px_rgba(15,23,42,0.12)] backdrop-blur dark:border-white/10 dark:bg-[#f7f7f7]/95">
            <div className="mb-1 text-center text-xs font-semibold text-slate-400">顶</div>
            <div className="relative h-[72px] w-[72px]">
              <button
                onClick={() => setPresetView("top")}
                className="absolute left-[14px] top-[2px] h-[32px] w-[42px] -skew-x-[28deg] rounded-sm border border-[#cbd5e1] bg-[#f8fafc] text-[10px] font-bold text-slate-500 transition-colors hover:bg-[#eef2f7]"
                title="顶视图"
              >
                顶
              </button>
              <button
                onClick={() => setPresetView("front")}
                className="absolute left-[3px] top-[24px] h-[34px] w-[28px] skew-y-[28deg] rounded-sm border border-[#cbd5e1] bg-[#eef2f7] text-[10px] font-bold text-slate-500 transition-colors hover:bg-[#e2e8f0]"
                title="前视图"
              >
                前
              </button>
              <button
                onClick={() => setPresetView("iso")}
                className="absolute left-[30px] top-[24px] h-[34px] w-[30px] skew-y-[-28deg] rounded-sm border border-[#10b981] bg-[#10b981] text-[10px] font-bold text-white transition-colors hover:bg-[#059669]"
                title="等轴视图"
              >
                Iso
              </button>
            </div>
            <button
              onClick={() => setPresetView("right")}
              className="absolute translate-x-[34px] translate-y-[-60px] rounded-full border border-[#10b981] bg-[#10b981] p-1 text-white shadow-sm transition-colors hover:bg-[#059669]"
              title="右视图"
            >
              <span className="block h-2.5 w-2.5 rounded-full bg-white/0" />
            </button>
          </div>

          <div className="flex flex-col items-center gap-3">
            <div className="flex flex-col gap-2 rounded-[22px] border border-black/8 bg-white/92 p-2 shadow-[0_10px_30px_rgba(15,23,42,0.12)] backdrop-blur dark:border-white/10 dark:bg-[#f7f7f7]/95">
              <ViewToolButton
                active={false}
                onClick={ctx.resetCamera}
                title="重置相机"
                icon={<RotateCcw className="h-4 w-4" />}
              />
              <ViewToolButton
                active={ctx.showBed}
                onClick={ctx.toggleBed}
                title="显示热床"
                icon={<Layers3 className="h-4 w-4" />}
              />
              <ViewToolButton
                active={ctx.showGrid}
                onClick={ctx.toggleGrid}
                title="显示网格"
                icon={<Grid3X3 className="h-4 w-4" />}
              />
              <ViewToolButton
                active={ctx.autoRotate}
                onClick={ctx.toggleAutoRotate}
                title="自动旋转"
                icon={<RefreshCw className="h-4 w-4" />}
              />
            </div>

            <div className="flex w-[56px] flex-col items-center rounded-[28px] border border-black/8 bg-white/92 px-3 py-4 shadow-[0_10px_30px_rgba(15,23,42,0.12)] backdrop-blur dark:border-white/10 dark:bg-[#f7f7f7]/95">
              <button
                onClick={() => applyZoom(cameraZoom + 0.1)}
                className="mb-3 text-[34px] leading-none text-slate-500 transition-colors hover:text-[#10b981]"
                title="放大"
              >
                +
              </button>
              <div className="relative flex h-[180px] items-center">
                <div className="absolute left-1/2 h-[150px] w-1 -translate-x-1/2 rounded-full bg-slate-200" />
                <div
                  className="absolute left-1/2 bottom-[15px] w-1 -translate-x-1/2 rounded-full bg-[#10b981]"
                  style={{ height: `${((cameraZoom - 0.6) / (2.5 - 0.6)) * 150}px` }}
                />
                <input
                  type="range"
                  min={0.6}
                  max={2.5}
                  step={0.01}
                  value={cameraZoom}
                  onChange={(e) => applyZoom(Number(e.target.value))}
                  className="h-[150px] w-[150px] -rotate-90 appearance-none bg-transparent accent-[#10b981]"
                  title="缩放"
                />
                <div
                  className="pointer-events-none absolute left-1/2 h-7 w-7 -translate-x-1/2 rounded-full border-4 border-white bg-[#10b981] shadow-md"
                  style={{ bottom: `${12 + ((cameraZoom - 0.6) / (2.5 - 0.6)) * 136}px` }}
                />
              </div>
              <button
                onClick={() => applyZoom(cameraZoom - 0.1)}
                className="mt-1 text-[34px] leading-none text-slate-500 transition-colors hover:text-[#10b981]"
                title="缩小"
              >
                -
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---- Measurement helpers ---- */
function makeLabelSprite(text: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const g = canvas.getContext("2d");
  if (g) {
    g.font = "bold 30px system-ui, sans-serif";
    const tw = g.measureText(text).width;
    g.fillStyle = "rgba(15,15,18,0.82)";
    g.beginPath();
    g.roundRect((256 - tw - 28) / 2, 10, tw + 28, 44, 10);
    g.fill();
    g.fillStyle = "#ffffff";
    g.textBaseline = "middle";
    g.fillText(text, 128, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(64, 16, 1);
  return sprite;
}

function disposeMeasureGroup(group: THREE.Group) {
  group.traverse((o) => {
    const obj = o as THREE.Mesh & THREE.Line & THREE.Sprite;
    obj.geometry?.dispose?.();
    const m = obj.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(m)) m.forEach((x) => x.dispose());
    else m?.dispose?.();
  });
}

function ViewToolButton({
  active,
  onClick,
  title,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  icon: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`flex h-10 w-10 items-center justify-center rounded-2xl border transition-colors ${
        active
          ? "border-[#10b981] bg-[#10b981] text-white shadow-sm"
          : "border-transparent bg-white/70 text-slate-500 hover:bg-[#f3f4f6] hover:text-[#10b981]"
      }`}
    >
      {icon}
    </button>
  );
}
