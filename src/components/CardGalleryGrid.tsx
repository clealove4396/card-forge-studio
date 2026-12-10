import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { type GridCols, type ViewMode, useCardStore } from '../store/useCardStore';
import {
  CardItem,
  getCardDisplayArt,
  renderCardDescription,
  rgbaToCss,
  rgbToCss,
} from '../types/card';
import { IOS_SPRING } from './LiquidGlass';
import { SvgCardCanvas } from './SvgCardCanvas';

interface CardGalleryGridProps {
  cards: CardItem[];
  selectedCardId: string | null;
  viewMode: ViewMode;
  gridCols: GridCols;
  onSelectCard: (id: string) => void;
  onAddCard: () => void;
}

const GRID_CLASS_MAP: Record<GridCols, string> = {
  auto: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6',
  3: 'grid-cols-2 sm:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4',
  5: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5',
  6: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6',
};

export const CardGalleryGrid: React.FC<CardGalleryGridProps> = ({
  cards,
  selectedCardId,
  viewMode,
  gridCols,
  onSelectCard,
  onAddCard,
}) => {
  const { project } = useCardStore();

  const classMap = useMemo(
    () => new Map(project.classes.map((c) => [c.id, c])),
    [project.classes]
  );
  const rarityMap = useMemo(
    () => new Map(project.rarities.map((r) => [r.id, r])),
    [project.rarities]
  );

  if (viewMode === 'list') {
    return (
      <div className="h-full overflow-y-auto px-4 pb-8 pt-2">
        <div className="max-w-5xl mx-auto space-y-2">
          <AnimatePresence mode="popLayout">
            {cards.map((card) => {
              const cls = classMap.get(card.classId);
              const rar = rarityMap.get(card.rarityId);
              const rarRgb = rar?.rgb ?? { r: 148, g: 163, b: 184 };
              const art = getCardDisplayArt(card);
              const desc = renderCardDescription(card, project.effectTemplates);
              const isSelected = card.id === selectedCardId;

              return (
                <motion.button
                  key={card.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={IOS_SPRING}
                  onClick={() => onSelectCard(card.id)}
                  className={`w-full text-left liquid-glass rounded-2xl px-3.5 py-2.5 flex items-center gap-3.5 cursor-pointer transition-all ${
                    isSelected ? 'ring-2 ring-[var(--cf-accent-1)]' : 'hover:brightness-110'
                  }`}
                >
                  {/* Thumbnail or Rarity Dot */}
                  <div
                    className="w-12 h-9 rounded-xl shrink-0 overflow-hidden flex items-center justify-center border"
                    style={{
                      borderColor: rgbaToCss(rarRgb, 0.55),
                      backgroundColor: rgbaToCss(rarRgb, 0.14),
                    }}
                  >
                    {art ? (
                      <img
                        src={art}
                        alt={card.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: rgbToCss(rarRgb) }}
                      />
                    )}
                  </div>

                  {/* Name & Meta */}
                  <div className="w-40 sm:w-48 shrink-0 min-w-0">
                    <div className="text-xs font-semibold truncate">
                      {card.name || '未命名卡牌'}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] opacity-65">
                      <span>{cls?.name ?? '-'}</span>
                      <span>·</span>
                      <span style={{ color: rgbToCss(rarRgb) }}>
                        {rar?.name ?? '-'}
                      </span>
                    </div>
                  </div>

                  {/* Numeric Stats */}
                  <div className="hidden sm:flex items-center gap-2 shrink-0 text-[11px] font-semibold">
                    <span className="px-2 py-0.5 rounded-full bg-white/10">
                      费 {card.cost}
                    </span>
                    {card.attack !== null && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300">
                        攻 {card.attack}
                      </span>
                    )}
                    {card.block !== null && (
                      <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300">
                        盾 {card.block}
                      </span>
                    )}
                    {card.heal !== null && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                        疗 {card.heal}
                      </span>
                    )}
                  </div>

                  {/* Description Preview */}
                  <div className="flex-1 min-w-0 text-xs opacity-70 truncate">
                    {desc || '暂无效果描述'}
                  </div>

                  {/* Tags */}
                  {card.tags.length > 0 && (
                    <div className="hidden xl:flex items-center gap-1 shrink-0">
                      {card.tags.slice(0, 3).map((t) => (
                        <span
                          key={t}
                          className="text-[10px] px-2 py-0.5 rounded-full bg-white/8 opacity-75"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                </motion.button>
              );
            })}
          </AnimatePresence>

          <button
            onClick={onAddCard}
            className="w-full py-3 rounded-2xl border border-dashed border-[var(--cf-border)] hover:bg-white/5 flex items-center justify-center gap-1.5 text-xs opacity-65 hover:opacity-100 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            新建卡牌
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto px-4 pb-8 pt-2">
      <div className={`grid ${GRID_CLASS_MAP[gridCols]} gap-4 sm:gap-5`}>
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
                    ? 'ring-2 ring-[var(--cf-accent-1)] shadow-[0_18px_40px_-10px_rgba(var(--cf-accent-rgb),0.48)]'
                    : 'hover:shadow-[0_18px_36px_-12px_rgba(var(--cf-accent-rgb),0.26)]'
                }`}
              >
                <SvgCardCanvas
                  card={card}
                  layout={project.layout}
                  classes={project.classes}
                  rarities={project.rarities}
                  effectTemplates={project.effectTemplates}
                  editableLayout={false}
                  className="w-full h-auto block drop-shadow-[0_14px_24px_rgba(0,0,0,0.42)]"
                />
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* New Card Slot */}
        <motion.button
          layout
          whileHover={{ y: -4, scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          transition={IOS_SPRING}
          onClick={onAddCard}
          className="aspect-[360/520] rounded-[24px] border border-dashed border-[var(--cf-border)] bg-white/[0.03] hover:bg-white/[0.07] flex flex-col items-center justify-center gap-2 opacity-65 hover:opacity-100 cursor-pointer transition-colors"
        >
          <span
            className="w-11 h-11 rounded-full flex items-center justify-center"
            style={{ backgroundColor: 'rgba(var(--cf-accent-rgb), 0.16)' }}
          >
            <Plus className="w-5 h-5" style={{ color: 'var(--cf-accent-1)' }} />
          </span>
          <span className="text-xs font-medium">新建卡牌</span>
        </motion.button>
      </div>
    </div>
  );
};
