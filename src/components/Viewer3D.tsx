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
type ViewFacePreset = "front" | "back" | "left" | "right" | "top" | "bottom" | "iso";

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

type ViewCubeFaceStyle = "top" | "front" | "side";

function createViewCubeLabelTexture(
  label: string,
  faceStyle: ViewCubeFaceStyle = "side"
) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const g = canvas.getContext("2d");
  if (!g) return null;

  g.clearRect(0, 0, canvas.width, canvas.height);

  const bgColors: Record<ViewCubeFaceStyle, string> = {
    top: "rgba(16,185,129,0.92)",
    front: "rgba(248,250,252,0.96)",
    side: "rgba(226,232,240,0.92)",
  };
  const textColors: Record<ViewCubeFaceStyle, string> = {
    top: "rgba(255,255,255,0.98)",
    front: "rgba(15,23,42,0.88)",
    side: "rgba(51,65,85,0.82)",
  };
  const borderColors: Record<ViewCubeFaceStyle, string> = {
    top: "rgba(5,150,105,0.35)",
    front: "rgba(148,163,184,0.30)",
    side: "rgba(148,163,184,0.25)",
  };

  const inset = 18;
  const r = 56;
  const x = inset;
  const y = inset;
  const w = canvas.width - inset * 2;
  const h = canvas.height - inset * 2;

  g.fillStyle = bgColors[faceStyle];
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
  g.fill();

  g.strokeStyle = borderColors[faceStyle];
  g.lineWidth = 3;
  g.stroke();

  g.fillStyle = textColors[faceStyle];
  g.font = "800 152px system-ui, -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, canvas.width / 2, canvas.height / 2 + 10);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function createViewCubeMaterial(
  label: string,
  faceStyle: ViewCubeFaceStyle = "side"
) {
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: createViewCubeLabelTexture(label, faceStyle),
    transparent: true,
    opacity: 1,
    roughness: 0.45,
    metalness: 0.08,
  });
}

const VIEW_CUBE_FACE_MAP: Record<number, ViewFacePreset> = {
  0: "right",
  1: "left",
  2: "top",
  3: "bottom",
  4: "front",
  5: "back",
};

