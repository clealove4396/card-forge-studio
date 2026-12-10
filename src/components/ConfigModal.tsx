import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, Trash2, X } from 'lucide-react';
import { useCardStore } from '../store/useCardStore';
import {
  clampByte,
  EffectCategory,
  hexToRgb,
  rgbToCss,
  rgbToHex,
} from '../types/card';
import { GlassButton, GlassPanel, IOS_SHEET, IOS_SPRING } from './LiquidGlass';

export type ConfigTab = 'rarities' | 'classes' | 'effects' | 'keywords' | 'forms';

interface ConfigModalProps {
  open: boolean;
  initialTab: ConfigTab;
  onClose: () => void;
}

const TABS: Array<{ id: ConfigTab; label: string }> = [
  { id: 'rarities', label: '品质 RGB' },
  { id: 'classes', label: '职业 / 类型' },
  { id: 'effects', label: '特殊效果词段' },
  { id: 'keywords', label: '关键词' },
  { id: 'forms', label: '形态 & 自定义字段' },
];

export const ConfigModal: React.FC<ConfigModalProps> = ({
  open,
  initialTab,
  onClose,
}) => {
  const [tab, setTab] = useState<ConfigTab>(initialTab);
  const {
    project,
    addRarity,
    updateRarity,
    deleteRarity,
    addClass,
    updateClass,
    deleteClass,
    addEffectTemplate,
    deleteEffectTemplate,
    addKeyword,
    updateKeyword,
    deleteKeyword,
    addForm,
    deleteForm,
    addCustomFieldDef,
    deleteCustomFieldDef,
  } = useCardStore();

  // Sync tab when modal opens with a specific tab
  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  // Local form states
  const [newRarName, setNewRarName] = useState('');
  const [newRarRgb, setNewRarRgb] = useState({ r: 244, g: 114, b: 182 });

  const [newClsName, setNewClsName] = useState('');
  const [newClsEmoji, setNewClsEmoji] = useState('⚡');
  const [newClsColor, setNewClsColor] = useState('#8b5cf6');

  const [newEffLabel, setNewEffLabel] = useState('');
  const [newEffTemplate, setNewEffTemplate] = useState('造成 {n} 点穿透伤害');
  const [newEffHasVal, setNewEffHasVal] = useState(true);
  const [newEffDefault, setNewEffDefault] = useState(5);
  const [newEffColor, setNewEffColor] = useState('#ec4899');
  const [newEffCategory, setNewEffCategory] = useState<EffectCategory>('special');
  const [newEffTag, setNewEffTag] = useState('');

  const [newKwName, setNewKwName] = useState('');
  const [newKwDesc, setNewKwDesc] = useState('');
  const [newKwColor, setNewKwColor] = useState('#38bdf8');

  const [newFormName, setNewFormName] = useState('');
  const [newFldName, setNewFldName] = useState('');
  const [newFldType, setNewFldType] = useState<'number' | 'text'>('number');

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-md"
          onClick={onClose}
        >
          <GlassPanel
            sheen={false}
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={IOS_SHEET}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[84vh] rounded-[30px] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-white/20 flex items-center justify-between">
              <h3 className="text-sm font-bold">自定义规则库与配置</h3>
              <button
                onClick={onClose}
                className="p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* iOS Segmented Control Tabs */}
            <div className="px-5 pt-3">
              <div className="inline-flex flex-wrap p-1 rounded-2xl bg-black/6 dark:bg-white/10 gap-1 w-full">
                {TABS.map((t) => {
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setTab(t.id)}
                      className={`relative flex-1 min-w-[92px] py-1.5 px-2 text-xs font-medium rounded-xl cursor-pointer transition-colors ${
                        active ? 'text-white' : 'text-pink-200/60 hover:text-pink-100'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="config-tab-pill"
                          transition={IOS_SPRING}
                          className="absolute inset-0 rounded-xl bg-pink-500/80 shadow-sm"
                        />
                      )}
                      <span className="relative z-10">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* 1. Rarities with RGB */}
              {tab === 'rarities' && (
                <>
                  <div className="space-y-2">
                    {project.rarities.map((r) => (
                      <div
                        key={r.id}
                        className="p-3 rounded-2xl bg-white/45 dark:bg-white/8 border border-white/25 flex flex-wrap items-center gap-2.5"
                      >
                        <input
                          type="color"
                          value={rgbToHex(r.rgb)}
                          onChange={(e) =>
                            updateRarity(r.id, { rgb: hexToRgb(e.target.value) })
                          }
                          className="w-8 h-8 rounded-xl cursor-pointer border-0 bg-transparent shrink-0"
                        />
                        <input
                          value={r.name}
                          onChange={(e) =>
                            updateRarity(r.id, { name: e.target.value })
                          }
                          className="liquid-input w-24 px-2.5 py-1 text-xs font-semibold rounded-xl"
                        />
                        <div className="flex items-center gap-1.5 text-[11px] font-mono">
                          {(['r', 'g', 'b'] as const).map((ch) => (
                            <label key={ch} className="flex items-center gap-0.5">
                              <span className="uppercase opacity-65">{ch}</span>
                              <input
                                type="number"
                                min={0}
                                max={255}
                                value={r.rgb[ch]}
                                onChange={(e) =>
                                  updateRarity(r.id, {
                                    rgb: {
                                      ...r.rgb,
                                      [ch]: clampByte(Number(e.target.value)),
                                    },
                                  })
                                }
                                className="liquid-input w-14 px-1.5 py-1 rounded-lg text-center"
                              />
                            </label>
                          ))}
                        </div>
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-mono ml-auto border border-white/30"
                          style={{ backgroundColor: rgbToCss(r.rgb), color: '#0f172a' }}
                        >
                          {rgbToHex(r.rgb)}
                        </span>
                        <button
                          disabled={project.rarities.length <= 1}
                          onClick={() => deleteRarity(r.id)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 disabled:opacity-25 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Add Rarity */}
                  <div className="p-3 rounded-2xl bg-pink-500/10 border border-pink-400/20 flex flex-wrap items-center gap-2">
                    <input
                      type="color"
                      value={rgbToHex(newRarRgb)}
                      onChange={(e) => setNewRarRgb(hexToRgb(e.target.value))}
                      className="w-8 h-8 rounded-xl cursor-pointer bg-transparent"
                    />
                    <input
                      value={newRarName}
                      onChange={(e) => setNewRarName(e.target.value)}
                      placeholder="新品质名称（如：彩/典藏）"
                      className="liquid-input flex-1 min-w-[140px] px-3 py-1.5 text-xs rounded-xl"
                    />
                    <GlassButton
                      variant="primary"
                      size="xs"
                      onClick={() => {
                        if (!newRarName.trim()) return;
                        addRarity({ name: newRarName.trim(), rgb: newRarRgb });
                        setNewRarName('');
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      新增品质
                    </GlassButton>
                  </div>
                </>
              )}

              {/* 2. Classes / Types */}
              {tab === 'classes' && (
                <>
                  <div className="space-y-2">
                    {project.classes.map((c) => (
                      <div
                        key={c.id}
                        className="p-2.5 rounded-2xl bg-white/45 dark:bg-white/8 border border-white/25 flex items-center gap-2"
                      >
                        <input
                          value={c.emoji}
                          onChange={(e) =>
                            updateClass(c.id, { emoji: e.target.value })
                          }
                          className="liquid-input w-11 px-1.5 py-1 text-center text-sm rounded-xl"
                        />
                        <input
                          type="color"
                          value={c.color}
                          onChange={(e) =>
                            updateClass(c.id, { color: e.target.value })
                          }
                          className="w-7 h-7 rounded-lg cursor-pointer bg-transparent"
                        />
                        <input
                          value={c.name}
                          onChange={(e) =>
                            updateClass(c.id, { name: e.target.value })
                          }
                          className="liquid-input flex-1 px-3 py-1 text-xs font-medium rounded-xl"
                        />
                        <button
                          disabled={project.classes.length <= 1}
                          onClick={() => deleteClass(c.id)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 disabled:opacity-25 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="p-3 rounded-2xl bg-pink-500/10 border border-pink-400/20 flex flex-wrap items-center gap-2">
                    <input
                      value={newClsEmoji}
                      onChange={(e) => setNewClsEmoji(e.target.value)}
                      className="liquid-input w-11 px-1.5 py-1.5 text-center rounded-xl"
                    />
                    <input
                      type="color"
                      value={newClsColor}
                      onChange={(e) => setNewClsColor(e.target.value)}
                      className="w-8 h-8 rounded-lg cursor-pointer bg-transparent"
                    />
                    <input
                      value={newClsName}
                      onChange={(e) => setNewClsName(e.target.value)}
                      placeholder="新职业/卡牌类型名称..."
                      className="liquid-input flex-1 min-w-[140px] px-3 py-1.5 text-xs rounded-xl"
                    />
                    <GlassButton
                      variant="primary"
                      size="xs"
                      onClick={() => {
                        if (!newClsName.trim()) return;
                        addClass({
                          name: newClsName.trim(),
                          emoji: newClsEmoji || '✦',
                          color: newClsColor,
                        });
                        setNewClsName('');
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      新增
                    </GlassButton>
                  </div>
                </>
              )}

              {/* 3. Custom Special Effect Templates */}
              {tab === 'effects' && (
                <>
                  <div className="p-3 rounded-2xl bg-pink-500/10 border border-pink-400/20 space-y-2">
                    <div className="text-xs font-semibold">
                      新增特殊效果词段（用 {'{n}'} 代表可调数值）
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <input
                        value={newEffLabel}
                        onChange={(e) => setNewEffLabel(e.target.value)}
                        placeholder="按钮简称（如：穿透）"
                        className="liquid-input px-2.5 py-1.5 text-xs rounded-xl"
                      />
                      <input
                        value={newEffTemplate}
                        onChange={(e) => setNewEffTemplate(e.target.value)}
                        placeholder="模板如：造成 {n} 点穿透伤害"
                        className="liquid-input sm:col-span-2 px-2.5 py-1.5 text-xs rounded-xl"
                      />
                      <input
                        value={newEffTag}
                        onChange={(e) => setNewEffTag(e.target.value)}
                        placeholder="自动附带Tag(可选)"
                        className="liquid-input px-2.5 py-1.5 text-xs rounded-xl"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newEffHasVal}
                          onChange={(e) => setNewEffHasVal(e.target.checked)}
                        />
                        带数值 {'{n}'}
                      </label>
                      {newEffHasVal && (
                        <label className="inline-flex items-center gap-1">
                          默认值
                          <input
                            type="number"
                            value={newEffDefault}
                            onChange={(e) =>
                              setNewEffDefault(Number(e.target.value) || 0)
                            }
                            className="liquid-input w-14 px-1.5 py-0.5 rounded-lg text-center"
                          />
                        </label>
                      )}
                      <select
                        value={newEffCategory}
                        onChange={(e) =>
                          setNewEffCategory(e.target.value as EffectCategory)
                        }
                        className="liquid-input px-2 py-1 rounded-lg text-xs"
                      >
                        <option value="offense">进攻</option>
                        <option value="defense">防御</option>
                        <option value="support">辅助</option>
                        <option value="special">特殊</option>
                      </select>
                      <input
                        type="color"
                        value={newEffColor}
                        onChange={(e) => setNewEffColor(e.target.value)}
                        className="w-7 h-7 rounded cursor-pointer bg-transparent"
                      />
                      <GlassButton
                        variant="primary"
                        size="xs"
                        className="ml-auto"
                        onClick={() => {
                          if (!newEffLabel.trim() || !newEffTemplate.trim()) return;
                          addEffectTemplate({
                            label: newEffLabel.trim(),
                            template: newEffTemplate.trim(),
                            hasValue: newEffHasVal,
                            defaultValue: newEffDefault,
                            color: newEffColor,
                            category: newEffCategory,
                            autoTag: newEffTag.trim() || undefined,
                          });
                          setNewEffLabel('');
                          setNewEffTag('');
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        添加到词段栏
                      </GlassButton>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {project.effectTemplates.map((t) => (
                      <div
                        key={t.id}
                        className="p-2.5 rounded-2xl bg-white/45 dark:bg-white/8 border border-white/25 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: t.color }}
                            />
                            <span className="text-xs font-semibold truncate">
                              {t.label}
                            </span>
                            {t.autoTag && (
                              <span className="text-[10px] px-1.5 rounded-full bg-black/8 dark:bg-white/10">
                                #{t.autoTag}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] opacity-65 truncate mt-0.5">
                            {t.template}
                          </div>
                        </div>
                        <button
                          onClick={() => deleteEffectTemplate(t.id)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* 4. Keywords */}
              {tab === 'keywords' && (
                <>
                  <div className="p-3 rounded-2xl bg-pink-500/10 border border-pink-400/20 flex flex-wrap gap-2">
                    <input
                      type="color"
                      value={newKwColor}
                      onChange={(e) => setNewKwColor(e.target.value)}
                      className="w-8 h-8 rounded-lg cursor-pointer bg-transparent"
                    />
                    <input
                      value={newKwName}
                      onChange={(e) => setNewKwName(e.target.value)}
                      placeholder="关键词名称（如：保留、易伤）"
                      className="liquid-input w-36 px-2.5 py-1.5 text-xs rounded-xl"
                    />
                    <input
                      value={newKwDesc}
                      onChange={(e) => setNewKwDesc(e.target.value)}
                      placeholder="关键词说明..."
                      className="liquid-input flex-1 min-w-[160px] px-2.5 py-1.5 text-xs rounded-xl"
                    />
                    <GlassButton
                      variant="primary"
                      size="xs"
                      onClick={() => {
                        if (!newKwName.trim()) return;
                        addKeyword({
                          name: newKwName.trim(),
                          description: newKwDesc.trim(),
                          color: newKwColor,
                        });
                        setNewKwName('');
                        setNewKwDesc('');
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      添加
                    </GlassButton>
                  </div>

                  <div className="space-y-2">
                    {project.keywords.map((kw) => (
                      <div
                        key={kw.id}
                        className="p-2.5 rounded-2xl bg-white/45 dark:bg-white/8 border border-white/25 flex items-center gap-2"
                      >
                        <input
                          type="color"
                          value={kw.color}
                          onChange={(e) =>
                            updateKeyword(kw.id, { color: e.target.value })
                          }
                          className="w-7 h-7 rounded cursor-pointer bg-transparent shrink-0"
                        />
                        <input
                          value={kw.name}
                          onChange={(e) =>
                            updateKeyword(kw.id, { name: e.target.value })
                          }
                          className="liquid-input w-28 px-2 py-1 text-xs font-semibold rounded-xl"
                        />
                        <input
                          value={kw.description}
                          onChange={(e) =>
                            updateKeyword(kw.id, { description: e.target.value })
                          }
                          className="liquid-input flex-1 px-2.5 py-1 text-xs rounded-xl"
                        />
                        <button
                          onClick={() => deleteKeyword(kw.id)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* 5. Forms & Custom Fields */}
              {tab === 'forms' && (
                <div className="space-y-5">
                  <div className="space-y-2">
                    <div className="text-xs font-semibold">
                      卡牌形态列表（对应兼容 JSON 的 forms）
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {project.forms.map((f) => (
                        <span
                          key={f}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs bg-violet-500/15 text-violet-700 dark:text-violet-200 font-medium"
                        >
                          {f}
                          {project.forms.length > 1 && (
                            <button
                              onClick={() => deleteForm(f)}
                              className="hover:text-rose-500 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={newFormName}
                        onChange={(e) => setNewFormName(e.target.value)}
                        placeholder="新增形态名称（如：觉醒、过载）..."
                        className="liquid-input flex-1 px-3 py-1.5 text-xs rounded-xl"
                      />
                      <GlassButton
                        variant="primary"
                        size="xs"
                        onClick={() => {
                          if (!newFormName.trim()) return;
                          addForm(newFormName.trim());
                          setNewFormName('');
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        添加形态
                      </GlassButton>
                    </div>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-white/20">
                    <div className="text-xs font-semibold">
                      自定义扩展字段（会同步出现在编辑面板与 MD / Excel 导表中）
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={newFldName}
                        onChange={(e) => setNewFldName(e.target.value)}
                        placeholder="字段名称（如：冷却回合、耐久度）"
                        className="liquid-input flex-1 px-3 py-1.5 text-xs rounded-xl"
                      />
                      <select
                        value={newFldType}
                        onChange={(e) =>
                          setNewFldType(e.target.value as 'number' | 'text')
                        }
                        className="liquid-input px-2.5 py-1.5 text-xs rounded-xl"
                      >
                        <option value="number">数值</option>
                        <option value="text">文本</option>
                      </select>
                      <GlassButton
                        variant="primary"
                        size="xs"
                        onClick={() => {
                          if (!newFldName.trim()) return;
                          addCustomFieldDef({
                            name: newFldName.trim(),
                            type: newFldType,
                            defaultValue: newFldType === 'number' ? 0 : '',
                            color: '#38bdf8',
                          });
                          setNewFldName('');
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        添加字段
                      </GlassButton>
                    </div>

                    <div className="space-y-1.5">
                      {project.customFieldDefs.map((fld) => (
                        <div
                          key={fld.id}
                          className="p-2 rounded-xl bg-white/40 dark:bg-white/8 flex items-center justify-between text-xs"
                        >
                          <span>
                            <strong>{fld.name}</strong>{' '}
                            <span className="opacity-60">
                              ({fld.type === 'number' ? '数值' : '文本'})
                            </span>
                          </span>
                          <button
                            onClick={() => deleteCustomFieldDef(fld.id)}
                            className="p-1 text-rose-500 hover:bg-rose-500/15 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                      {project.customFieldDefs.length === 0 && (
                        <p className="text-[11px] opacity-55">
                          暂无自定义扩展字段（费用/攻击/格挡/治疗已内置）
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </GlassPanel>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
