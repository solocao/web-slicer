## 1. 页面目标

预览模式用于展示模型切片后的 G-code / Toolpath 结果。

用户进入预览模式后，主要完成以下操作：

- 查看切片后的打印路径
- 按层查看模型打印过程
- 查看不同走线类型
- 查看打印时间、耗材长度、耗材重量、耗材成本
- 控制某些打印路径是否显示
- 查看当前打印层、当前路径和打印顺序
- 模拟打印过程
- 查看喷嘴、打印平台和模型的位置关系

预览模式原则上不允许修改 STL/OBJ 模型几何，只展示切片结果。

---

# 2. 页面整体布局

页面分为 5 个主要区域：

```plain
┌──────────────────────────────────────────────┐
│                  顶部导航栏                   │
├───────────┬─────────────────────┬────────────┤
│           │                     │            │
│ 左侧信息栏 │      3D 预览区域      │ 右侧控制栏 │
│           │                     │            │
│           │                     │            │
│           │                     │            │
├───────────┴─────────────────────┴────────────┤
│              底部播放 / 层控制器               │
└──────────────────────────────────────────────┘
```

---

# 3. 顶部导航栏

顶部展示 Web 切片器的主要工作阶段：

```plain
在线模型 | 准备 | 预览 | 设备 | 项目
```

当前页面为：

```plain
预览
```

预览标签使用品牌绿色高亮。

右侧可以放：

- 保存状态
- Undo
- Redo
- 设置
- 用户头像

例如：

```plain
已保存   ↶   ↷   ⚙   用户头像
```

---

# 4. 左侧：打印机信息

左侧顶部显示当前打印机配置。

包括：

### 打印机

例如：

```plain
Creality Ender-3 V3 KE 0.4
```

支持：

- 查看当前打印机
- 切换打印机
- 查看喷嘴直径
- 编辑打印机配置

### 热床类型

例如：

```plain
光滑 PEI 板 / 高温板
```

支持切换不同打印平台。

---

# 5. 左侧：模型列表

显示当前项目中的打印盘和模型。

结构：

```plain
盘 1
  └─ 雨伞.obj

盘外
```

需要支持：

- 展开 / 收起打印盘
- 展开 / 收起模型
- 模型显示 / 隐藏
- 显示模型实例数量
- 当前打印盘高亮
- 当前选中模型高亮

虽然预览模式不能修改模型，但可以通过模型列表控制：

```plain
显示 / 隐藏
定位模型
查看模型
```

---

# 6. G-code 预览信息

左侧第二部分显示切片统计。

例如：

```plain
打印时间：2h 1m 20s
耗材重量：7.85 g
耗材长度：2.63 m
耗材成本：0.24
```

建议数据结构：

```plain
interface SliceStatistics {
  printTime: number
  filamentLength: number
  filamentWeight: number
  filamentCost: number
}
```

单位：

```plain
printTime       秒
filamentLength  mm
filamentWeight  g
filamentCost    当前货币
```

前端负责格式化：

```plain
7280 秒
↓
2h 1m 20s
```

---

# 7. 打印预览开关

提供一些全局显示选项：

```plain
☑ 打印平台
☑ 喷嘴
```

对应：

```plain
previewOptions.showBuildPlate
previewOptions.showNozzle
```

关闭打印平台：

```plain
隐藏底板，只显示 Toolpath
```

关闭喷嘴：

```plain
隐藏喷嘴打印动画
```

---

# 8. 预览显示模式

提供两个主要模式：

```plain
颜色显示
G-Code
```

## 颜色显示

按照 Toolpath 类型显示不同颜色。

例如：

```plain
内墙
外墙
悬空墙
稀疏填充
内部实心填充
顶面
底面
桥接
内部搭桥
填缝
自定义
空驶
回抽
装填回抽
擦拭
```

例如：

```plain
enum ToolpathType {
  InnerWall,
  OuterWall,
  OverhangWall,
  SparseInfill,
  InternalSolidInfill,
  TopSurface,
  BottomSurface,
  Bridge,
  InternalBridge,
  GapFill,
  Custom,
  Travel,
  Retract,
  Unretract,
  Wipe
}
```

