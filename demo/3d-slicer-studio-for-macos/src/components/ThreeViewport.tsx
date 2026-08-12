import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Model3D, PrinterProfile, ViewMode, SlicerSettings, TransformTool } from '../types';
import {
  Compass, RotateCcw, Maximize2, Eye, Sun, Box, Layers,
  MousePointer, Move, RotateCw, ArrowDownToLine, Grid, Scissors, Palette,
  Copy, Trash2, Lock, Unlock, Camera, Crosshair, Maximize, Frame,
  Plus, Minus
} from 'lucide-react';

interface ThreeViewportProps {
  models: Model3D[];
  selectedModelId: string | null;
  setSelectedModelId: (id: string | null) => void;
  activePrinter: PrinterProfile;
  viewMode: ViewMode;
  activeTool: TransformTool;
  setActiveTool: (tool: TransformTool) => void;
  settings: SlicerSettings;
  activeLayer: number;
  totalLayers: number;
  isSliced: boolean;
  onUpdateModelPosition?: (id: string, newPos: [number, number, number]) => void;
  onAutoArrange: () => void;
  onLayFlat: () => void;
  onDeleteSelected: () => void;
  onDuplicateSelected: () => void;
  isDarkMode: boolean;
}

export const ThreeViewport: React.FC<ThreeViewportProps> = ({
  models,
  selectedModelId,
  setSelectedModelId,
  activePrinter,
  viewMode,
  activeTool,
  setActiveTool,
  settings,
  activeLayer,
  totalLayers,
  isSliced,
  onUpdateModelPosition,
  onAutoArrange,
  onLayFlat,
  onDeleteSelected,
  onDuplicateSelected,
  isDarkMode
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const modelsGroupRef = useRef<THREE.Group | null>(null);

  // Zoom level: 0 = closest, 100 = farthest. Persisted across preset changes.
  const [zoomLevel, setZoomLevel] = React.useState(50);
  // Current view preset for the cube indicator
  const [currentPreset, setCurrentPreset] = React.useState<'top' | 'front' | 'right' | 'iso'>('iso');
  const toolpathGroupRef = useRef<THREE.Group | null>(null);
  const bedGridRef = useRef<THREE.Group | null>(null);

  // Orbit control state
  const isDraggingRef = useRef(false);
  const isRightClickRef = useRef(false);
  const previousMousePositionRef = useRef({ x: 0, y: 0 });
  const cameraTargetRef = useRef(new THREE.Vector3(0, 20, 0));

  // Initialize Three.js Scene
  useEffect(() => {
    if (!mountRef.current) return;

    const width = mountRef.current.clientWidth;
    const height = mountRef.current.clientHeight;

    // 1. Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(isDarkMode ? 0x0f172a : 0xf1f5f9);

    // Subtle fog for depth
    scene.fog = new THREE.FogExp2(isDarkMode ? 0x0f172a : 0xf1f5f9, 0.0015);

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 1, 2000);
    camera.position.set(220, 240, 280);
    camera.lookAt(cameraTargetRef.current);
    cameraRef.current = camera;

    // 3. Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mountRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 4. Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, isDarkMode ? 0.8 : 1.1);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(150, 300, 200);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 10;
    dirLight.shadow.camera.far = 1000;
    const shadowDist = 200;
    dirLight.shadow.camera.left = -shadowDist;
    dirLight.shadow.camera.right = shadowDist;
    dirLight.shadow.camera.top = shadowDist;
    dirLight.shadow.camera.bottom = -shadowDist;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.4);
    fillLight.position.set(-150, 100, -150);
    scene.add(fillLight);

    // 5. Groups
    const bedGroup = new THREE.Group();
    scene.add(bedGroup);
    bedGridRef.current = bedGroup;

    const modelsGroup = new THREE.Group();
    scene.add(modelsGroup);
    modelsGroupRef.current = modelsGroup;

    const toolpathGroup = new THREE.Group();
    scene.add(toolpathGroup);
    toolpathGroupRef.current = toolpathGroup;

    // Build Bed Grid creation
    createBuildBed(bedGroup, activePrinter, isDarkMode);

    // Render loop
    let animationFrameId: number;
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
    };
    animate();

    // Resize observer
    const handleResize = () => {
      if (!mountRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(mountRef.current);

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      if (mountRef.current && rendererRef.current) {
        mountRef.current.removeChild(rendererRef.current.domElement);
      }
      renderer.dispose();
    };
  }, []);

  // Update scene background on theme change
  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color(isDarkMode ? 0x0f172a : 0xf1f5f9);
      sceneRef.current.fog = new THREE.FogExp2(isDarkMode ? 0x0f172a : 0xf1f5f9, 0.0015);
    }
    if (bedGridRef.current) {
      createBuildBed(bedGridRef.current, activePrinter, isDarkMode);
    }
  }, [isDarkMode, activePrinter]);

  // Apply zoom level to camera distance (preserves camera direction)
  useEffect(() => {
    if (!cameraRef.current) return;
    // zoomLevel 0 = very close (30 units), 100 = very far (900 units)
    const minDist = 30;
    const maxDist = 900;
    const targetDistance = minDist + (zoomLevel / 100) * (maxDist - minDist);

    const offset = cameraRef.current.position.clone().sub(cameraTargetRef.current);
    const currentDist = offset.length();
    if (currentDist > 0) {
      offset.multiplyScalar(targetDistance / currentDist);
      cameraRef.current.position.copy(cameraTargetRef.current).add(offset);
    }
  }, [zoomLevel]);

  // Render 3D Models in "Prepare" Mode or G-Code Toolpaths in "Preview" Mode
  useEffect(() => {
    if (!modelsGroupRef.current || !toolpathGroupRef.current) return;

    // Clear previous objects
    while (modelsGroupRef.current.children.length > 0) {
      const child = modelsGroupRef.current.children[0];
      modelsGroupRef.current.remove(child);
    }
    while (toolpathGroupRef.current.children.length > 0) {
      const child = toolpathGroupRef.current.children[0];
      toolpathGroupRef.current.remove(child);
    }

    if (viewMode === 'prepare' || !isSliced) {
      // PREPARE MODE: Render solid meshes
      models.forEach((m) => {
        if (!m.visible) return;

        const isSelected = m.id === selectedModelId;
        const meshGroup = createProceduralMeshGroup(m, isSelected, isDarkMode);

        // Apply transforms
        meshGroup.position.set(m.position[0], m.position[2], m.position[1]); // Three.js Y is UP
        meshGroup.rotation.set(
          THREE.MathUtils.degToRad(m.rotation[0]),
          THREE.MathUtils.degToRad(m.rotation[2]),
          THREE.MathUtils.degToRad(m.rotation[1])
        );
        meshGroup.scale.set(m.scale[0], m.scale[1], m.scale[2]);

        meshGroup.userData = { modelId: m.id };
        modelsGroupRef.current?.add(meshGroup);
      });
    } else {
      // PREVIEW MODE: Render G-code Toolpath Lines
      models.forEach((m) => {
        if (!m.visible) return;
        const gcodeGroup = createGCodeToolpaths(m, activeLayer, totalLayers, settings);
        toolpathGroupRef.current?.add(gcodeGroup);
      });
    }
  }, [models, selectedModelId, viewMode, isSliced, activeLayer, totalLayers, settings, isDarkMode]);

  // Mouse Interaction Handlers for Camera Orbit & Pan
  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    isRightClickRef.current = e.button === 2 || e.shiftKey;
    previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current || !cameraRef.current) return;

    const deltaX = e.clientX - previousMousePositionRef.current.x;
    const deltaY = e.clientY - previousMousePositionRef.current.y;

    if (isRightClickRef.current) {
      // PAN camera
      const panSpeed = 0.5;
      const right = new THREE.Vector3().crossVectors(cameraRef.current.up, cameraRef.current.position.clone().sub(cameraTargetRef.current)).normalize();
      const up = cameraRef.current.up.clone().normalize();

      const panDelta = right.multiplyScalar(-deltaX * panSpeed).add(up.multiplyScalar(deltaY * panSpeed));
      cameraRef.current.position.add(panDelta);
      cameraTargetRef.current.add(panDelta);
    } else {
      // ROTATE camera around target
      const rotateSpeed = 0.005;
      const offset = cameraRef.current.position.clone().sub(cameraTargetRef.current);

      let radius = offset.length();
      let theta = Math.atan2(offset.x, offset.z);
      let phi = Math.acos(Math.max(-1, Math.min(1, offset.y / radius)));

      theta -= deltaX * rotateSpeed;
      phi -= deltaY * rotateSpeed;
      phi = Math.max(0.05, Math.min(Math.PI / 2 - 0.02, phi)); // Clamp to bed level

      offset.x = radius * Math.sin(phi) * Math.sin(theta);
      offset.y = radius * Math.cos(phi);
      offset.z = radius * Math.sin(phi) * Math.cos(theta);

      cameraRef.current.position.copy(cameraTargetRef.current).add(offset);
      cameraRef.current.lookAt(cameraTargetRef.current);
    }

    previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!cameraRef.current) return;
    const zoomFactor = e.deltaY > 0 ? 1.1 : 0.9;
    const offset = cameraRef.current.position.clone().sub(cameraTargetRef.current);
    offset.multiplyScalar(zoomFactor);

    if (offset.length() > 30 && offset.length() < 900) {
      cameraRef.current.position.copy(cameraTargetRef.current).add(offset);
    }
  };

  // Camera presets
  const setCameraPreset = (preset: 'top' | 'front' | 'right' | 'iso' | 'reset') => {
    if (!cameraRef.current) return;

    cameraTargetRef.current.set(0, 20, 0);

    let pos = new THREE.Vector3(220, 240, 280);
    if (preset === 'top') pos.set(0, 420, 0.1);
    if (preset === 'front') pos.set(0, 20, 380);
    if (preset === 'right') pos.set(380, 20, 0);
    if (preset === 'iso') pos.set(220, 240, 280);

    cameraRef.current.position.copy(pos);
    cameraRef.current.lookAt(cameraTargetRef.current);
    setCurrentPreset(preset === 'reset' ? 'iso' : preset);
  };

  return (
    <div
      ref={mountRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onWheel={handleWheel}
      onContextMenu={(e) => e.preventDefault()}
      className="flex-1 h-full w-full relative overflow-hidden cursor-grab active:cursor-grabbing select-none"
    >
      {/* ============ Floating Top Action Bar (Creality-style) ============ */}
      {viewMode === 'prepare' && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20">
          <div className={`flex items-center p-1 rounded-2xl border shadow-lg backdrop-blur-xl ${
            isDarkMode
              ? 'bg-[#16181d]/95 border-white/10'
              : 'bg-white/95 border-[#e5e7eb]'
          }`}>
            {/* Tool Group: select / move / scale / rotate */}
            <div className="flex items-center">
              {[
                { id: 'select' as TransformTool, icon: MousePointer, tooltip: '选择 (V)' },
                { id: 'move' as TransformTool, icon: Move, tooltip: '移动 (M)' },
                { id: 'scale' as TransformTool, icon: Maximize2, tooltip: '缩放 (S)' },
                { id: 'rotate' as TransformTool, icon: RotateCw, tooltip: '旋转 (R)' },
              ].map(({ id, icon: Icon, tooltip }) => {
                const isActive = activeTool === id;
                return (
                  <button
                    key={id}
                    onClick={() => setActiveTool(id)}
                    title={tooltip}
                    className={`p-2 rounded-xl transition-colors ${
                      isActive
                        ? isDarkMode
                          ? 'bg-white/15 text-[#10b981]'
                          : 'bg-[#10b981]/10 text-[#10b981]'
                        : isDarkMode
                          ? 'text-slate-300 hover:bg-white/5'
                          : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>

            <div className={`w-px h-6 mx-1 ${isDarkMode ? 'bg-white/10' : 'bg-gray-200'}`} />

            {/* Quick Actions: layflat / arrange / cut / paint */}
            <div className="flex items-center">
              {[
                { id: 'layflat' as TransformTool, icon: ArrowDownToLine, tooltip: '贴平 (F)', action: onLayFlat },
                { id: 'arrange' as TransformTool, icon: Grid, tooltip: '自动排版 (A)', action: onAutoArrange },
                { id: 'cut' as TransformTool, icon: Scissors, tooltip: '切割 (C)' },
                { id: 'paint' as TransformTool, icon: Palette, tooltip: '多色 (P)' },
              ].map(({ id, icon: Icon, tooltip, action }) => (
                <button
                  key={id}
                  onClick={() => {
                    setActiveTool(id);
                    if (action) action();
                  }}
                  title={tooltip}
                  className={`p-2 rounded-xl transition-colors ${
                    activeTool === id
                      ? isDarkMode ? 'bg-white/15 text-[#10b981]' : 'bg-[#10b981]/10 text-[#10b981]'
                      : isDarkMode ? 'text-slate-300 hover:bg-white/5' : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>

            <div className={`w-px h-6 mx-1 ${isDarkMode ? 'bg-white/10' : 'bg-gray-200'}`} />

            {/* Model Actions: duplicate / delete */}
            <div className="flex items-center">
              <button
                onClick={onDuplicateSelected}
                disabled={!selectedModelId}
                title="复制模型"
                className={`p-2 rounded-xl transition-colors ${
                  !selectedModelId
                    ? 'opacity-40 cursor-not-allowed'
                    : isDarkMode ? 'text-slate-300 hover:bg-white/5' : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                onClick={onDeleteSelected}
                disabled={!selectedModelId}
                title="删除模型"
                className={`p-2 rounded-xl transition-colors ${
                  !selectedModelId
                    ? 'opacity-40 cursor-not-allowed'
                    : isDarkMode ? 'text-slate-300 hover:bg-red-500/10 hover:text-red-400' : 'text-gray-600 hover:bg-red-50 hover:text-red-500'
                }`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className={`w-px h-6 mx-1 ${isDarkMode ? 'bg-white/10' : 'bg-gray-200'}`} />

            {/* Camera Controls: fit / frame */}
            <div className="flex items-center">
              <button
                onClick={() => setCameraPreset('iso')}
                title="重置视角"
                className={`p-2 rounded-xl transition-colors ${
                  isDarkMode ? 'text-slate-300 hover:bg-white/5' : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Crosshair className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3D Camera Controls Overlay (Top Right View Cube + Z-Axis Zoom Slider) */}
      <div className="absolute top-4 right-4 flex flex-col items-end space-y-2 z-20">
        {/* View Cube Indicator (Creality-style) */}
        <ViewCube
          currentPreset={currentPreset}
          onSelect={setCameraPreset}
          isDarkMode={isDarkMode}
        />

        {/* Z-Axis Zoom Slider */}
        <ZoomSlider
          zoomLevel={zoomLevel}
          setZoomLevel={setZoomLevel}
          isDarkMode={isDarkMode}
        />
      </div>

      {/* Viewport Info Overlay (Top Left) */}
      <div className="absolute top-4 left-4 z-20 pointer-events-none space-y-1">
        <div className={`px-3 py-1.5 rounded-xl border text-xs font-mono shadow-lg backdrop-blur-md flex items-center space-x-2 ${
          isDarkMode ? 'bg-slate-900/80 border-slate-800 text-slate-300' : 'bg-white/80 border-slate-200 text-slate-700'
        }`}>
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-semibold">{activePrinter.brand} {activePrinter.name}</span>
          <span className="text-slate-400">({activePrinter.bedSize.join('×')}mm)</span>
        </div>

        {viewMode === 'preview' && isSliced && (
          <div className="px-3 py-1 rounded-xl border border-orange-500/30 bg-orange-500/10 text-orange-400 text-xs font-mono font-medium shadow-lg backdrop-blur-md flex items-center space-x-2">
            <Layers className="w-3.5 h-3.5" />
            <span>G-Code 切片预览: 层 {activeLayer} / {totalLayers}</span>
          </div>
        )}
      </div>

      {/* Feature Color Legend (Preview Mode - Bottom Left) */}
      {viewMode === 'preview' && isSliced && (
        <div className={`absolute bottom-6 left-6 z-20 p-2.5 rounded-2xl border text-[10px] font-medium shadow-2xl backdrop-blur-xl space-y-1.5 ${
          isDarkMode ? 'bg-slate-900/90 border-slate-800 text-slate-200' : 'bg-white/90 border-slate-200 text-slate-800'
        }`}>
          <div className="font-bold text-slate-400 uppercase tracking-wider mb-1">
            路径类型 Color Legend
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            <div className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-500" />
              <span>外壁 (Outer Wall)</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
              <span>内壁 (Inner Wall)</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-orange-400" />
              <span>内部填充 (Infill)</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-400" />
              <span>树状支撑 (Support)</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-yellow-400" />
              <span>裙边 (Skirt/Brim)</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-purple-400" />
              <span>空跑 (Travel)</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ============ View Cube Indicator (Creality-style) ============
// A small cube that visually represents the current camera orientation.
// The 3 visible faces are clickable to switch view presets.
const ViewCube: React.FC<{
  currentPreset: 'top' | 'front' | 'right' | 'iso';
  onSelect: (preset: 'top' | 'front' | 'right' | 'iso') => void;
  isDarkMode: boolean;
}> = ({ currentPreset, onSelect, isDarkMode }) => {
  // Active face highlight color
  const activeFace = currentPreset;

  // Face color tints
  const faceColor = (face: string) => {
    const isActive = activeFace === face;
    if (isActive) return '#10b981'; // green for active
    return isDarkMode ? '#1c1c1e' : '#f1f5f9';
  };
  const faceEdge = (face: string) => {
    const isActive = activeFace === face;
    if (isActive) return '#10b981';
    return isDarkMode ? '#475569' : '#cbd5e1';
  };

  return (
    <div className={`relative w-14 h-14 select-none rounded-xl p-1.5 border shadow-lg backdrop-blur-md ${
      isDarkMode ? 'bg-[#16181d]/90 border-white/10' : 'bg-white/95 border-[#e5e7eb]'
    }`}>
      {/* Top label */}
      <div className={`absolute -top-1 left-1/2 -translate-x-1/2 text-[8px] font-bold px-1 rounded ${
        activeFace === 'top' ? 'text-[#10b981]' : isDarkMode ? 'text-slate-500' : 'text-gray-400'
      }`}>
        顶
      </div>

      {/* Cube (3 visible faces via SVG for clean look) */}
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {/* Top face (rhombus) */}
        <polygon
          points="50,15 85,32 50,49 15,32"
          fill={faceColor('top')}
          stroke={faceEdge('top')}
          strokeWidth="1"
          className="cursor-pointer transition-colors hover:fill-[#10b981]/30"
          onClick={() => onSelect('top')}
        />
        {/* Left (front) face */}
        <polygon
          points="15,32 50,49 50,89 15,72"
          fill={faceColor('front')}
          stroke={faceEdge('front')}
          strokeWidth="1"
          className="cursor-pointer transition-colors hover:fill-[#10b981]/30"
          onClick={() => onSelect('front')}
        />
        {/* Right (right/iso) face */}
        <polygon
          points="85,32 50,49 50,89 85,72"
          fill={faceColor(currentPreset === 'right' || currentPreset === 'iso' ? currentPreset : 'right')}
          stroke={faceEdge(currentPreset === 'right' || currentPreset === 'iso' ? currentPreset : 'right')}
          strokeWidth="1"
          className="cursor-pointer transition-colors hover:fill-[#10b981]/30"
          onClick={() => onSelect('right')}
        />
        {/* Face labels */}
        <text x="50" y="35" textAnchor="middle" className={`text-[8px] font-bold pointer-events-none ${
          activeFace === 'top' ? 'fill-white' : isDarkMode ? 'fill-slate-300' : 'fill-gray-700'
        }`}>
          顶
        </text>
        <text x="30" y="63" textAnchor="middle" className={`text-[8px] font-bold pointer-events-none ${
          activeFace === 'front' ? 'fill-white' : isDarkMode ? 'fill-slate-300' : 'fill-gray-700'
        }`}>
          前
        </text>
        <text x="70" y="63" textAnchor="middle" className={`text-[8px] font-bold pointer-events-none ${
          activeFace === 'right' || activeFace === 'iso' ? 'fill-white' : isDarkMode ? 'fill-slate-300' : 'fill-gray-700'
        }`}>
          {currentPreset === 'iso' ? 'iso' : '右'}
        </text>
      </svg>

      {/* Compass indicator at top-right */}
      <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#10b981] flex items-center justify-center">
        <div className="w-1 h-1 rounded-full bg-white" />
      </div>
    </div>
  );
};

// ============ Z-Axis Zoom Slider ============
// Vertical slider that controls camera distance from the target.
const ZoomSlider: React.FC<{
  zoomLevel: number;
  setZoomLevel: (level: number) => void;
  isDarkMode: boolean;
}> = ({ zoomLevel, setZoomLevel, isDarkMode }) => {
  return (
    <div className={`flex flex-col items-center w-9 py-2 rounded-2xl border shadow-lg backdrop-blur-md ${
      isDarkMode ? 'bg-[#16181d]/90 border-white/10' : 'bg-white/95 border-[#e5e7eb]'
    }`}>
      {/* Zoom In Button */}
      <button
        onClick={() => setZoomLevel(Math.max(0, zoomLevel - 10))}
        className={`w-7 h-7 flex items-center justify-center rounded-lg transition-colors ${
          isDarkMode ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-gray-100 text-gray-500'
        }`}
        title="放大 (Zoom In)"
      >
        <Plus className="w-4 h-4" />
      </button>

      {/* Vertical Slider Track */}
      <div className="relative w-1.5 h-28 my-1 flex items-center justify-center">
        {/* Track background */}
        <div className={`absolute w-1 h-full rounded-full ${isDarkMode ? 'bg-white/10' : 'bg-gray-200'}`} />
        {/* Filled portion (from bottom to handle) */}
        <div
          className="absolute w-1 rounded-full bg-[#10b981] transition-all"
          style={{ height: `${zoomLevel}%`, bottom: 0 }}
        />
        {/* Native range input (vertical) */}
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={zoomLevel}
          onChange={(e) => setZoomLevel(parseInt(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          style={{ writingMode: 'vertical-lr' as any, WebkitAppearance: 'slider-vertical' as any }}
          title="Z 轴缩放"
        />
        {/* Handle indicator */}
        <div
          className="absolute w-4 h-4 rounded-full bg-[#10b981] border-2 border-white shadow-md transition-all pointer-events-none"
          style={{ bottom: `calc(${zoomLevel}% - 8px)` }}
        />
      </div>

      {/* Zoom Out Button */}
      <button
        onClick={() => setZoomLevel(Math.min(100, zoomLevel + 10))}
        className={`w-7 h-7 flex items-center justify-center rounded-lg transition-colors ${
          isDarkMode ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-gray-100 text-gray-500'
        }`}
        title="缩小 (Zoom Out)"
      >
        <Minus className="w-4 h-4" />
      </button>
    </div>
  );
};

// Helper 1: Build Bed Texture & Grid Creation
function createBuildBed(group: THREE.Group, printer: PrinterProfile, isDarkMode: boolean) {
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }

  const [sizeX, sizeY] = [printer.bedSize[0], printer.bedSize[1]];

  // 1. Bed Base Plate Mesh — color varies by plate type
  const plateColorMap: Record<PrinterProfile['plateType'], { light: number; dark: number; roughness: number; metalness: number }> = {
    'PEI Textured':      { light: 0xd6d3d1, dark: 0x44403c, roughness: 0.85, metalness: 0.2 },
    'PEI Smooth':        { light: 0xe2e8f0, dark: 0x1e293b, roughness: 0.3,  metalness: 0.7 },
    'Engineering Plate': { light: 0x78716c, dark: 0x292524, roughness: 0.6,  metalness: 0.5 },
    'Cool Plate':        { light: 0xbfdbfe, dark: 0x1e3a8a, roughness: 0.5,  metalness: 0.3 },
  };
  const cm = plateColorMap[printer.plateType];

  const plateGeo = new THREE.BoxGeometry(sizeX, 4, sizeY);
  const plateMat = new THREE.MeshStandardMaterial({
    color: isDarkMode ? cm.dark : cm.light,
    roughness: cm.roughness,
    metalness: cm.metalness,
  });
  const plateMesh = new THREE.Mesh(plateGeo, plateMat);
  plateMesh.position.set(0, -2, 0);
  plateMesh.receiveShadow = true;
  group.add(plateMesh);

  // 2. Bed Grid Lines
  const gridHelper = new THREE.GridHelper(
    Math.max(sizeX, sizeY),
    20,
    0xff5e00, // Center line orange
    isDarkMode ? 0x334155 : 0xc084fc
  );
  gridHelper.position.set(0, 0.1, 0);
  group.add(gridHelper);

  // 3. Bed Origin Badge & Coordinate Axes
  const axes = new THREE.AxesHelper(30);
  axes.position.set(-sizeX / 2, 0.2, -sizeY / 2);
  group.add(axes);
}

// Helper 2: Procedural 3D Mesh Generator for Models
function createProceduralMeshGroup(model: Model3D, isSelected: boolean, isDarkMode: boolean): THREE.Group {
  const group = new THREE.Group();
  const color = new THREE.Color(model.color || '#ff5e00');

  const mainMat = new THREE.MeshStandardMaterial({
    color: color,
    roughness: 0.3,
    metalness: 0.1,
    wireframe: false,
  });

  let geom: THREE.BufferGeometry;

  if (model.meshType === 'benchy') {
    // 3D Benchy Boat Shape
    geom = new THREE.BoxGeometry(30, 20, 50);
    const deckMat = new THREE.MeshStandardMaterial({ color: color.clone().multiplyScalar(0.8) });
    const mesh = new THREE.Mesh(geom, mainMat);
    mesh.position.y = 10;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Cabin
    const cabinGeom = new THREE.BoxGeometry(18, 16, 20);
    const cabinMesh = new THREE.Mesh(cabinGeom, mainMat);
    cabinMesh.position.set(0, 26, -5);
    cabinMesh.castShadow = true;
    group.add(cabinMesh);

    // Chimney
    const chimneyGeom = new THREE.CylinderGeometry(2, 2, 12, 16);
    const chimneyMesh = new THREE.Mesh(chimneyGeom, deckMat);
    chimneyMesh.position.set(0, 36, -8);
    group.add(chimneyMesh);

  } else if (model.meshType === 'cube') {
    // Calibration Cube
    geom = new THREE.BoxGeometry(20, 20, 20);
    const mesh = new THREE.Mesh(geom, mainMat);
    mesh.position.y = 10;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

  } else if (model.meshType === 'vase') {
    // Voronoi Spiral Vase
    geom = new THREE.CylinderGeometry(25, 18, 80, 24, 16);
    const mesh = new THREE.Mesh(geom, mainMat);
    mesh.position.y = 40;
    mesh.castShadow = true;
    group.add(mesh);

  } else if (model.meshType === 'gear') {
    // Mechanical Gear Box
    geom = new THREE.CylinderGeometry(35, 35, 15, 32);
    const mesh = new THREE.Mesh(geom, mainMat);
    mesh.position.y = 7.5;
    mesh.castShadow = true;
    group.add(mesh);

  } else {
    // Default Rocket / Low poly shape
    geom = new THREE.ConeGeometry(20, 60, 16);
    const mesh = new THREE.Mesh(geom, mainMat);
    mesh.position.y = 30;
    mesh.castShadow = true;
    group.add(mesh);
  }

  // If selected, add high-contrast highlight border box
  if (isSelected) {
    const boxGeom = new THREE.BoxGeometry(model.dimensions?.[0] || 40, model.dimensions?.[2] || 40, model.dimensions?.[1] || 40);
    const boxMat = new THREE.MeshBasicMaterial({
      color: 0xff5e00,
      wireframe: true,
      transparent: true,
      opacity: 0.8,
    });
    const boxMesh = new THREE.Mesh(boxGeom, boxMat);
    boxMesh.position.y = (model.dimensions?.[2] || 40) / 2;
    group.add(boxMesh);
  }

  return group;
}

// Helper 3: Realistic G-Code Toolpath Generator for Layer Inspection
function createGCodeToolpaths(model: Model3D, activeLayer: number, totalLayers: number, settings: SlicerSettings): THREE.Group {
  const group = new THREE.Group();
  const currentHeight = (activeLayer / totalLayers) * 50; // Max height ~50mm

  // Outer Wall Material (Red)
  const outerWallMat = new THREE.LineBasicMaterial({ color: 0xef4444, linewidth: 2 });
  // Inner Wall Material (Green)
  const innerWallMat = new THREE.LineBasicMaterial({ color: 0x10b981, linewidth: 2 });
  // Infill Material (Orange)
  const infillMat = new THREE.LineBasicMaterial({ color: 0xf97316, linewidth: 1 });
  // Support Material (Cyan)
  const supportMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, linewidth: 1 });

  const numLayersToRender = Math.min(activeLayer, totalLayers);

  for (let l = 1; l <= numLayersToRender; l++) {
    const z = (l / totalLayers) * 50;

    // Outer wall loop
    const outerPoints: THREE.Vector3[] = [];
    const radius = 20 - (z * 0.1);
    for (let i = 0; i <= 32; i++) {
      const angle = (i / 32) * Math.PI * 2;
      outerPoints.push(new THREE.Vector3(
        model.position[0] + Math.cos(angle) * radius,
        z,
        model.position[1] + Math.sin(angle) * radius
      ));
    }
    const outerGeom = new THREE.BufferGeometry().setFromPoints(outerPoints);
    group.add(new THREE.Line(outerGeom, outerWallMat));

    // Infill lines (Gyroid / Grid pattern simulation)
    if (l % 2 === 0 && settings.infillDensity > 0) {
      const infillPoints: THREE.Vector3[] = [];
      const step = 8 - (settings.infillDensity * 0.05);
      for (let x = -radius; x < radius; x += step) {
        infillPoints.push(
          new THREE.Vector3(model.position[0] + x, z, model.position[1] - radius * 0.8),
          new THREE.Vector3(model.position[0] + x, z, model.position[1] + radius * 0.8)
        );
      }
      const infillGeom = new THREE.BufferGeometry().setFromPoints(infillPoints);
      group.add(new THREE.LineSegments(infillGeom, infillMat));
    }

    // Support structures (if enabled)
    if (settings.supportEnabled && z < 25) {
      const supportPoints: THREE.Vector3[] = [
        new THREE.Vector3(model.position[0] + radius + 5, z, model.position[1]),
        new THREE.Vector3(model.position[0] + radius + 15, z, model.position[1] + 5)
      ];
      const supportGeom = new THREE.BufferGeometry().setFromPoints(supportPoints);
      group.add(new THREE.Line(supportGeom, supportMat));
    }
  }

  return group;
}
