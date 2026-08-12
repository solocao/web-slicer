"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { useApp } from "@/context/AppContext";
import { mat12To4, mat4To12, threeTo3mf } from "@/lib/transform";
import {
  applyUserMatrixToRoot,
  createGridTexture,
  createViewCubeMaterial,
  disposeMeasureGroup,
  disposeObject3D,
  makeLabelSprite,
  MODEL_TO_VIEWER_ROTATION,
  VIEWER_TO_MODEL_ROTATION,
  VIEW_CUBE_FACE_MAP,
  type ViewFacePreset,
} from "@/lib/viewer3d-helpers";

type TransformMode = "translate" | "rotate" | "scale" | null;
type CenterTool =
  | "move"
  | "rotate"
  | "scale"
  | "mirror"
  | "arrange"
  | "reset"
  | "array"
  | "measure";
type SelectedInstance = { plateIdx: number; instanceIdx: number } | null;

type Viewer3DProps = {
  activeCenterTool?: CenterTool;
  onActiveCenterToolChange?: (tool: CenterTool) => void;
};

export default function Viewer3D({
  activeCenterTool,
  onActiveCenterToolChange,
}: Viewer3DProps) {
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
  const instanceWrappersRef = useRef<Map<string, THREE.Group>>(new Map());
  const viewCubeRendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const viewCubeCameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const viewCubeMeshRef = useRef<THREE.Group | null>(null);
  const selectionHelperRef = useRef<THREE.LineSegments | null>(null);
  const selectionTargetRef = useRef<THREE.Group | null>(null);
  const dragStateRef = useRef<{
    plateIdx: number;
    instanceIdx: number;
    wrapper: THREE.Group;
    parent: THREE.Object3D;
    startPointerLocal: THREE.Vector3;
    startPosition: THREE.Vector3;
    plane: THREE.Plane;
    moved: boolean;
  } | null>(null);

  const [transformMode, setTransformMode] = useState<TransformMode>(null);
  const [selectedInstance, setSelectedInstance] = useState<SelectedInstance>(null);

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
  const getInstanceKey = useCallback((plateIdx: number, instanceIdx: number) => `${plateIdx}:${instanceIdx}`, []);
  const updateSelectionBrackets = useCallback(() => {
    const helper = selectionHelperRef.current;
    const target = selectionTargetRef.current;
    if (!helper || !target) return;

    const box = new THREE.Box3().setFromObject(target);
    if (box.isEmpty()) return;

    const width = Math.max(box.max.x - box.min.x, 1);
    const depth = Math.max(box.max.z - box.min.z, 1);
    const bracketLen = Math.max(6, Math.min(18, Math.min(width, depth) * 0.22));
    const y = box.min.y + Math.max(0.8, (box.max.y - box.min.y) * 0.02);
    const values = [
      box.min.x, y, box.min.z, box.min.x + bracketLen, y, box.min.z,
      box.min.x, y, box.min.z, box.min.x, y, box.min.z + bracketLen,

      box.max.x, y, box.min.z, box.max.x - bracketLen, y, box.min.z,
      box.max.x, y, box.min.z, box.max.x, y, box.min.z + bracketLen,

      box.min.x, y, box.max.z, box.min.x + bracketLen, y, box.max.z,
      box.min.x, y, box.max.z, box.min.x, y, box.max.z - bracketLen,

      box.max.x, y, box.max.z, box.max.x - bracketLen, y, box.max.z,
      box.max.x, y, box.max.z, box.max.x, y, box.max.z - bracketLen,
    ];
    const position = helper.geometry.getAttribute("position") as THREE.BufferAttribute;
    position.copyArray(values);
    position.needsUpdate = true;
    helper.geometry.computeBoundingSphere();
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
      updateSelectionBrackets();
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
    // 监听容器尺寸变化（如侧栏/布局切换导致 main 区域大小改变）
    const resizeObserver = new ResizeObserver(onResize);
    if (containerRef.current) resizeObserver.observe(containerRef.current);

    return () => {
      window.removeEventListener("resize", onResize);
      resizeObserver.disconnect();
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
      if (selectionHelperRef.current) {
        scene.remove(selectionHelperRef.current);
        disposeObject3D(selectionHelperRef.current);
        selectionHelperRef.current = null;
        selectionTargetRef.current = null;
      }
      renderer.dispose();
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
      controls.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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
    bedGroup.visible = ctx.showBed;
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
      grid.visible = ctx.showBed && ctx.showGrid;
      bedGroup.add(grid);
      gridRef.current = grid;
    };

    const buildBed = async () => {
      let hasRealBedModel = false;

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

        // Skip vendor texture overlays so blurred logos/watermarks don't show on the bed.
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
    instanceWrappersRef.current.clear();
    if (tcRef.current?.object) tcRef.current.detach();

    for (const plate of ctx.plates) {
      if (!plate.group) continue;
      const layout = ctx.plateLayouts[plate.index];
      if (!layout) continue;

      const root = new THREE.Group();
      root.name = `plateRoot_${plate.index}`;
      root.userData.plateIdx = plate.index;
      applyUserMatrixToRoot(root, layout.userMatrix);
      scene.add(root);
      plateRootsRef.current.set(plate.index, root);

      for (let instanceIdx = 0; instanceIdx < layout.instances.length; instanceIdx += 1) {
          const inst = layout.instances[instanceIdx];
          const template = plate.group.children.find((child) => child.name === `object_${inst.objId}`);
          if (!template) continue;

        const wrapper = new THREE.Group();
        wrapper.name = `instance_${plate.index}_${instanceIdx}`;
        wrapper.userData.selectable = true;
        wrapper.userData.plateIdx = plate.index;
        wrapper.userData.instanceIdx = instanceIdx;
        // instance matrix in three space = R * base
        const baseThree = new THREE.Matrix4().multiplyMatrices(
          MODEL_TO_VIEWER_ROTATION,
          mat12To4(inst.matrix)
        );
        const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3();
        baseThree.decompose(pos, quat, scl);
        wrapper.position.copy(pos);
        wrapper.quaternion.copy(quat);
        wrapper.scale.copy(scl);

          const objectClone = template.clone(true);
          wrapper.add(objectClone);
        root.add(wrapper);
        instanceWrappersRef.current.set(getInstanceKey(plate.index, instanceIdx), wrapper);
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

  /* ---- Selected object outline ---- */
  useEffect(() => {
    const scene = ctx.sceneRef.current;
    if (!scene) return;

    if (selectionHelperRef.current) {
      scene.remove(selectionHelperRef.current);
      disposeObject3D(selectionHelperRef.current);
      selectionHelperRef.current = null;
      selectionTargetRef.current = null;
    }

    if (!selectedInstance || activeCenterTool !== "move" || ctx.viewMode !== "model") return;

    const wrapper = instanceWrappersRef.current.get(
      getInstanceKey(selectedInstance.plateIdx, selectedInstance.instanceIdx)
    );
    if (!wrapper) return;

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(48), 3));
    const helper = new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
      })
    );
    helper.renderOrder = 12;
    scene.add(helper);
    selectionHelperRef.current = helper;
    selectionTargetRef.current = wrapper;
    updateSelectionBrackets();

    return () => {
      if (selectionHelperRef.current === helper) {
        scene.remove(helper);
        disposeObject3D(helper);
        selectionHelperRef.current = null;
        selectionTargetRef.current = null;
      }
    };
  }, [activeCenterTool, ctx.viewMode, getInstanceKey, selectedInstance, updateSelectionBrackets]);

  /* ---- Sync top toolbar tools to actual Viewer3D interactions ---- */
  useEffect(() => {
    if (!ctx.currentFile || ctx.viewMode !== "model") {
      setTransformMode(null);
      setMeasuring(false);
      setMeasurePoints([]);
      setSelectedInstance(null);
      return;
    }

    switch (activeCenterTool) {
      case "move":
        setMeasuring(false);
        setMeasurePoints([]);
        setTransformMode(null);
        break;
      case "rotate":
        setMeasuring(false);
        setMeasurePoints([]);
        setSelectedInstance(null);
        setTransformMode("rotate");
        break;
      case "scale":
        setMeasuring(false);
        setMeasurePoints([]);
        setSelectedInstance(null);
        setTransformMode("scale");
        break;
      case "measure":
        setTransformMode(null);
        setSelectedInstance(null);
        setMeasuring(true);
        break;
      default:
        setTransformMode(null);
        setMeasuring(false);
        setMeasurePoints([]);
        setSelectedInstance(null);
        break;
    }
  }, [activeCenterTool, ctx.currentFile, ctx.viewMode]);

  /* ---- Object move mode: select instance + drag on plate plane ---- */
  useEffect(() => {
    const dom = rendererRef.current?.domElement;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!dom || !camera || !controls || activeCenterTool !== "move" || ctx.viewMode !== "model") return;

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const hitPoint = new THREE.Vector3();

    const resolveSelectableWrapper = (object: THREE.Object3D | null) => {
      let current: THREE.Object3D | null = object;
      while (current) {
        if (current.userData?.selectable) return current as THREE.Group;
        current = current.parent;
      }
      return null;
    };

    const getIntersection = (event: PointerEvent, plane?: THREE.Plane) => {
      const rect = dom.getBoundingClientRect();
      ndc.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      if (plane) {
        return raycaster.ray.intersectPlane(plane, hitPoint.clone());
      }
      const targets: THREE.Object3D[] = [];
      const currentPlateIdx = ctx.plates[ctx.currentPlate]?.index;
      if (typeof currentPlateIdx === "number") {
        const root = plateRootsRef.current.get(currentPlateIdx);
        root?.traverse((node) => {
          if (node instanceof THREE.Mesh) targets.push(node);
        });
      }
      return raycaster.intersectObjects(targets, false);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const hits = getIntersection(event);
      if (!Array.isArray(hits) || hits.length === 0) {
        setSelectedInstance(null);
        dragStateRef.current = null;
        return;
      }
      const wrapper = resolveSelectableWrapper(hits[0].object);
      if (!wrapper || !wrapper.parent) return;

      const worldOrigin = new THREE.Vector3();
      wrapper.getWorldPosition(worldOrigin);
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -worldOrigin.y);
      const pointerWorld = getIntersection(event, plane);
      if (!(pointerWorld instanceof THREE.Vector3)) return;

      const pointerLocal = wrapper.parent.worldToLocal(pointerWorld.clone());
      const plateIdx = wrapper.userData.plateIdx as number;
      const instanceIdx = wrapper.userData.instanceIdx as number;
      setSelectedInstance({ plateIdx, instanceIdx });
      dragStateRef.current = {
        plateIdx,
        instanceIdx,
        wrapper,
        parent: wrapper.parent,
        startPointerLocal: pointerLocal,
        startPosition: wrapper.position.clone(),
        plane,
        moved: false,
      };
      controls.enabled = false;
    };

    const onPointerMove = (event: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const pointerWorld = getIntersection(event, drag.plane);
      if (!(pointerWorld instanceof THREE.Vector3)) return;
      const currentLocal = drag.parent.worldToLocal(pointerWorld.clone());
      const delta = currentLocal.sub(drag.startPointerLocal);
      drag.wrapper.position.copy(drag.startPosition.clone().add(delta));
      drag.wrapper.updateMatrixWorld(true);
      drag.moved = drag.moved || delta.lengthSq() > 0.0001;
    };

    const onPointerUp = () => {
      const drag = dragStateRef.current;
      controls.enabled = true;
      dragStateRef.current = null;
      if (!drag || !drag.moved) return;
      drag.wrapper.updateMatrix();
      const matrix12 = mat4To12(
        new THREE.Matrix4().multiplyMatrices(VIEWER_TO_MODEL_ROTATION, drag.wrapper.matrix)
      );
      ctx.setPlateInstanceMatrix(drag.plateIdx, drag.instanceIdx, matrix12);
    };

    dom.addEventListener("pointerdown", onPointerDown);
    dom.addEventListener("pointermove", onPointerMove);
    dom.addEventListener("pointerup", onPointerUp);
    dom.addEventListener("pointerleave", onPointerUp);
    return () => {
      dom.removeEventListener("pointerdown", onPointerDown);
      dom.removeEventListener("pointermove", onPointerMove);
      dom.removeEventListener("pointerup", onPointerUp);
      dom.removeEventListener("pointerleave", onPointerUp);
      controls.enabled = true;
      dragStateRef.current = null;
    };
  }, [activeCenterTool, ctx, getInstanceKey]);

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
        const tool = k === "w" ? "move" : k === "e" ? "rotate" : "scale";
        setMeasuring(false);
        setMeasurePoints([]);
        onActiveCenterToolChange?.(tool);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ctx.currentFile, ctx.viewMode, onActiveCenterToolChange]);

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
    if (bedGroupRef.current) bedGroupRef.current.visible = ctx.showBed;
    if (gridRef.current) gridRef.current.visible = ctx.showBed && ctx.showGrid;
  }, [ctx.showBed, ctx.showGrid]);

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
          <div className="pointer-events-auto flex items-center gap-2 rounded-md bg-black/70 px-3 py-1.5 text-xs text-white">
            <span>
              {measurePoints.length % 2 === 0
                ? `测量模式 · 点击模型表面选取起点${measurePoints.length > 0 ? `（已选 ${measurePoints.length} 点）` : ""}`
                : "再点击一点完成测量"}
            </span>
            {measurePoints.length > 0 && (
              <button
                type="button"
                onClick={() => setMeasurePoints([])}
                className="rounded border border-white/20 bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white transition-colors hover:bg-white/15"
              >
                清空测量
              </button>
            )}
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
