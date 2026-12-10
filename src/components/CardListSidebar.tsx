import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, Search, X } from 'lucide-react';
import { useCardStore } from '../store/useCardStore';
import { CardItem, rgbToCss } from '../types/card';
import { GlassButton, GlassPanel, IOS_SPRING } from './LiquidGlass';

interface CardListSidebarProps {
  filteredCards: CardItem[];
  allTags: string[];
}

export const CardListSidebar: React.FC<CardListSidebarProps> = ({
  filteredCards,
  allTags,
}) => {
  const {
    project,
    selectedCardId,
    selectCard,
    addCard,
    searchQuery,
    setSearchQuery,
    filterClassId,
    setFilterClassId,
    filterRarityId,
    setFilterRarityId,
    filterTags,
    toggleFilterTag,
    clearFilters,
  } = useCardStore();

  const classMap = useMemo(
    () => new Map(project.classes.map((c) => [c.id, c])),
    [project.classes]
  );
  const rarityMap = useMemo(
    () => new Map(project.rarities.map((r) => [r.id, r])),
    [project.rarities]
  );

  const hasFilters =
    searchQuery.trim() !== '' ||
    filterClassId !== 'all' ||
    filterRarityId !== 'all' ||
    filterTags.length > 0;

  return (
    <GlassPanel
      sheen={false}
      className="flex flex-col h-full rounded-[28px] overflow-hidden"
    >
      {/* Top: Title + New Button */}
      <div className="px-4 pt-3.5 pb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-pink-50">卡池</span>
          <span className="text-[11px] text-pink-200/50">
            {filteredCards.length}
          </span>
        </div>
        <GlassButton variant="primary" size="xs" onClick={addCard}>
          <Plus className="w-3.5 h-3.5" />
          新建
        </GlassButton>
      </div>

      {/* Minimal Search & Filters */}
      <div className="px-3.5 pb-3 space-y-2 border-b border-pink-200/10">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-pink-200/40" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索..."
            className="liquid-input w-full pl-8 pr-7 py-1.5 text-xs rounded-full"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-pink-200/50 hover:text-pink-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <select
            value={filterClassId}
            onChange={(e) => setFilterClassId(e.target.value)}
            className="liquid-input text-[11px] px-2.5 py-1 rounded-full cursor-pointer"
          >
            <option value="all">全部职业</option>
            {project.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={filterRarityId}
            onChange={(e) => setFilterRarityId(e.target.value)}
            className="liquid-input text-[11px] px-2.5 py-1 rounded-full cursor-pointer"
          >
            <option value="all">全部品质</option>
            {project.rarities.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        {allTags.length > 0 && (
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
            {allTags.map((tag) => {
              const active = filterTags.includes(tag);
              return (
                <button
                  key={tag}
                  onClick={() => toggleFilterTag(tag)}
                  className={`px-2 py-0.5 text-[11px] rounded-full shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-pink-500 text-white'
                      : 'bg-white/6 text-pink-100/65 hover:bg-pink-400/15 hover:text-pink-100'
                  }`}
                >
                  #{tag}
                </button>
              );
            })}
            {hasFilters && (
              <button
                onClick={clearFilters}
                className="px-2 py-0.5 text-[11px] text-rose-400 shrink-0 hover:underline cursor-pointer"
              >
                重置
              </button>
            )}
          </div>
        )}
      </div>

      {/* Airy Card List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        <AnimatePresence mode="popLayout">
          {filteredCards.map((card) => {
            const cls = classMap.get(card.classId);
            const rar = rarityMap.get(card.rarityId);
            const rarRgb = rar?.rgb ?? { r: 148, g: 163, b: 184 };
            const selected = card.id === selectedCardId;

            return (
              <motion.button
                key={card.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={IOS_SPRING}
                onClick={() => selectCard(card.id)}
                className={`w-full text-left px-3 py-2.5 rounded-2xl flex items-center justify-between gap-2 cursor-pointer transition-all ${
                  selected
                    ? 'bg-pink-400/18 shadow-[inset_0_0_0_1px_rgba(244,114,182,0.5)]'
                    : 'bg-white/[0.03] hover:bg-white/[0.07]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: rgbToCss(rarRgb),
                      boxShadow: `0 0 8px ${rgbToCss(rarRgb)}88`,
                    }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-pink-50 truncate">
                      {card.name || '未命名卡牌'}
                    </div>
                    <div className="text-[10px] text-pink-200/50 flex items-center gap-1.5 mt-0.5">
                      <span>{cls?.name ?? ''}</span>
                      {card.attack !== null && <span>攻 {card.attack}</span>}
                      {card.block !== null && <span>盾 {card.block}</span>}
                      {card.heal !== null && <span>疗 {card.heal}</span>}
                    </div>
                  </div>
                </div>

                <span className="w-6 h-6 rounded-full bg-pink-500/20 text-pink-200 text-[11px] font-semibold flex items-center justify-center shrink-0">
                  {card.cost}
                </span>
              </motion.button>
            );
          })}
        </AnimatePresence>

        {filteredCards.length === 0 && (
          <div className="py-12 text-center text-xs text-pink-200/45">
            没有匹配的卡牌
          </div>
        )}
      </div>
    </GlassPanel>
  );
};
