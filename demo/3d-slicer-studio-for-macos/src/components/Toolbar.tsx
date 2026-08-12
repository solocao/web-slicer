import React from 'react';
import { Model3D } from '../types';
import {
  FileUp,
  Trash2,
  Copy,
  Layers,
} from 'lucide-react';

interface ToolbarProps {
  selectedModel: Model3D | null;
  onUpdateModel: (id: string, updates: Partial<Model3D>) => void;
  onDeleteSelected: () => void;
  onDuplicateSelected: () => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isDarkMode: boolean;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  selectedModel,
  onUpdateModel,
  onDeleteSelected,
  onDuplicateSelected,
  onFileUpload,
  isDarkMode,
}) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  return (
    <div className={`h-10 px-3 border-b flex items-center justify-between z-20 transition-colors select-none ${
      isDarkMode
        ? 'bg-[#16181d] border-white/10 text-slate-200'
        : 'bg-white border-[#e5e7eb] text-gray-700'
    }`}>
      {/* Left: File Import */}
      <div className="flex items-center gap-2">
        <input
          type="file"
          ref={fileInputRef}
          onChange={onFileUpload}
          accept=".stl,.obj,.3mf"
          className="hidden"
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#10b981] hover:bg-[#059669] text-white shadow-sm transition-colors"
        >
          <FileUp className="w-3.5 h-3.5" />
          <span>导入 3D 模型</span>
        </button>
      </div>

      {/* Right: Selected Model Quick Controls */}
      {selectedModel ? (
        <div className="flex items-center gap-2 text-xs">
          <div className={`hidden lg:flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-medium ${
            isDarkMode ? 'bg-white/5 text-slate-300' : 'bg-[#f8f9fa] text-gray-600'
          }`}>
            <Layers className="w-3 h-3 text-[#10b981]" />
            <span className="max-w-[140px] truncate">{selectedModel.name}</span>
          </div>

          {/* XYZ Position Inputs */}
          <div className={`hidden md:flex items-center gap-1 px-1.5 py-0.5 rounded-md border ${
            isDarkMode ? 'bg-white/5 border-white/10' : 'bg-[#f8f9fa] border-[#e5e7eb]'
          }`}>
            {[
              { axis: 'X', color: 'text-red-500', idx: 0 },
              { axis: 'Y', color: 'text-emerald-500', idx: 1 },
              { axis: 'Z', color: 'text-blue-500', idx: 2 },
            ].map(({ axis, color, idx }) => (
              <React.Fragment key={axis}>
                <span className={`text-[10px] font-bold ${color}`}>{axis}</span>
                <input
                  type="number"
                  value={Math.round(selectedModel.position[idx])}
                  onChange={(e) => {
                    const newPos = [...selectedModel.position] as [number, number, number];
                    newPos[idx] = parseFloat(e.target.value) || 0;
                    onUpdateModel(selectedModel.id, { position: newPos });
                  }}
                  className={`w-12 text-center text-xs px-1 py-0.5 rounded font-mono ${
                    isDarkMode ? 'bg-transparent text-slate-100 outline-none' : 'bg-transparent text-gray-800 outline-none'
                  }`}
                />
              </React.Fragment>
            ))}
          </div>

          {/* Action buttons */}
          <button
            onClick={onDuplicateSelected}
            title="复制"
            className={`p-1.5 rounded-md transition-colors ${
              isDarkMode ? 'hover:bg-white/5 text-slate-400 hover:text-slate-100' : 'hover:bg-gray-100 text-gray-500 hover:text-gray-700'
            }`}
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onDeleteSelected}
            title="删除"
            className="p-1.5 rounded-md text-red-500 hover:bg-red-500/10 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className={`text-xs hidden lg:block ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
          💡 在 3D 视图中点击模型进行编辑
        </div>
      )}
    </div>
  );
};