export default function Viewer3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewCubeHostRef = useRef<HTMLDivElement>(null);
  const ctx = useApp();

  const bedGroupRef = useRef<THREE.Group | null>(null);
  const gridRef = useRef<THREE.Object3D | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const tcRef = useRef<TransformControls | null>(null);
  const plateRootsRef = useRef<Map<number, THREE.Group>>(new Map());
  const viewCubeRendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const viewCubeCameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const viewCubeMeshRef = useRef<THREE.Group | null>(null);

  const [transformMode, setTransformMode] = useState<TransformMode>(null);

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

    const viewCubeHost = viewCubeHostRef.current;
    const viewCubeRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    viewCubeRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    viewCubeRenderer.setSize(76, 76, false);
    viewCubeRenderer.domElement.style.width = "76px";
    viewCubeRenderer.domElement.style.height = "76px";
    viewCubeRenderer.domElement.style.display = "block";
    viewCubeRenderer.domElement.style.cursor = "pointer";
    viewCubeRendererRef.current = viewCubeRenderer;

    if (viewCubeHost) {
      viewCubeHost.innerHTML = "";
      viewCubeHost.appendChild(viewCubeRenderer.domElement);
    }

    const viewCubeScene = new THREE.Scene();
    const cubeLight1 = new THREE.DirectionalLight(0xffffff, 1.8);
    cubeLight1.position.set(3, 5, 5);
    viewCubeScene.add(cubeLight1);
    const cubeLight2 = new THREE.DirectionalLight(0xffffff, 0.55);
    cubeLight2.position.set(-5, -2, -3);
    viewCubeScene.add(cubeLight2);
    viewCubeScene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const viewCubeCamera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
    viewCubeCamera.position.set(0, 0, 5.6);
    viewCubeCamera.lookAt(0, 0, 0);
    viewCubeCameraRef.current = viewCubeCamera;

    const viewCubeMesh = new THREE.Group();
    const cube = new THREE.Mesh(
      new THREE.BoxGeometry(1.86, 1.86, 1.86),
      [
        createViewCubeMaterial("右", "side"),
        createViewCubeMaterial("左", "side"),
        createViewCubeMaterial("顶", "top"),
        createViewCubeMaterial("底", "side"),
        createViewCubeMaterial("前", "front"),
        createViewCubeMaterial("后", "side"),
      ]
    );
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(cube.geometry),
      new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.75 })
    );
    viewCubeMesh.add(cube, edges);
    viewCubeScene.add(viewCubeMesh);
    viewCubeMeshRef.current = viewCubeMesh;

    const viewCubeRaycaster = new THREE.Raycaster();
    const viewCubePointer = new THREE.Vector2();
    const onViewCubePointerUp = (event: PointerEvent) => {
      const rect = viewCubeRenderer.domElement.getBoundingClientRect();
      viewCubePointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
      );
      viewCubeRaycaster.setFromCamera(viewCubePointer, viewCubeCamera);
      const hits = viewCubeRaycaster.intersectObject(cube, false);
      if (hits.length === 0) return;
      const materialIndex = hits[0].face?.materialIndex;
      if (materialIndex == null) return;
      const preset = VIEW_CUBE_FACE_MAP[materialIndex];
      if (!preset) return;
      event.stopPropagation();
      setPresetView(preset);
    };
    viewCubeRenderer.domElement.addEventListener("pointerup", onViewCubePointerUp);

    function animate() {
      animFrameRef.current = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
      if (viewCubeMeshRef.current && viewCubeRendererRef.current && viewCubeCameraRef.current) {
        viewCubeMeshRef.current.quaternion.copy(camera.quaternion).invert();
        viewCubeRendererRef.current.render(viewCubeScene, viewCubeCameraRef.current);
      }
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
      viewCubeRenderer.domElement.removeEventListener("pointerup", onViewCubePointerUp);
      disposeObject3D(viewCubeMesh);
      viewCubeRenderer.dispose();
      if (viewCubeHost && viewCubeHost.contains(viewCubeRenderer.domElement)) {
        viewCubeHost.removeChild(viewCubeRenderer.domElement);
      }
      viewCubeMeshRef.current = null;
      viewCubeCameraRef.current = null;
      viewCubeRendererRef.current = null;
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

  const setPresetView = useCallback((preset: ViewFacePreset) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    const target = controls.target.clone();
    const distance = camera.position.distanceTo(target) || 300;

    switch (preset) {
      case "top":
        camera.position.set(target.x, target.y + distance, target.z + 0.001);
        break;
      case "bottom":
        camera.position.set(target.x, target.y - distance, target.z + 0.001);
        break;
      case "right":
        camera.position.set(target.x + distance, target.y + distance * 0.16, target.z);
        break;
      case "left":
        camera.position.set(target.x - distance, target.y + distance * 0.16, target.z);
        break;
      case "back":
        camera.position.set(target.x, target.y + distance * 0.16, target.z - distance);
        break;
      case "front":
        camera.position.set(target.x, target.y + distance * 0.16, target.z + distance);
        break;
      case "iso":
      default:
        camera.position.set(
          target.x + distance * 0.65,
          target.y + distance * 0.55,
          target.z + distance * 0.85
        );
        break;
    }

    camera.lookAt(target);
    controls.update();
  }, []);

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

  // Clear measurement state when a new model is loaded
  useEffect(() => {
    setMeasurePoints([]);
    setMeasuring(false);
  }, [ctx.currentFile]);

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden bg-[var(--viewer-bg)]">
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
      </div>

      {/* Bed size badge */}
      <div className="absolute bottom-3 left-3 z-10 pointer-events-none">
        <div className="bg-black/50 text-white/80 px-2.5 py-1 rounded text-[11px]">
          {ctx.bedWidth} × {ctx.bedDepth} × {ctx.printableHeight} mm
        </div>
      </div>

      <div
        className="absolute right-4 top-4 z-20"
        style={{ display: ctx.currentFile && ctx.viewMode === "model" ? "block" : "none" }}
      >
        <div ref={viewCubeHostRef} className="h-[76px] w-[76px] overflow-visible" />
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
