import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Camera, Move, RotateCcw } from 'lucide-react';
import { useCardStore } from '../store/useCardStore';
import { CardElementId, CardItem } from '../types/card';
import { exportSingleCardPng } from '../utils/exporters';
import { GlassButton, GlassPanel, IOS_SPRING } from './LiquidGlass';
import { SvgCardCanvas } from './SvgCardCanvas';

interface CardPreviewPaneProps {
  card: CardItem | null;
}

export const CardPreviewPane: React.FC<CardPreviewPaneProps> = ({ card }) => {
  const { project, updateLayoutElement, resetLayout } = useCardStore();
  const [editLayout, setEditLayout] = useState(false);
  const [selectedEl, setSelectedEl] = useState<CardElementId | null>(null);
  const [snapshotting, setSnapshotting] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  if (!card) {
    return (
      <GlassPanel className="h-full rounded-[28px] flex items-center justify-center text-xs text-pink-200/45">
        暂无预览
      </GlassPanel>
    );
  }

  const handleSinglePng = async () => {
    setSnapshotting(true);
    try {
      await exportSingleCardPng(card, project, 2);
    } finally {
      setSnapshotting(false);
    }
  };

  return (
    <GlassPanel
      sheen
      className="h-full rounded-[28px] flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-pink-200/10 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-pink-200/75">卡面预览</span>
        <div className="flex items-center gap-1.5">
          <GlassButton
            size="xs"
            variant={editLayout ? 'primary' : 'default'}
            onClick={() => {
              setEditLayout((v) => !v);
              setSelectedEl(null);
            }}
          >
            <Move className="w-3 h-3" />
            {editLayout ? '完成' : '排版'}
          </GlassButton>
          <GlassButton
            size="xs"
            onClick={handleSinglePng}
            disabled={snapshotting}
            title="导出当前卡牌 PNG"
          >
            <Camera className="w-3 h-3" />
            {snapshotting ? '...' : '截图'}
          </GlassButton>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 flex flex-col items-center justify-center gap-3">
        <motion.div
          key={card.id}
          initial={{ opacity: 0.85, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={IOS_SPRING}
          className="w-full max-w-[300px] drop-shadow-[0_24px_38px_rgba(0,0,0,0.6)]"
        >
          <SvgCardCanvas
            svgRef={svgRef}
            card={card}
            layout={project.layout}
            classes={project.classes}
            rarities={project.rarities}
            effectTemplates={project.effectTemplates}
            editableLayout={editLayout}
            selectedElementId={selectedEl}
            onSelectElement={setSelectedEl}
            onMoveElement={(id, x, y) => updateLayoutElement(id, { x, y })}
            className="w-full h-auto"
          />
        </motion.div>

        {editLayout && (
          <div className="w-full flex items-center justify-between px-3 py-2 rounded-2xl bg-white/[0.06] text-[11px] text-pink-200/75">
            <span>直接拖动卡面元素，自动保存</span>
            <button
              onClick={resetLayout}
              className="inline-flex items-center gap-1 text-pink-400 hover:text-pink-300 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              重置
            </button>
          </div>
        )}
      </div>
    </GlassPanel>
  );
};
