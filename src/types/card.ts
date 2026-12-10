export interface RGBColor {
  r: number;
  g: number;
  b: number;
}

export interface RarityDef {
  id: string;
  name: string;
  rgb: RGBColor;
}

export interface ClassDef {
  id: string;
  name: string;
  color: string;
  emoji: string;
}

export interface KeywordDef {
  id: string;
  name: string;
  description: string;
  color: string;
}

export type EffectCategory = 'offense' | 'defense' | 'support' | 'special';

export interface EffectTemplate {
  id: string;
  label: string;
  /** Use {n} as placeholder for numeric value, e.g. "造成 {n} 点伤害" */
  template: string;
  hasValue: boolean;
  defaultValue: number;
  color: string;
  category: EffectCategory;
  linkedField?: 'attack' | 'block' | 'heal';
  autoTag?: string;
}

export type SegmentSeparator = '，' | '。' | '；' | ' ' | '';

export interface EffectSegment {
  id: string;
  kind: 'effect' | 'text' | 'condition';
  templateId?: string;
  value?: number;
  text?: string;
  conditionPrefix?: '如果' | '若' | '当';
  conditionText?: string;
  thenKeyword?: '，则' | '时，' | '：';
  separator: SegmentSeparator;
}

export interface CustomFieldDef {
  id: string;
  name: string;
  type: 'number' | 'text';
  defaultValue: string | number;
  color: string;
}

/** Multi-form variant (compatible with external forms/variants JSON) */
export interface CardVariant {
  label: string;
  text: string;
  textColor?: string;
  art?: string;
  segments?: EffectSegment[];
}

export interface CardItem {
  id: string;
  name: string;
  nameColor?: string;
  cost: number;
  attack: number | null;
  block: number | null;
  heal: number | null;
  classId: string;
  rarityId: string;
  tags: string[];
  segments: EffectSegment[];
  /** Optional multi-form variants (e.g. 标准 / 强化) */
  variants?: CardVariant[];
  /** Active variant index (compatible with `cur`) */
  activeVariantIndex?: number;
  customFields: Record<string, string | number>;
  artDataUrl?: string;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export type CardElementId =
  | 'cost'
  | 'name'
  | 'art'
  | 'rarity'
  | 'classBadge'
  | 'attack'
  | 'block'
  | 'heal'
  | 'description'
  | 'tags';

export interface CardElementLayout {
  id: CardElementId;
  label: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  fontSize?: number;
  visible: boolean;
}

export type CardLayoutMap = Record<CardElementId, CardElementLayout>;

export interface ProjectData {
  version: number;
  projectName: string;
  forms: string[];
  cards: CardItem[];
  classes: ClassDef[];
  rarities: RarityDef[];
  keywords: KeywordDef[];
  effectTemplates: EffectTemplate[];
  customFieldDefs: CustomFieldDef[];
  layout: CardLayoutMap;
  updatedAt: number;
}

export function clampByte(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function rgbToCss(rgb: RGBColor): string {
  return `rgb(${clampByte(rgb.r)}, ${clampByte(rgb.g)}, ${clampByte(rgb.b)})`;
}

export function rgbaToCss(rgb: RGBColor, alpha: number): string {
  return `rgba(${clampByte(rgb.r)}, ${clampByte(rgb.g)}, ${clampByte(rgb.b)}, ${alpha})`;
}

export function rgbToHex(rgb: RGBColor): string {
  const toHex = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`.toUpperCase();
}

export function hexToRgb(hex: string): RGBColor {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16) || 0,
      g: parseInt(clean[1] + clean[1], 16) || 0,
      b: parseInt(clean[2] + clean[2], 16) || 0,
    };
  }
  return {
    r: parseInt(clean.slice(0, 2), 16) || 0,
    g: parseInt(clean.slice(2, 4), 16) || 0,
    b: parseInt(clean.slice(4, 6), 16) || 0,
  };
}

export function renderSegmentsText(
  segments: EffectSegment[],
  templates: EffectTemplate[]
): string {
  const tplMap = new Map(templates.map((t) => [t.id, t]));
  return segments
    .map((seg, idx) => {
      let body = '';
      if (seg.kind === 'condition') {
        const prefix = seg.conditionPrefix ?? '如果';
        const cond = (seg.conditionText ?? '').trim();
        const thenKw = seg.thenKeyword ?? '，则';
        if (!cond) return '';
        return `${prefix}${cond}${thenKw}`;
      } else if (seg.kind === 'text') {
        body = seg.text ?? '';
      } else {
        const tpl = seg.templateId ? tplMap.get(seg.templateId) : undefined;
        if (!tpl) return '';
        if (tpl.hasValue) {
          const val = seg.value ?? tpl.defaultValue;
          body = tpl.template.replace(/\{n\}/g, String(val));
        } else {
          body = tpl.template;
        }
      }
      if (!body) return '';
      const isLast = idx === segments.length - 1;
      const sep = seg.separator ?? (isLast ? '。' : '，');
      return `${body}${sep}`;
    })
    .filter(Boolean)
    .join('');
}

export function getActiveVariant(card: CardItem): CardVariant | null {
  if (!card.variants || card.variants.length === 0) return null;
  const idx = Math.max(
    0,
    Math.min(card.activeVariantIndex ?? 0, card.variants.length - 1)
  );
  return card.variants[idx] ?? null;
}

export function getCardDisplayArt(card: CardItem): string | undefined {
  const activeVar = getActiveVariant(card);
  if (activeVar?.art) return activeVar.art;
  return card.artDataUrl || undefined;
}

export function renderCardDescription(
  card: CardItem,
  templates: EffectTemplate[]
): string {
  const activeVar = getActiveVariant(card);
  if (activeVar) {
    if (activeVar.segments && activeVar.segments.length > 0) {
      return renderSegmentsText(activeVar.segments, templates);
    }
    return activeVar.text ?? '';
  }
  return renderSegmentsText(card.segments, templates);
}