每一种类型对应一个颜色。

---

# 9. Toolpath 类型统计

左侧显示每一种走线的统计信息。

表格：

```plain
走线类型        时间      百分比      长度       重量

内墙            8m51s     41.5%      1.55m      4.62g
外墙            4m48s     22.5%      0.52m      1.56g
悬空墙          2s         0.2%      0.00m      0.01g
稀疏填充        54s        4.2%      0.10m      0.29g
...
```

每一种 Toolpath 左侧显示对应颜色。

右侧提供 checkbox：

```plain
☑ 内墙
☑ 外墙
☑ 稀疏填充
☑ 顶面
```

关闭某个类型：

```plain
3D 场景中对应 Toolpath 不再显示
```

这是预览模式非常重要的功能。

数据结构建议：

```plain
interface ToolpathCategory {
  type: ToolpathType
  color: string

  time: number
  percentage: number
  length: number
  weight: number

  visible: boolean
}
```

---

# 10. 中间 3D 预览区域

中间区域是页面核心。

使用：

```plain
Three.js + WebGL
```

场景包含：

```plain
Scene
├─ BuildPlate
├─ Toolpath
├─ Nozzle
├─ AxisHelper
└─ Optional Model Mesh
```

主要展示切片后的路径，而不是原始 STL Mesh。

---

# 11. 打印平台

打印平台需要显示：

- 打印区域
- 网格
- 打印板名称
- 平台边界
- 平台品牌信息
- plate 编号
- XYZ 原点

例如：

```plain
Creality Smooth PEI Plate

01
```

建议：

```plain
BuildPlate
├─ Surface
├─ Grid
├─ Boundary
├─ Logo
└─ Axis
```

平台支持：

```plain
旋转视角
缩放
平移
自动居中
```

---

# 12. Toolpath 渲染

Toolpath 是预览模式最核心的数据。

每一条 G-code extrusion 可以表示为：

```plain
interface ToolpathSegment {
  start: Vector3
  end: Vector3

  type: ToolpathType

  layer: number

  extrusion: number
  speed: number

  tool: number
}
```

例如：

```plain
G1 X100 Y100 E0.5
G1 X120 Y100 E0.8
```

解析成：

```plain
segment 1
(当前 XYZ) → (100,100,Z)

segment 2
(100,100,Z) → (120,100,Z)
```

然后使用 Three.js 绘制。

---

# 13. Toolpath 不能简单使用普通 Line

第一版可以：

```plain
THREE.LineSegments
```

但正式版本最好表现出真实挤出宽度。

即：

```plain
Toolpath 是有宽度的线条
```

可以采用：

```plain
Ribbon Geometry
```

或者 GPU shader。

每一个 extrusion segment 使用：

```plain
lineWidth ≈ extrusionWidth
```

这样模型看起来才会接近 OrcaSlicer。

---

# 14. Layer 层控制

右侧需要一个垂直 Layer Slider。

例如：

```plain
200
150
100
50
1
```

顶部显示：

```plain
层高 (mm)

0.20
```

滑块控制：

```plain
当前显示到第几层
```

例如：

```plain
Current Layer = 50

显示：
Layer 1 ~ Layer 50

隐藏：
Layer 51 ~ Layer 200
```

数据：

```plain
interface LayerPreviewState {
  minLayer: number
  maxLayer: number
  currentLayer: number

  layerHeight: number
}
```

---

# 15. Layer Slider 推荐支持双滑块

后续建议实现：

```plain
Top Handle
Bottom Handle
```

例如：

```plain
显示 Layer 50 ~ Layer 100
```

而不是只能：

```plain
Layer 1 ~ Layer 100
```

数据：

```plain
visibleLayerRange = {
  start: 50,
  end: 100
}
```

这对于分析局部打印路径非常重要。

---

# 16. 右侧：视图选项

提供：

```plain
☑ 打印平台
☑ 喷嘴
☑ 走线

☐ 空驶移动
☐ 打印头
☐ Z 跳跃
```

含义：

### 打印平台

显示 / 隐藏打印床。

### 喷嘴

显示当前打印位置的喷嘴模型。

