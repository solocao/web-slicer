import React from 'react';
import { MeshType, Model3D } from '../types';
import { Box, Sparkles, FileUp, X, Check } from 'lucide-react';

interface AddSampleModelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddModel: (meshType: MeshType, name: string, dimensions: [number, number, number]) => void;
  isDarkMode: boolean;
}

export const AddSampleModelModal: React.FC<AddSampleModelModalProps> = ({
  isOpen,
  onClose,
  onAddModel,
  isDarkMode
}) => {
  if (!isOpen) return null;

  const samples = [
    {
      type: 'benchy' as MeshType,
      name: '3D_Benchy_V2.stl',
      desc: '经典 3D 打印测试小船，基准尺寸 60×31×48 mm',
      dims: [60, 31, 48] as [number, number, number],
      color: '#FF5E00',
      badge: '推荐测试'
    },
    {
      type: 'cube' as MeshType,
      name: 'XYZ_20mm_Calibration_Cube.stl',
      desc: '20mm XYZ 轴尺寸校准立方体，检测轴偏与过挤',
      dims: [20, 20, 20] as [number, number, number],
      color: '#F8FAFC',
      badge: '尺寸校准'
    },
    {
      type: 'vase' as MeshType,
      name: 'Voronoi_Spiral_Vase.stl',
      desc: '维罗诺伊螺旋渐变花瓶，测试单壁与优雅曲面',
      dims: [50, 50, 90] as [number, number, number],
      color: '#2563EB',
      badge: '艺术曲面'
    },
    {
      type: 'gear' as MeshType,
      name: 'Mechanical_Planetary_Gear.stl',
      desc: '精密行星齿轮机构，测试机械公差与装配间隙',
      dims: [70, 70, 15] as [number, number, number],
      color: '#334155',
      badge: '机械装配'
    },
    {
      type: 'dragon' as MeshType,
      name: 'Articulated_Dragon_Head.stl',
      desc: '低多边形龙首模型，测试悬空倾角与树状支撑',
      dims: [65, 45, 55] as [number, number, number],
      color: '#10B981',
      badge: '支撑测试'
    },
    {
      type: 'rocket' as MeshType,
      name: 'Falcon_Space_Rocket.stl',
      desc: '低多边形重型运载火箭，测试高速打印与稳定度',
      dims: [40, 40, 120] as [number, number, number],
      color: '#E11D48',
      badge: '高耸模型'
    }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200 select-none">
      <div className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col ${
        isDarkMode 
          ? 'bg-slate-900 border-slate-700 text-slate-100' 
          : 'bg-white border-slate-200 text-slate-800'
      }`}>
        {/* Header */}
        <div className={`px-5 py-4 border-b flex items-center justify-between ${
          isDarkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-100 border-slate-200'
        }`}>
          <div className="flex items-center space-x-2.5">
            <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-500">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm tracking-tight">添加 3D 打印测试模型</h3>
              <p className="text-[11px] text-slate-400">选择内置精选 3D Mesh 或自定义加载文件</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-800 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sample Grid */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[480px] overflow-y-auto custom-scrollbar">
          {samples.map((item) => (
            <div
              key={item.type}
              onClick={() => {
                onAddModel(item.type, item.name, item.dims);
                onClose();
              }}
              className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between group hover:scale-[1.02] ${
                isDarkMode 
                  ? 'bg-slate-800/40 border-slate-700/60 hover:bg-slate-800 hover:border-orange-500/50' 
                  : 'bg-slate-50 border-slate-200/90 hover:bg-white hover:border-orange-500/50 shadow-xs'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center space-x-2">
                    <span 
                      className="w-3 h-3 rounded-full border border-black/20" 
                      style={{ backgroundColor: item.color }} 
                    />
                    <span className="font-bold text-xs group-hover:text-orange-500 transition-colors">
                      {item.name}
                    </span>
                  </div>
                  <span className="text-[9px] font-mono font-semibold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-500 border border-orange-500/20">
                    {item.badge}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mb-2 leading-relaxed">
                  {item.desc}
                </p>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono pt-2 border-t border-slate-700/30">
                <span>尺寸: {item.dims.join('×')} mm</span>
                <span className="font-bold text-orange-500 flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <span>添加至构建板</span>
                  <span>→</span>
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className={`p-4 border-t flex justify-end ${
          isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-100/60 border-slate-200'
        }`}>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl text-xs font-semibold border border-slate-700 hover:bg-slate-800 transition-colors"
          >
            取消 (Cancel)
          </button>
        </div>
      </div>
    </div>
  );
};
