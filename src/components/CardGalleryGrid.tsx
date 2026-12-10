import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { useCardStore } from '../store/useCardStore';
import { CardItem } from '../types/card';
import { IOS_SPRING } from './LiquidGlass';
import { SvgCardCanvas } from './SvgCardCanvas';

interface CardGalleryGridProps {
  cards: CardItem[];
  selectedCardId: string | null;
  onSelectCard: (id: string) => void;
  onAddCard: () => void;
}

export const CardGalleryGrid: React.FC<CardGalleryGridProps> = ({
  cards,
  selectedCardId,
  onSelectCard,
  onAddCard,
}) => {
  const { project } = useCardStore();

  return (
    <div className="h-full overflow-y-auto px-4 pb-8 pt-2">
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4 sm:gap-5">
        <AnimatePresence mode="popLayout">
          {cards.map((card) => {
            const isSelected = card.id === selectedCardId;
            return (
              <motion.div
                key={card.id}
                layout
                initial={{ opacity: 0, scale: 0.92, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.88 }}
                whileHover={{ y: -5, scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                transition={IOS_SPRING}
                onClick={() => onSelectCard(card.id)}
                className={`group relative rounded-[24px] p-1 cursor-pointer transition-shadow ${
                  isSelected
                    ? 'ring-2 ring-pink-400 shadow-[0_18px_40px_-10px_rgba(244,114,182,0.5)]'
                    : 'hover:shadow-[0_18px_36px_-12px_rgba(244,114,182,0.28)]'
                }`}
              >
                <SvgCardCanvas
                  card={card}
                  layout={project.layout}
                  classes={project.classes}
                  rarities={project.rarities}
                  effectTemplates={project.effectTemplates}
                  editableLayout={false}
                  className="w-full h-auto block drop-shadow-[0_14px_24px_rgba(0,0,0,0.48)]"
                />
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Clean "+ 新建卡牌" Card Slot directly in the expanded wall */}
        <motion.button
          layout
          whileHover={{ y: -4, scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          transition={IOS_SPRING}
          onClick={onAddCard}
          className="aspect-[360/520] rounded-[24px] border border-dashed border-pink-300/25 bg-white/[0.03] hover:bg-pink-400/10 hover:border-pink-400/50 flex flex-col items-center justify-center gap-2 text-pink-200/60 hover:text-pink-100 cursor-pointer transition-colors"
        >
          <span className="w-11 h-11 rounded-full bg-pink-500/15 flex items-center justify-center">
            <Plus className="w-5 h-5 text-pink-300" />
          </span>
          <span className="text-xs font-medium">新建卡牌</span>
        </motion.button>
      </div>
    </div>
  );
};
