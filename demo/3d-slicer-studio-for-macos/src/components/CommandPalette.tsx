import React, { useState, useEffect } from 'react';
import { Search, Command, Box, Sliders, Layers, Printer, Sparkles, X } from 'lucide-react';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAction: (actionId: string) => void;
  isDarkMode: boolean;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onSelectAction,
  isDarkMode
}) => {
  const [query, setQuery] = useState('');

  // Listen for Cmd+K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
        else setQuery('');
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const actions = [
    { id: 'slice', label: '开始切片 (Slice Model)', icon: Sparkles, category: '操作' },
    { id: 'add_model', label: '添加内置 3D 测试模型 (Add Sample Model)', icon: Box, category: '模型' },
    { id: 'arrange', label: '自动排版所有模型 (Auto-Arrange Plate)', icon: Layers, category: '编辑' },
    { id: 'layflat', label: '贴平模型底层至热床 (Lay Flat)', icon: Box, category: '编辑' },
    { id: 'mode_prepare', label: '切换到 “准备” 模式 (Prepare View)', icon: Box, category: '视图' },
    { id: 'mode_preview', label: '切换到 “预览” G-Code 模式 (Preview View)', icon: Layers, category: '视图' },
    { id: 'mode_device', label: '打开 3D 打印机监视器 (Device Monitor)', icon: Printer, category: '视图' },
    { id: 'infill_gyroid', label: '设置填充图案为 陀螺仪 (Gyroid Infill)', icon: Sliders, category: '参数' },
    { id: 'support_tree', label: '启用 树状支撑 (Tree Support)', icon: Sliders, category: '参数' },
  ];

  const filtered = actions.filter((a) =>
    a.label.toLowerCase().includes(query.toLowerCase()) || a.category.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-150 select-none">
      <div className={`w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 ${
        isDarkMode 
          ? 'bg-slate-900/95 border-slate-700/80 text-slate-100 backdrop-blur-2xl' 
          : 'bg-white/95 border-slate-200 text-slate-800 backdrop-blur-2xl'
      }`}>
        {/* Input box */}
        <div className="p-3 border-b flex items-center space-x-3 border-slate-700/50">
          <Search className="w-5 h-5 text-orange-500 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索切片参数、操作指令或快速设置 (⌘K)..."
            className="w-full bg-transparent text-sm font-medium outline-none placeholder:text-slate-400"
          />
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-200 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action list */}
        <div className="p-2 max-h-80 overflow-y-auto space-y-1 custom-scrollbar">
          {filtered.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              未找到匹配指令 “{query}”
            </div>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectAction(item.id);
                    onClose();
                  }}
                  className={`w-full text-left p-2.5 rounded-xl flex items-center justify-between transition-colors ${
                    isDarkMode ? 'hover:bg-slate-800/80' : 'hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-500">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-semibold">{item.label}</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                    {item.category}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className={`p-2.5 border-t text-[10px] text-slate-400 flex items-center justify-between font-mono ${
          isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-100/60 border-slate-200'
        }`}>
          <span>macOS 搜索中心</span>
          <div className="flex items-center space-x-2">
            <span>↑↓ 导航</span>
            <span>↵ 选择</span>
            <span>ESC 关闭</span>
          </div>
        </div>
      </div>
    </div>
  );
};
