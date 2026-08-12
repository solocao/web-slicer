"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { useApp } from "@/context/AppContext";
import { mat12To4, threeTo3mf } from "@/lib/transform";

// 3MF -> three rotation
const R = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
const Ri = new THREE.Matrix4().makeRotationX(Math.PI / 2);

type TransformMode = "translate" | "rotate" | "scale" | null;

function createGridTexture(theme: "dark" | "light", widthMm: number, depthMm: number) {
  const maxPixels = 2048;
  const aspect = Math.max(widthMm, 1) / Math.max(depthMm, 1);
  const canvas = document.createElement("canvas");
  canvas.width = aspect >= 1 ? maxPixels : Math.max(512, Math.round(maxPixels * aspect));
  canvas.height = aspect >= 1 ? Math.max(512, Math.round(maxPixels / aspect)) : maxPixels;

  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const minorColor = theme === "dark" ? "rgba(255,255,255,0.11)" : "rgba(255,255,255,0.26)";
  const majorColor = theme === "dark" ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.32)";
  const cellMm = 8;
  const majorEvery = 5;
  const cols = Math.max(1, Math.round(widthMm / cellMm));
  const rows = Math.max(1, Math.round(depthMm / cellMm));
  const stepX = canvas.width / cols;
  const stepY = canvas.height / rows;

  for (let i = 0; i <= cols; i++) {
    const x = Math.round(i * stepX) + 0.5;
    ctx.beginPath();
    ctx.strokeStyle = i % majorEvery === 0 ? majorColor : minorColor;
    ctx.lineWidth = i % majorEvery === 0 ? 1.15 : 1;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }

  for (let i = 0; i <= rows; i++) {
    const y = Math.round(i * stepY) + 0.5;
    ctx.beginPath();
    ctx.strokeStyle = i % majorEvery === 0 ? majorColor : minorColor;
    ctx.lineWidth = i % majorEvery === 0 ? 1.15 : 1;
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

function disposeMaterial(material: THREE.Material | THREE.Material[]) {
  const materials = Array.isArray(material) ? material : [material];
  for (const mat of materials) {
    for (const value of Object.values(mat as unknown as Record<string, unknown>)) {
      if (value instanceof THREE.Texture) value.dispose();
    }
    mat.dispose();
  }
}

function disposeObject3D(object: THREE.Object3D) {
  object.traverse((child) => {
    const geometry = (child as { geometry?: THREE.BufferGeometry }).geometry;
    const material = (child as { material?: THREE.Material | THREE.Material[] }).material;
    geometry?.dispose();
    if (material) disposeMaterial(material);
  });
}

export default function Viewer3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const ctx = useApp();

  const bedGroupRef = useRef<THREE.Group | null>(null);
  const gridRef = useRef<THREE.Object3D | null>(null);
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
    const w = ctx.bedWidth;
    const d = ctx.bedDepth;
    const size = Math.max(currentBedSize, w, d);
    const cx = currentBedCenterX;
    const cz = currentBedCenterZ;
    const machineName = ctx.selectedMachine?.name;
    let disposed = false;

    if (bedGroupRef.current) {
      scene.remove(bedGroupRef.current);
      disposeObject3D(bedGroupRef.current);
      bedGroupRef.current = null;
      gridRef.current = null;
    }

    const bedGroup = new THREE.Group();
    bedGroup.visible = ctx.showBed && ctx.viewMode === "model";
    scene.add(bedGroup);
    bedGroupRef.current = bedGroup;

    const addFallbackPlane = () => {
      const bedGeo = new THREE.PlaneGeometry(size, size);
      const bedMat = new THREE.MeshStandardMaterial({
        color: bedColor,
        roughness: 0.9,
        metalness: 0.1,
      });
      const bed = new THREE.Mesh(bedGeo, bedMat);
      bed.rotation.x = -Math.PI / 2;
      bed.position.set(cx, 0, cz);
      bedGroup.add(bed);
    };

    const addGrid = () => {
      const texture = createGridTexture(ctx.theme, w, d);
      if (!texture) return;
      texture.anisotropy = rendererRef.current?.capabilities.getMaxAnisotropy?.() ?? 1;

      const grid = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({
          map: texture,
          transparent: true,
          opacity: 1,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -4,
        })
      );
      grid.rotation.x = -Math.PI / 2;
      grid.position.set(cx, 0.1, cz);
      grid.renderOrder = 3;
      grid.visible = ctx.showBed && ctx.showGrid && ctx.viewMode === "model";
      bedGroup.add(grid);
      gridRef.current = grid;
    };

    const buildBed = async () => {
      let hasRealBedModel = false;
      let hasBedTexture = false;

      if (machineName) {
        try {
          const modelResponse = await fetch(
            `/api/bed-assets?machine=${encodeURIComponent(machineName)}&kind=model`
          );
          if (modelResponse.ok) {
            const loader = new STLLoader();
            const geometry = loader.parse(await modelResponse.arrayBuffer());
            geometry.computeVertexNormals();
            geometry.computeBoundingBox();

            const bounds = geometry.boundingBox;
            if (bounds) {
              const centerX = (bounds.min.x + bounds.max.x) / 2;
              const centerY = (bounds.min.y + bounds.max.y) / 2;
              geometry.translate(-centerX, -centerY, 0);
            }

            if (!disposed) {
              const material = new THREE.MeshStandardMaterial({
                color: ctx.theme === "dark" ? 0x565864 : 0xbfc3ce,
                roughness: 0.88,
                metalness: 0.15,
              });
              const bedModel = new THREE.Mesh(geometry, material);
              bedModel.rotation.x = -Math.PI / 2;
              bedModel.position.set(cx, 0, cz);
              bedGroup.add(bedModel);
              hasRealBedModel = true;
            } else {
              geometry.dispose();
            }
          }
        } catch {
          /* fall back to simple plane bed below */
        }

        try {
          const textureUrl = `/api/bed-assets?machine=${encodeURIComponent(machineName)}&kind=texture`;
          const texture = await new THREE.TextureLoader().loadAsync(textureUrl);
          if (disposed) {
            texture.dispose();
          } else {
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.generateMipmaps = true;
            texture.minFilter = THREE.LinearMipmapLinearFilter;
            texture.magFilter = THREE.LinearFilter;
            texture.anisotropy =
              rendererRef.current?.capabilities.getMaxAnisotropy?.() ?? 1;
            hasBedTexture = true;

            const texturePlane = new THREE.Mesh(
              new THREE.PlaneGeometry(w, d),
              new THREE.MeshBasicMaterial({
                map: texture,
                transparent: true,
                opacity: ctx.theme === "dark" ? 0.92 : 0.88,
                depthWrite: false,
                polygonOffset: true,
                polygonOffsetFactor: -1,
                polygonOffsetUnits: -2,
              })
            );
            texturePlane.rotation.x = -Math.PI / 2;
            texturePlane.position.set(cx, 0.06, cz);
            bedGroup.add(texturePlane);
          }
        } catch {
          /* some machines only provide a model */
        }
      }

      if (!hasRealBedModel && !disposed) {
        addFallbackPlane();
      }

      if (!disposed) {
        addGrid();
      }
    };

    void buildBed();

    return () => {
      disposed = true;
      if (bedGroupRef.current === bedGroup) {
        scene.remove(bedGroup);
        disposeObject3D(bedGroup);
        bedGroupRef.current = null;
        gridRef.current = null;
      }
    };
  }, [
    ctx.bedWidth,
    ctx.bedDepth,
    ctx.selectedMachine?.name,
    ctx.theme,
    ctx.showBed,
    ctx.showGrid,
    ctx.viewMode,
    currentBedCenterX,
    currentBedCenterZ,
    currentBedSize,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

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
  }, [ctx.bedWidth, ctx.bedDepth, ctx.printableHeight, currentBedCenterX, currentBedCenterZ, currentBedSize]);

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
    if (bedGroupRef.current) bedGroupRef.current.visible = ctx.showBed && ctx.viewMode === "model";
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