### 走线

显示 extrusion toolpath。

### 空驶移动 Travel

显示：

```plain
G0 / 非挤出 G1
```

路径。

通常使用较细的线条表现。

### 打印头

显示完整打印头模型。

### Z 跳跃

显示 Z-hop 路径。

---

# 17. 色彩方案

提供 dropdown：

```plain
色彩方案

走线类型 ▼
```

未来可以支持：

```plain
走线类型
速度
层高
流量
线宽
温度
风扇速度
耗材
打印顺序
```

也就是说 Toolpath 的颜色不是固定的。

例如：

```plain
ColorMode = ToolpathType
```

颜色根据：

```plain
inner wall / outer wall / infill
```

决定。

如果：

```plain
ColorMode = Speed
```

颜色根据打印速度决定。

例如：

```plain
20 mm/s → 蓝
100 mm/s → 黄
300 mm/s → 红
```

因此数据结构不要把：

```plain
segment.color
```

写死。

建议：

```plain
getToolpathColor(segment, colorMode)
```

---

# 18. 当前坐标信息

右下角显示当前播放位置：

```plain
X: 127.249
Y: 137.098
Z: 28.600

速度: 10
```

当用户拖动时间线时更新。

对应：

```plain
interface PreviewPosition {
  x: number
  y: number
  z: number

  speed: number
}
```

---

# 19. 底部打印播放控制

底部提供一个类似视频播放器的打印模拟器。

例如：

```plain
▶      步骤  ─────────●─────   15
```

功能包括：

```plain
播放
暂停
拖动进度
单步前进
单步后退
调整速度
```

播放逻辑：

```plain
segment 0
segment 1
segment 2
segment 3
...
```

随着播放：

```plain
喷嘴移动
Toolpath 逐渐出现
坐标变化
当前层变化
```

---

# 20. 预览模式其实有两个维度

这里实现时非常重要。

### Layer

控制：

```plain
显示哪些层
```

例如：

```plain
Layer 1 ~ Layer 50
```

### Step

控制：

```plain
当前层内部显示到哪一条 Toolpath
```

所以：

```plain
Layer
+
Step
```

是两个不同的数据。

状态建议：

```plain
interface PreviewState {
  currentLayer: number
  currentStep: number
}
```

---

# 21. 播放动画

用户点击：

```plain
▶
```

开始模拟打印。

逻辑：

```plain
currentStep++

updateNozzlePosition()

updateVisibleToolpath()

updateCoordinates()
```

直到：

```plain
currentStep === totalSteps
```

暂停。

播放速度：

```plain
0.5x
1x
2x
5x
10x
```

不是实际打印时间，而是动画播放倍率。

---

# 22. 鼠标交互

3D 区域支持：

### 左键

```plain
选择 / 查看 Toolpath
```

### 右键

```plain
旋转视角
```

或者根据 Three.js OrbitControls：

```plain
Left Mouse → Rotate
Middle Mouse → Zoom
Right Mouse → Pan
```

### 滚轮

```plain
Zoom
```

### 点击 Toolpath

可以显示：

```plain
Layer 52

Type: Outer Wall

Speed: 120 mm/s

Flow: 8.4 mm³/s

Line Width: 0.42 mm
```

后续可以做 hover tooltip。

---

# 23. 3D 操作工具栏

中间左侧悬浮工具栏：

```plain
移动视图
旋转视图
缩放
框选
适应视图
层视图
```

注意：

这里不是移动模型。

预览模式下工具只操作：

```plain
Camera
Preview
```

不能改变：

```plain
Model Transform
```

---

# 24. 推荐的整体前端状态

建议建立一个：

```plain
interface PreviewStore {

  // scene
  camera: CameraState

  // layer
  minLayer: number
  maxLayer: number
  currentLayer: number

  // playback
  currentStep: number
  playing: boolean
  playbackSpeed: number

  // visibility
  showPlate: boolean
  showNozzle: boolean
  showTravel: boolean
  showToolhead: boolean
  showZHop: boolean

  // color
  colorMode: PreviewColorMode

  // toolpath
  toolpathVisibility: Record<ToolpathType, boolean>

  // statistics
  statistics: SliceStatistics
}
```

