import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  Copy,
  ImagePlus,
  Move,
  Paintbrush,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useCardStore } from '../store/useCardStore';
import {
  CardElementId,
  CardItem,
  getCardDisplayArt,
  renderCardDescription,
  rgbToCss,
  SegmentSeparator,
} from '../types/card';
import { exportSingleCardPng } from '../utils/exporters';
import { GlassButton, GlassPanel, IOS_BOUNCY, IOS_SPRING } from './LiquidGlass';
import { SvgCardCanvas } from './SvgCardCanvas';
import { ArtSketchPad } from './ArtSketchPad';

interface CardEditorPanelProps {
  card: CardItem | null;
  onClose: () => void;
  onOpenConfig: (tab?: 'rarities' | 'classes' | 'effects' | 'keywords' | 'forms') => void;
}

const SEPARATOR_CYCLE: SegmentSeparator[] = ['，', '。', '；', ''];
const COND_PREFIX_CYCLE: Array<'如果' | '若' | '当'> = ['如果', '若', '当'];
const THEN_CYCLE: Array<'，则' | '时，' | '：'> = ['，则', '时，', '：'];

export const CardEditorPanel: React.FC<CardEditorPanelProps> = ({
  card,
  onClose,
  onOpenConfig,
}) => {
  const {
    project,
    updateCard,
    duplicateCard,
    deleteCard,
    appendEffectSegment,
    appendTextSegment,
    appendConditionSegment,
    updateSegment,
    removeSegment,
    addTagToCard,
    removeTagFromCard,
    setActiveVariant,
    addVariantToCard,
    removeVariantFromCard,
    updateVariantMeta,
    updateLayoutElement,
    resetLayout,
  } = useCardStore();

  const [tagInput, setTagInput] = useState('');
  const [layoutMode, setLayoutMode] = useState(false);
  const [sketchOpen, setSketchOpen] = useState(false);
  const [selectedEl, setSelectedEl] = useState<CardElementId | null>(null);
  const [snapshotting, setSnapshotting] = useState(false);
  const artInputRef = useRef<HTMLInputElement | null>(null);

  const templateMap = useMemo(
    () => new Map(project.effectTemplates.map((t) => [t.id, t])),
    [project.effectTemplates]
  );

  if (!card) return null;

  const rarity =
    project.rarities.find((r) => r.id === card.rarityId) ?? project.rarities[0];
  const rarRgb = rarity?.rgb ?? { r: 148, g: 163, b: 184 };

  const activeVariantIdx = card.activeVariantIndex ?? 0;
  const activeVariant = card.variants?.[activeVariantIdx] ?? null;
  const renderedDesc = renderCardDescription(card, project.effectTemplates);

  const saveCompressedArt = (jpegDataUrl: string) => {
    if (activeVariant && card.variants && card.variants.length > 1) {
      updateVariantMeta(card.id, activeVariantIdx, { art: jpegDataUrl });
    } else {
      updateCard(card.id, { artDataUrl: jpegDataUrl });
    }
  };

  const handleArtUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Compress uploaded image into lightweight JPEG Base64 (matching compatible JSON)
        const canvas = document.createElement('canvas');
        const maxW = 480;
        const maxH = 304;
        const scale = Math.min(1, Math.max(maxW / img.width, maxH / img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        saveCompressedArt(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleNum = (field: 'attack' | 'block' | 'heal', raw: string) => {
    if (raw.trim() === '') {
      updateCard(card.id, { [field]: null });
    } else {
      const num = Number(raw);
      if (Number.isFinite(num)) updateCard(card.id, { [field]: num });
    }
  };

  const cycleSep = (cur: SegmentSeparator): SegmentSeparator =>
    SEPARATOR_CYCLE[(SEPARATOR_CYCLE.indexOf(cur) + 1) % SEPARATOR_CYCLE.length];

  const unusedForms = project.forms.filter(
    (f) => !(card.variants ?? []).some((v) => v.label === f)
  );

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
      sheen={false}
      className="h-full rounded-[28px] flex flex-col overflow-hidden"
    >
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-pink-200/10 flex items-center justify-between gap-2">
        <input
          value={card.name}
          onChange={(e) => updateCard(card.id, { name: e.target.value })}
          placeholder="卡牌名称..."
          className="bg-transparent text-sm font-bold text-pink-50 outline-none flex-1 min-w-0 placeholder:text-pink-200/30"
        />
        <div className="flex items-center gap-1 shrink-0">
          <GlassButton
            size="xs"
            variant={layoutMode ? 'primary' : 'ghost'}
            onClick={() => {
              setLayoutMode((v) => !v);
              setSelectedEl(null);
            }}
            title="拖拽调整 SVG 卡面元素位置"
          >
            <Move className="w-3 h-3" />
            {layoutMode ? '返回编辑' : '排版'}
          </GlassButton>
          <GlassButton
            size="xs"
            variant="ghost"
            onClick={handleSinglePng}
            disabled={snapshotting}
            title="导出当前单卡 PNG"
          >
            <Camera className="w-3.5 h-3.5" />
          </GlassButton>
          <GlassButton
            size="xs"
            variant="ghost"
            onClick={() => duplicateCard(card.id)}
            title="复制卡牌"
          >
            <Copy className="w-3.5 h-3.5" />
          </GlassButton>
          <GlassButton
            size="xs"
            variant="ghost"
            onClick={() => deleteCard(card.id)}
            title="删除卡牌"
            className="hover:!text-rose-400"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </GlassButton>
          <GlassButton
            size="xs"
            variant="ghost"
            onClick={onClose}
            title="收起编辑面板"
          >
            <X className="w-4 h-4" />
          </GlassButton>
        </div>
      </div>

      {/* Mode 1: Draggable SVG Layout Editor */}
      {layoutMode ? (
        <div className="flex-1 overflow-y-auto p-4 flex flex-col items-center justify-center gap-3">
          <div className="w-full max-w-[300px] drop-shadow-[0_22px_36px_rgba(0,0,0,0.65)]">
            <SvgCardCanvas
              card={card}
              layout={project.layout}
              classes={project.classes}
              rarities={project.rarities}
              effectTemplates={project.effectTemplates}
              editableLayout
              selectedElementId={selectedEl}
              onSelectElement={setSelectedEl}
              onMoveElement={(id, x, y) => updateLayoutElement(id, { x, y })}
              className="w-full h-auto"
            />
          </div>
          <div className="w-full flex items-center justify-between px-3 py-2 rounded-2xl bg-white/[0.06] text-[11px] text-pink-200/75">
            <span>拖动卡面元素调整全局排版，改动实时保存</span>
            <button
              onClick={resetLayout}
              className="inline-flex items-center gap-1 text-pink-400 hover:text-pink-300 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              重置
            </button>
          </div>
        </div>
      ) : (
        /* Mode 2: Clean Card Content Editor */
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* 1. Core Attributes */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11px] text-pink-200/55">职业 / 类型</label>
              <select
                value={card.classId}
                onChange={(e) => updateCard(card.id, { classId: e.target.value })}
                className="liquid-input w-full px-2.5 py-1.5 text-xs rounded-xl cursor-pointer"
              >
                {project.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-pink-200/55 flex items-center justify-between">
                <span>品质</span>
                <button
                  onClick={() => onOpenConfig('rarities')}
                  className="text-[10px] text-pink-400 hover:underline cursor-pointer"
                >
                  RGB({rarRgb.r},{rarRgb.g},{rarRgb.b})
                </button>
              </label>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: rgbToCss(rarRgb) }}
                />
                <select
                  value={card.rarityId}
                  onChange={(e) => updateCard(card.id, { rarityId: e.target.value })}
                  className="liquid-input w-full px-2 py-1.5 text-xs rounded-xl cursor-pointer"
                >
                  {project.rarities.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Numeric Fields Row */}
          <div className="grid grid-cols-4 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] text-pink-200/55 block text-center">费用</label>
              <input
                type="number"
                value={card.cost}
                onChange={(e) =>
                  updateCard(card.id, { cost: Number(e.target.value) || 0 })
                }
                className="liquid-input w-full px-2 py-1.5 text-xs font-semibold rounded-xl text-center"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-pink-200/55 block text-center">攻击</label>
              <input
                type="number"
                placeholder="-"
                value={card.attack ?? ''}
                onChange={(e) => handleNum('attack', e.target.value)}
                className="liquid-input w-full px-2 py-1.5 text-xs font-semibold rounded-xl text-center"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-pink-200/55 block text-center">格挡</label>
              <input
                type="number"
                placeholder="-"
                value={card.block ?? ''}
                onChange={(e) => handleNum('block', e.target.value)}
                className="liquid-input w-full px-2 py-1.5 text-xs font-semibold rounded-xl text-center"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-pink-200/55 block text-center">治疗</label>
              <input
                type="number"
                placeholder="-"
                value={card.heal ?? ''}
                onChange={(e) => handleNum('heal', e.target.value)}
                className="liquid-input w-full px-2 py-1.5 text-xs font-semibold rounded-xl text-center"
              />
            </div>
          </div>

          {project.customFieldDefs.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {project.customFieldDefs.map((fld) => (
                <div key={fld.id} className="space-y-1">
                  <label className="text-[11px] text-pink-200/55 block truncate">
                    {fld.name}
                  </label>
                  <input
                    type={fld.type === 'number' ? 'number' : 'text'}
                    value={card.customFields[fld.id] ?? fld.defaultValue}
                    onChange={(e) =>
                      updateCard(card.id, {
                        customFields: {
                          ...card.customFields,
                          [fld.id]:
                            fld.type === 'number'
                              ? Number(e.target.value)
                              : e.target.value,
                        },
                      })
                    }
                    className="liquid-input w-full px-2.5 py-1.5 text-xs rounded-xl"
                  />
                </div>
              ))}
            </div>
          )}

          {/* 2. Forms & Art Row */}
          <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
            <div className="flex items-center flex-wrap gap-1">
              {card.variants && card.variants.length > 0 && (
                <div className="inline-flex items-center p-0.5 rounded-full bg-white/[0.06] gap-0.5">
                  {card.variants.map((v, idx) => {
                    const active = idx === activeVariantIdx;
                    return (
                      <div key={`${v.label}-${idx}`} className="relative flex items-center">
                        <button
                          onClick={() => setActiveVariant(card.id, idx)}
                          className={`relative z-10 px-2.5 py-1 text-[11px] rounded-full cursor-pointer transition-colors ${
                            active ? 'text-white font-medium' : 'text-pink-200/55 hover:text-pink-100'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId={`var-pill-${card.id}`}
                              transition={IOS_SPRING}
                              className="absolute inset-0 -z-10 rounded-full bg-pink-500/80 shadow-sm"
                            />
                          )}
                          {v.label}
                        </button>
                        {card.variants && card.variants.length > 1 && active && (
                          <button
                            onClick={() => removeVariantFromCard(card.id, idx)}
                            className="relative z-10 -ml-1.5 mr-1 p-0.5 text-pink-100/80 hover:text-white cursor-pointer"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {unusedForms.map((formName) => (
                <button
                  key={formName}
                  onClick={() => addVariantToCard(card.id, formName)}
                  className="px-2 py-1 text-[11px] rounded-full bg-white/[0.05] hover:bg-pink-400/18 text-pink-200/60 hover:text-pink-100 cursor-pointer"
                >
                  + {formName}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setSketchOpen((v) => !v)}
                className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full cursor-pointer transition-colors ${
                  sketchOpen
                    ? 'bg-pink-500 text-white'
                    : 'bg-pink-400/15 text-pink-200 hover:bg-pink-400/25'
                }`}
              >
                <Paintbrush className="w-3 h-3" />
                画板
              </button>
              <input
                ref={artInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleArtUpload}
              />
              <button
                onClick={() => artInputRef.current?.click()}
                className="inline-flex items-center gap-1 text-[11px] text-pink-300/80 hover:text-pink-200 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                {getCardDisplayArt(card) ? '换图' : '插图'}
              </button>
              {getCardDisplayArt(card) && (
                <button
                  onClick={() => {
                    if (activeVariant && card.variants && card.variants.length > 1) {
                      updateVariantMeta(card.id, activeVariantIdx, { art: '' });
                    } else {
                      updateCard(card.id, { artDataUrl: undefined });
                    }
                  }}
                  className="text-[11px] text-pink-200/40 hover:text-rose-400 cursor-pointer"
                >
                  清除
                </button>
              )}
            </div>
          </div>

          {/* Built-in Sketch Pad (draws & saves as compressed JPEG Base64) */}
          {sketchOpen && (
            <ArtSketchPad
              key={`${card.id}-${activeVariantIdx}`}
              initialDataUrl={getCardDisplayArt(card)}
              onChange={saveCompressedArt}
              onClose={() => setSketchOpen(false)}
            />
          )}

          {/* 3. Effect Segments */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-pink-200/70">效果词段</span>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  onClick={() => appendConditionSegment(card.id, '')}
                  className="px-2 py-0.5 rounded-full bg-amber-400/18 text-amber-200 hover:bg-amber-400/28 font-medium cursor-pointer transition-colors"
                  title="添加条件判断：如果 [条件]，则 + 后续词条"
                >
                  + 如果 (IF)
                </button>
                <button
                  onClick={() => appendTextSegment(card.id, '')}
                  className="text-pink-300/80 hover:text-pink-200 cursor-pointer"
                >
                  + 文本
                </button>
                <button
                  onClick={() => onOpenConfig('effects')}
                  className="text-pink-300/80 hover:text-pink-200 cursor-pointer"
                >
                  + 新增效果
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {project.effectTemplates.map((tpl) => (
                <motion.button
                  key={tpl.id}
                  whileTap={{ scale: 0.94 }}
                  transition={IOS_BOUNCY}
                  onClick={() => appendEffectSegment(card.id, tpl)}
                  className="px-2.5 py-1 text-[11px] rounded-full bg-pink-400/12 hover:bg-pink-400/24 text-pink-100 border border-pink-300/15 cursor-pointer transition-colors"
                >
                  + {tpl.label}
                </motion.button>
              ))}
            </div>

            <div className="p-2.5 rounded-2xl bg-black/25 border border-pink-200/10 min-h-[64px] flex flex-wrap items-center gap-1.5 content-start">
              <AnimatePresence mode="popLayout">
                {card.segments.map((seg) => {
                  const tpl = seg.templateId
                    ? templateMap.get(seg.templateId)
                    : undefined;

                  return (
                    <motion.div
                      key={seg.id}
                      layout
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={IOS_SPRING}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs max-w-full ${
                        seg.kind === 'condition'
                          ? 'bg-amber-400/16 border border-amber-300/35 text-amber-100'
                          : 'bg-white/[0.08] border border-pink-200/15 text-pink-50'
                      }`}
                    >
                      {seg.kind === 'condition' ? (
                        <>
                          <button
                            onClick={() => {
                              const cur = seg.conditionPrefix ?? '如果';
                              const next =
                                COND_PREFIX_CYCLE[
                                  (COND_PREFIX_CYCLE.indexOf(cur) + 1) %
                                    COND_PREFIX_CYCLE.length
                                ];
                              updateSegment(card.id, seg.id, { conditionPrefix: next });
                            }}
                            className="font-bold text-amber-300 hover:text-white cursor-pointer"
                            title="点击切换：如果 / 若 / 当"
                          >
                            {seg.conditionPrefix ?? '如果'}
                          </button>
                          <input
                            value={seg.conditionText ?? ''}
                            onChange={(e) =>
                              updateSegment(card.id, seg.id, {
                                conditionText: e.target.value,
                              })
                            }
                            placeholder="输入判断条件..."
                            className="bg-black/25 px-2 py-0.5 rounded-full outline-none text-xs text-amber-50 placeholder:text-amber-200/40 min-w-[96px] max-w-[180px] focus:ring-1 focus:ring-amber-300/60"
                          />
                          <button
                            onClick={() => {
                              const cur = seg.thenKeyword ?? '，则';
                              const next =
                                THEN_CYCLE[
                                  (THEN_CYCLE.indexOf(cur) + 1) % THEN_CYCLE.length
                                ];
                              updateSegment(card.id, seg.id, { thenKeyword: next });
                            }}
                            className="font-bold text-amber-300 hover:text-white cursor-pointer"
                            title="点击切换：，则 / 时， / ："
                          >
                            {seg.thenKeyword ?? '，则'}
                          </button>
                        </>
                      ) : seg.kind === 'effect' && tpl ? (
                        tpl.hasValue ? (
                          <span className="inline-flex items-center gap-1">
                            <span>{tpl.template.split('{n}')[0]}</span>
                            <input
                              type="number"
                              value={seg.value ?? tpl.defaultValue}
                              onChange={(e) =>
                                updateSegment(card.id, seg.id, {
                                  value: Number(e.target.value),
                                })
                              }
                              className="w-10 px-1 bg-pink-500/25 text-pink-100 font-bold text-center rounded-md outline-none focus:ring-1 focus:ring-pink-400"
                            />
                            <span>{tpl.template.split('{n}')[1] ?? ''}</span>
                          </span>
                        ) : (
                          <span>{tpl.template}</span>
                        )
                      ) : (
                        <input
                          value={seg.text ?? ''}
                          onChange={(e) =>
                            updateSegment(card.id, seg.id, { text: e.target.value })
                          }
                          placeholder="输入文本..."
                          className="bg-transparent outline-none text-xs text-pink-50 min-w-[110px] max-w-[220px]"
                        />
                      )}

                      {seg.kind !== 'condition' && (
                        <button
                          onClick={() =>
                            updateSegment(card.id, seg.id, {
                              separator: cycleSep(seg.separator),
                            })
                          }
                          className="px-0.5 text-[11px] font-bold text-pink-300 hover:text-white cursor-pointer"
                          title="点击切换标点"
                        >
                          {seg.separator || '·'}
                        </button>
                      )}

                      <button
                        onClick={() => removeSegment(card.id, seg.id)}
                        className="text-pink-200/45 hover:text-rose-400 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {card.segments.length === 0 && (
                <span className="text-[11px] text-pink-200/35 px-1">
                  点击上方效果词段或条件按钮组合描述
                </span>
              )}
            </div>

            {renderedDesc && (
              <div className="px-3 py-2 rounded-2xl bg-pink-500/[0.06] text-xs text-pink-100/85 leading-relaxed whitespace-pre-wrap">
                {renderedDesc}
              </div>
            )}
          </div>

          {/* 3.5. Quick Keywords Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-pink-200/70">关键词</span>
              <button
                onClick={() => onOpenConfig('keywords')}
                className="text-[11px] text-pink-300/80 hover:text-pink-200 cursor-pointer"
              >
                + 新增 / 管理关键词
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {project.keywords.map((kw) => (
                <motion.button
                  key={kw.id}
                  whileTap={{ scale: 0.94 }}
                  transition={IOS_BOUNCY}
                  onClick={() => {
                    appendTextSegment(card.id, kw.name);
                    addTagToCard(card.id, kw.name);
                  }}
                  title={kw.description || kw.name}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-[var(--cf-border)] cursor-pointer transition-colors"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: kw.color }}
                  />
                  <span>{kw.name}</span>
                </motion.button>
              ))}
              {project.keywords.length === 0 && (
                <button
                  onClick={() => onOpenConfig('keywords')}
                  className="text-[11px] opacity-55 hover:opacity-100 cursor-pointer"
                >
                  点击添加自定义关键词
                </button>
              )}
            </div>
          </div>

          {/* 4. Tags */}
          <div className="flex items-center flex-wrap gap-1.5 pt-1">
            {card.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] bg-pink-400/15 text-pink-200"
              >
                #{tag}
                <button
                  onClick={() => removeTagFromCard(card.id, tag)}
                  className="text-pink-200/50 hover:text-white cursor-pointer"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (tagInput.trim()) {
                  addTagToCard(card.id, tagInput);
                  setTagInput('');
                }
              }}
            >
              <input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="+ Tag 回车"
                className="bg-transparent text-xs text-pink-100 placeholder:text-pink-200/35 outline-none px-1.5 py-0.5 w-28"
              />
            </form>
          </div>
        </div>
      )}
    </GlassPanel>
  );
};