---

# 25. Toolpath 数据建议单独存

不要把所有东西塞到 React State。

因为 G-code 可能有：

```plain
几十万
甚至几百万
segment
```

建议：

```plain
React / Zustand
只保存 UI State

ToolpathBuffer
保存大量路径数据
```

例如：

```plain
PreviewStore
        │
        ├─ currentLayer
        ├─ currentStep
        ├─ visibleTypes
        │
        ↓
ToolpathRenderer
        │
        ↓
GPU Buffer
```

不要每移动 Layer Slider 就重新创建几十万个 React Object。

---

# 26. 建议的模块划分

```plain
preview/
│
├─ PreviewPage.tsx
│
├─ store/
│  └─ previewStore.ts
│
├─ components/
│  ├─ PrinterPanel.tsx
│  ├─ ModelTree.tsx
│  ├─ GCodeStats.tsx
│  ├─ ToolpathLegend.tsx
│  ├─ LayerSlider.tsx
│  ├─ ViewOptions.tsx
│  └─ PlaybackBar.tsx
│
└─ scene/
   ├─ PreviewScene.ts
   ├─ BuildPlateRenderer.ts
   ├─ ToolpathRenderer.ts
   ├─ NozzleRenderer.ts
   ├─ CameraController.ts
   └─ PickingController.ts
```

---

# 27. 第一阶段 MVP

第一版不要一次实现完整 Orca。

优先完成：

```plain
1. 显示打印平台

2. 加载解析后的 G-code Toolpath

3. 根据 Layer 显示 / 隐藏路径

4. Toolpath Type 不同颜色

5. Toolpath 类型 checkbox

6. Layer Slider

7. Orbit Camera

8. G-code 基础统计

9. Step Slider

10. 模拟喷嘴移动
```

完成这些以后，预览模式已经基本成立。

---

# 28. 第二阶段

增加：

```plain
Travel Move

Retract

Z-hop

Speed Color

Flow Color

Line Width Color

喷嘴模型

逐段打印动画

Toolpath Hover

Toolpath 信息 Tooltip
```

---

# 29. 第三阶段

再实现：

```plain
百万级 Toolpath GPU 优化

LOD

GPU Picking

双 Layer Slider

多耗材

多喷头

换料位置

Prime Tower

Support Toolpath

G-code 文本和 3D Toolpath 联动
```

---

# 30. 核心交互原则

整个预览页面最重要的是：

```plain
用户拖 Layer
        ↓
3D Toolpath 立即变化

用户关闭“内墙”
        ↓
内墙立即隐藏

用户切换“速度”
        ↓
Toolpath 立即按照速度重新着色

用户拖 Step
        ↓
Toolpath 打印进度变化
        ↓
喷嘴移动
        ↓
XYZ 信息同步变化
```

以上操作最好不重新请求后端。

应该全部在浏览器端完成。

---

# 31. 一句话定义

预览模式本质上是：

一个基于 Three.js 的 G-code / Toolpath 可视化播放器，通过 Layer、Step、Toolpath Type 和 Color Scheme 对切片结果进行交互式检查。

它不是模型编辑器。

准备模式负责：

```plain
STL
↓
模型摆放
↓
参数设置
↓
Slice
```

预览模式负责：

```plain
Slice Result
↓
G-code
↓
Toolpath
↓
Layer
↓
Step
↓
Playback
↓
Statistics
```

最后说明  
有一个实现上的关键点我建议你特别告诉 AI：**不要直接让 React 渲染几十万条走线路径。** UI 状态可以放 Zustand/React，但 G-code 解析后的 Toolpath 应该进入独立的 `ToolpathRenderer`，使用 Three.js `BufferGeometry + TypedArray` 管 GPU 数据。否则做到几十万、上百万段路径时，Web 版很快就会卡。

另外，这个页面的数据流最好直接定成：`G-code → Parser → Layer/Segment 数据 → GPU Buffer → PreviewStore 控制 Layer/Step/Filter`。这样后面接 Orca/libslic3r 的真实切片结果也不需要重新设计预览层。
