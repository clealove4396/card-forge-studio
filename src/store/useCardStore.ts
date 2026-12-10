import { create } from 'zustand';
import { createInitialProject, DEFAULT_LAYOUT } from '../data/defaults';
import { loadProjectFromDB, saveProjectToDB } from '../db/storage';
import {
  CardElementId,
  CardElementLayout,
  CardItem,
  CardVariant,
  ClassDef,
  CustomFieldDef,
  EffectSegment,
  EffectTemplate,
  KeywordDef,
  ProjectData,
  RarityDef,
  renderSegmentsText,
} from '../types/card';
import {
  convertLegacyToProject,
  isLegacyProjectJson,
} from '../utils/legacyCompat';

export type SaveStatus = 'loading' | 'saving' | 'saved' | 'error';
export type SortBy =
  | 'updated'
  | 'cost-asc'
  | 'cost-desc'
  | 'attack-desc'
  | 'rarity'
  | 'name';
export type ThemeId = 'rose' | 'aurora' | 'violet' | 'amber' | 'frost';
export type ViewMode = 'grid' | 'list';
export type GridCols = 'auto' | 3 | 4 | 5 | 6;

const THEME_STORAGE_KEY = 'cardforge_theme_v1';
function loadInitialTheme(): ThemeId {
  try {
    const v = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (v === 'rose' || v === 'aurora' || v === 'violet' || v === 'amber' || v === 'frost') {
      return v;
    }
  } catch {
    // ignore
  }
  return 'rose';
}

interface CardForgeState {
  project: ProjectData;
  hydrated: boolean;
  saveStatus: SaveStatus;
  lastSavedAt: number | null;
  selectedCardId: string | null;
  theme: ThemeId;
  viewMode: ViewMode;
  gridCols: GridCols;

  // Local disk file handle (optional File System Access API real-time mirror)
  diskFileHandle: FileSystemFileHandle | null;
  diskFileName: string | null;

  // Filters
  searchQuery: string;
  filterClassId: string;
  filterRarityId: string;
  filterTags: string[];
  tagFilterMode: 'AND' | 'OR';
  sortBy: SortBy;

  // Undo / Redo
  past: ProjectData[];
  future: ProjectData[];

  // Lifecycle
  hydrate: () => Promise<void>;
  setTheme: (theme: ThemeId) => void;
  setViewMode: (mode: ViewMode) => void;
  setGridCols: (cols: GridCols) => void;
  setProjectName: (name: string) => void;
  bindDiskFile: () => Promise<boolean>;
  unbindDiskFile: () => void;
  importProjectJson: (raw: unknown) => { mode: 'native' | 'legacy'; count: number };
  resetDemoProject: () => void;

  // Undo / Redo
  undo: () => void;
  redo: () => void;

  // Filters
  setSearchQuery: (q: string) => void;
  setFilterClassId: (id: string) => void;
  setFilterRarityId: (id: string) => void;
  toggleFilterTag: (tag: string) => void;
  clearFilters: () => void;
  setTagFilterMode: (mode: 'AND' | 'OR') => void;
  setSortBy: (sort: SortBy) => void;

  // Cards
  selectCard: (id: string | null) => void;
  addCard: () => string;
  duplicateCard: (id: string) => string | null;
  deleteCard: (id: string) => void;
  updateCard: (id: string, patch: Partial<CardItem>) => void;
  appendEffectSegment: (cardId: string, template: EffectTemplate) => void;
  appendTextSegment: (cardId: string, text?: string) => void;
  appendConditionSegment: (cardId: string, conditionText?: string) => void;
  updateSegment: (
    cardId: string,
    segmentId: string,
    patch: Partial<EffectSegment>
  ) => void;
  removeSegment: (cardId: string, segmentId: string) => void;
  moveSegment: (cardId: string, fromIdx: number, toIdx: number) => void;
  addTagToCard: (cardId: string, tag: string) => void;
  removeTagFromCard: (cardId: string, tag: string) => void;

  // Forms & Variants
  addForm: (name: string) => void;
  deleteForm: (name: string) => void;
  setActiveVariant: (cardId: string, index: number) => void;
  addVariantToCard: (cardId: string, label: string) => void;
  removeVariantFromCard: (cardId: string, index: number) => void;
  updateVariantMeta: (
    cardId: string,
    index: number,
    patch: Partial<CardVariant>
  ) => void;

  // Config CRUD
  addClass: (c: Omit<ClassDef, 'id'>) => void;
  updateClass: (id: string, patch: Partial<ClassDef>) => void;
  deleteClass: (id: string) => void;

  addRarity: (r: Omit<RarityDef, 'id'>) => void;
  updateRarity: (id: string, patch: Partial<RarityDef>) => void;
  deleteRarity: (id: string) => void;

  addKeyword: (k: Omit<KeywordDef, 'id'>) => void;
  updateKeyword: (id: string, patch: Partial<KeywordDef>) => void;
  deleteKeyword: (id: string) => void;

  addEffectTemplate: (t: Omit<EffectTemplate, 'id'>) => void;
  updateEffectTemplate: (id: string, patch: Partial<EffectTemplate>) => void;
  deleteEffectTemplate: (id: string) => void;

  addCustomFieldDef: (f: Omit<CustomFieldDef, 'id'>) => void;
  deleteCustomFieldDef: (id: string) => void;

  // Layout
  updateLayoutElement: (
    id: CardElementId,
    patch: Partial<CardElementLayout>
  ) => void;
  resetLayout: () => void;
}

const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

let saveTimer: ReturnType<typeof setTimeout> | null = null;

function schedulePersist(
  get: () => CardForgeState,
  set: (partial: Partial<CardForgeState>) => void
) {
  set({ saveStatus: 'saving' });
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const { project, diskFileHandle } = get();
    try {
      const savedAt = await saveProjectToDB(project);
      if (diskFileHandle) {
        try {
          const writable = await diskFileHandle.createWritable();
          await writable.write(JSON.stringify(project, null, 2));
          await writable.close();
        } catch (diskErr) {
          console.warn('[CardForge] Disk mirror write failed:', diskErr);
        }
      }
      set({ saveStatus: 'saved', lastSavedAt: savedAt });
    } catch (err) {
      console.error('[CardForge] Persist error:', err);
      set({ saveStatus: 'error' });
    }
  }, 150);
}

/** Sync active variant's segments/text whenever segments are edited */
function syncCardSegments(
  card: CardItem,
  nextSegments: EffectSegment[],
  templates: EffectTemplate[]
): CardItem {
  if (!card.variants || card.variants.length === 0) {
    return { ...card, segments: nextSegments, updatedAt: Date.now() };
  }
  const idx = Math.max(
    0,
    Math.min(card.activeVariantIndex ?? 0, card.variants.length - 1)
  );
  const rendered = renderSegmentsText(nextSegments, templates);
  const nextVariants = card.variants.map((v, i) =>
    i === idx ? { ...v, segments: nextSegments, text: rendered } : v
  );
  return {
    ...card,
    segments: nextSegments,
    variants: nextVariants,
    updatedAt: Date.now(),
  };
}

const initial = createInitialProject();

export const useCardStore = create<CardForgeState>((set, get) => {
  const mutateProject = (
    updater: (prev: ProjectData) => ProjectData,
    recordHistory = true
  ) => {
    const state = get();
    const prev = state.project;
    const next = { ...updater(prev), updatedAt: Date.now() };
    const past = recordHistory ? [...state.past.slice(-39), prev] : state.past;
    set({
      project: next,
      past,
      future: recordHistory ? [] : state.future,
    });
    schedulePersist(get, set);
  };

  return {
    project: initial,
    hydrated: false,
    saveStatus: 'loading',
    lastSavedAt: null,
    selectedCardId: initial.cards[0]?.id ?? null,
    theme: loadInitialTheme(),
    viewMode: 'grid',
    gridCols: 'auto',
    diskFileHandle: null,
    diskFileName: null,

    searchQuery: '',
    filterClassId: 'all',
    filterRarityId: 'all',
    filterTags: [],
    tagFilterMode: 'AND',
    sortBy: 'updated',

    past: [],
    future: [],

    hydrate: async () => {
      const saved = await loadProjectFromDB();
      if (saved && saved.cards) {
        const mergedLayout = { ...structuredClone(DEFAULT_LAYOUT), ...saved.layout };
        const mergedProject: ProjectData = {
          ...createInitialProject(),
          ...saved,
          forms: saved.forms?.length ? saved.forms : ['标准', '强化'],
          layout: mergedLayout,
          customFieldDefs: saved.customFieldDefs ?? [],
        };
        set({
          project: mergedProject,
          hydrated: true,
          saveStatus: 'saved',
          lastSavedAt: mergedProject.updatedAt,
          selectedCardId: mergedProject.cards[0]?.id ?? null,
        });
      } else {
        const fresh = createInitialProject();
        const savedAt = await saveProjectToDB(fresh);
        set({
          project: fresh,
          hydrated: true,
          saveStatus: 'saved',
          lastSavedAt: savedAt,
          selectedCardId: fresh.cards[0]?.id ?? null,
        });
      }
    },

    setTheme: (theme) => {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch {
        // ignore
      }
      set({ theme });
    },

    setViewMode: (viewMode) => set({ viewMode }),
    setGridCols: (gridCols) => set({ gridCols }),

    setProjectName: (projectName) =>
      mutateProject((p) => ({ ...p, projectName })),

    bindDiskFile: async () => {
      const picker = (window as unknown as {
        showSaveFilePicker?: (opts: unknown) => Promise<FileSystemFileHandle>;
      }).showSaveFilePicker;
      if (!picker) return false;
      try {
        const handle = await picker({
          suggestedName: `${get().project.projectName || 'card-forge'}.json`,
          types: [
            {
              description: 'CardForge JSON Project',
              accept: { 'application/json': ['.json'] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(JSON.stringify(get().project, null, 2));
        await writable.close();
        set({
          diskFileHandle: handle,
          diskFileName: handle.name,
          saveStatus: 'saved',
          lastSavedAt: Date.now(),
        });
        return true;
      } catch {
        return false;
      }
    },

    unbindDiskFile: () => set({ diskFileHandle: null, diskFileName: null }),

    importProjectJson: (raw) => {
      if (isLegacyProjectJson(raw)) {
        const converted = convertLegacyToProject(raw, get().project);
        mutateProject(() => converted);
        set({
          selectedCardId: converted.cards[0]?.id ?? null,
          searchQuery: '',
          filterClassId: 'all',
          filterRarityId: 'all',
          filterTags: [],
        });
        return { mode: 'legacy', count: converted.cards.length };
      }

      const data = raw as Partial<ProjectData>;
      const mergedLayout = { ...structuredClone(DEFAULT_LAYOUT), ...(data.layout ?? {}) };
      const normalized: ProjectData = {
        ...createInitialProject(),
        ...data,
        forms: data.forms?.length ? data.forms : ['标准', '强化'],
        layout: mergedLayout,
        customFieldDefs: data.customFieldDefs ?? [],
        cards: Array.isArray(data.cards) ? data.cards : [],
      };
      mutateProject(() => normalized);
      set({
        selectedCardId: normalized.cards[0]?.id ?? null,
        searchQuery: '',
        filterClassId: 'all',
        filterRarityId: 'all',
        filterTags: [],
      });
      return { mode: 'native', count: normalized.cards.length };
    },

    resetDemoProject: () => {
      const fresh = createInitialProject();
      mutateProject(() => fresh);
      set({ selectedCardId: fresh.cards[0]?.id ?? null });
    },

    undo: () => {
      const { past, project, future } = get();
      if (past.length === 0) return;
      const previous = past[past.length - 1];
      set({
        project: previous,
        past: past.slice(0, -1),
        future: [project, ...future.slice(0, 39)],
      });
      schedulePersist(get, set);
    },

    redo: () => {
      const { past, project, future } = get();
      if (future.length === 0) return;
      const next = future[0];
      set({
        project: next,
        past: [...past, project],
        future: future.slice(1),
      });
      schedulePersist(get, set);
    },

    setSearchQuery: (searchQuery) => set({ searchQuery }),
    setFilterClassId: (filterClassId) => set({ filterClassId }),
    setFilterRarityId: (filterRarityId) => set({ filterRarityId }),
    toggleFilterTag: (tag) =>
      set((s) => ({
        filterTags: s.filterTags.includes(tag)
          ? s.filterTags.filter((t) => t !== tag)
          : [...s.filterTags, tag],
      })),
    clearFilters: () =>
      set({
        searchQuery: '',
        filterClassId: 'all',
        filterRarityId: 'all',
        filterTags: [],
      }),
    setTagFilterMode: (tagFilterMode) => set({ tagFilterMode }),
    setSortBy: (sortBy) => set({ sortBy }),

    selectCard: (selectedCardId) => set({ selectedCardId }),

    addCard: () => {
      const id = uid('card');
      const now = Date.now();
      const { project } = get();
      const newCard: CardItem = {
        id,
        name: '未命名卡牌',
        cost: 1,
        attack: null,
        block: null,
        heal: null,
        classId: project.classes[0]?.id ?? 'neutral',
        rarityId: project.rarities[0]?.id ?? 'common',
        tags: [],
        segments: [],
        customFields: Object.fromEntries(
          project.customFieldDefs.map((f) => [f.id, f.defaultValue])
        ),
        createdAt: now,
        updatedAt: now,
      };
      mutateProject((p) => ({
        ...p,
        cards: [newCard, ...p.cards],
      }));
      set({ selectedCardId: id });
      return id;
    },

    duplicateCard: (id) => {
      const source = get().project.cards.find((c) => c.id === id);
      if (!source) return null;
      const newId = uid('card');
      const now = Date.now();
      const copy: CardItem = {
        ...structuredClone(source),
        id: newId,
        name: `${source.name} 副本`,
        createdAt: now,
        updatedAt: now,
      };
      mutateProject((p) => ({
        ...p,
        cards: [copy, ...p.cards],
      }));
      set({ selectedCardId: newId });
      return newId;
    },

    deleteCard: (id) => {
      mutateProject((p) => ({
        ...p,
        cards: p.cards.filter((c) => c.id !== id),
      }));
      const remaining = get().project.cards;
      if (get().selectedCardId === id) {
        set({ selectedCardId: remaining[0]?.id ?? null });
      }
    },

    updateCard: (id, patch) => {
      mutateProject((p) => ({
        ...p,
        cards: p.cards.map((c) =>
          c.id === id ? { ...c, ...patch, updatedAt: Date.now() } : c
        ),
      }));
    },

    appendEffectSegment: (cardId, template) => {
      mutateProject((p) => ({
        ...p,
        cards: p.cards.map((c) => {
          if (c.id !== cardId) return c;
          let val = template.defaultValue;
          const fieldPatch: Partial<CardItem> = {};
          if (template.hasValue && template.linkedField) {
            const existing = c[template.linkedField];
            if (existing !== null && existing !== undefined && existing > 0) {
              val = existing;
            } else {
              fieldPatch[template.linkedField] = val;
            }
          }
          const prevSegments = c.segments.map((seg, idx) =>
            idx === c.segments.length - 1 && seg.separator === '。'
              ? { ...seg, separator: '，' as const }
              : seg
          );
          const nextSeg: EffectSegment = {
            id: uid('seg'),
            kind: 'effect',
            templateId: template.id,
            value: template.hasValue ? val : undefined,
            separator: '。',
          };
          const nextTags =
            template.autoTag && !c.tags.includes(template.autoTag)
              ? [...c.tags, template.autoTag]
              : c.tags;
          const updatedCard = {
            ...c,
            ...fieldPatch,
            tags: nextTags,
          };
          return syncCardSegments(
            updatedCard,
            [...prevSegments, nextSeg],
            p.effectTemplates
          );
        }),
      }));
    },

    appendTextSegment: (cardId, text = '') => {
      mutateProject((p) => ({
        ...p,
        cards: p.cards.map((c) => {
          if (c.id !== cardId) return c;
          const prevSegments = c.segments.map((seg, idx) =>
            idx === c.segments.length - 1 && seg.separator === '。'
              ? { ...seg, separator: '，' as const }
              : seg
          );
          return syncCardSegments(
            c,
            [...prevSegments, { id: uid('seg'), kind: 'text', text, separator: '。' }],
            p.effectTemplates
          );
        }),
      }));
    },

    appendConditionSegment: (cardId, conditionText = '') => {
      mutateProject((p) => ({
        ...p,
        cards: p.cards.map((c) => {
          if (c.id !== cardId) return c;
          return syncCardSegments(
            c,
            [
              ...c.segments,
              {
                id: uid('seg'),
                kind: 'condition',
                conditionPrefix: '如果',
                conditionText,
                thenKeyword: '，则',
                separator: '',
              },
            ],
            p.effectTemplates
          );
        }),
      }));
    },

    updateSegment: (cardId, segmentId, patch) => {
      mutateProject((p) => ({
        ...p,
        cards: p.cards.map((c) => {
          if (c.id !== cardId) return c;
          const nextSegments = c.segments.map((s) =>
            s.id === segmentId ? { ...s, ...patch } : s
          );
          return syncCardSegments(c, nextSegments, p.effectTemplates);
        }),
      }));
    },

    removeSegment: (cardId, segmentId) => {
      mutateProject((p) => ({
        ...p,
        cards: p.cards.map((c) => {
          if (c.id !== cardId) return c;
          const nextSegments = c.segments.filter((s) => s.id !== segmentId);
          return syncCardSegments(c, nextSegments, p.effectTemplates);
        }),
      }));
    },

    moveSegment: (cardId, fromIdx, toIdx) => {
      mutateProject((p) => ({
        ...p,
        cards: p.cards.map((c) => {
          if (c.id !== cardId) return c;
          const list = [...c.segments];
          if (
            fromIdx < 0 ||
            toIdx < 0 ||
            fromIdx >= list.length ||
            toIdx >= list.length
          ) {
            return c;
          }
          const [moved] = list.splice(fromIdx, 1);
          list.splice(toIdx, 0, moved);
          return syncCardSegments(c, list, p.effectTemplates);
        }),
      }));
    },

    addTagToCard: (cardId, rawTag) => {
      const tag = rawTag.trim();
      if (!tag) return;
      mutateProject((p) => ({
        ...p,
        cards: p.cards.map((c) =>
          c.id === cardId && !c.tags.includes(tag)
            ? { ...c, tags: [...c.tags, tag], updatedAt: Date.now() }
            : c
        ),
      }));
    },

    removeTagFromCard: (cardId, tag) => {
      mutateProject((p) => ({
        ...p,
        cards: p.cards.map((c) =>
          c.id === cardId
            ? {
                ...c,
                tags: c.tags.filter((t) => t !== tag),
                updatedAt: Date.now(),
              }
            : c
        ),
      }));
    },

    addForm: (name) => {
      const clean = name.trim();
      if (!clean) return;
      mutateProject((p) => ({
        ...p,
        forms: p.forms.includes(clean) ? p.forms : [...p.forms, clean],
      }));
    },

    deleteForm: (name) =>
      mutateProject((p) => ({
        ...p,
        forms: p.forms.length <= 1 ? p.forms : p.forms.filter((f) => f !== name),
      })),

    setActiveVariant: (cardId, index) => {
      mutateProject((p) => ({
        ...p,
        cards: p.cards.map((c) => {
          if (c.id !== cardId || !c.variants || c.variants.length === 0) return c;
          const safeIdx = Math.max(0, Math.min(index, c.variants.length - 1));
          const target = c.variants[safeIdx];
          const segs: EffectSegment[] =
            target.segments && target.segments.length > 0
              ? target.segments
              : target.text
                ? [{ id: uid('seg'), kind: 'text', text: target.text, separator: '' }]
                : [];
          return {
            ...c,
            activeVariantIndex: safeIdx,
            segments: structuredClone(segs),
            updatedAt: Date.now(),
          };
        }),
      }));
    },

    addVariantToCard: (cardId, label) => {
      mutateProject((p) => ({
        ...p,
        cards: p.cards.map((c) => {
          if (c.id !== cardId) return c;
          const existing: CardVariant[] =
            c.variants && c.variants.length > 0
              ? [...c.variants]
              : [
                  {
                    label: p.forms[0] ?? '标准',
                    text: renderSegmentsText(c.segments, p.effectTemplates),
                    textColor: '#33281a',
                    art: '',
                    segments: structuredClone(c.segments),
                  },
                ];
          const newVar: CardVariant = {
            label,
            text: '',
            textColor: '#33281a',
            art: '',
            segments: [],
          };
          const nextVariants = [...existing, newVar];
          return {
            ...c,
            variants: nextVariants,
            activeVariantIndex: nextVariants.length - 1,
            segments: [],
            updatedAt: Date.now(),
          };
        }),
      }));
    },

    removeVariantFromCard: (cardId, index) => {
      mutateProject((p) => ({
        ...p,
        cards: p.cards.map((c) => {
          if (c.id !== cardId || !c.variants || c.variants.length <= 1) return c;
          const nextVariants = c.variants.filter((_, i) => i !== index);
          const nextIdx = Math.max(0, Math.min(c.activeVariantIndex ?? 0, nextVariants.length - 1));
          const target = nextVariants[nextIdx];
          return {
            ...c,
            variants: nextVariants,
            activeVariantIndex: nextIdx,
            segments: target.segments
              ? structuredClone(target.segments)
              : target.text
                ? [{ id: uid('seg'), kind: 'text', text: target.text, separator: '' }]
                : [],
            updatedAt: Date.now(),
          };
        }),
      }));
    },

    updateVariantMeta: (cardId, index, patch) => {
      mutateProject((p) => ({
        ...p,
        cards: p.cards.map((c) => {
          if (c.id !== cardId || !c.variants) return c;
          return {
            ...c,
            variants: c.variants.map((v, i) => (i === index ? { ...v, ...patch } : v)),
            updatedAt: Date.now(),
          };
        }),
      }));
    },

    addClass: (c) =>
      mutateProject((p) => ({
        ...p,
        classes: [...p.classes, { ...c, id: uid('cls') }],
      })),

    updateClass: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        classes: p.classes.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      })),

    deleteClass: (id) =>
      mutateProject((p) => {
        if (p.classes.length <= 1) return p;
        const remaining = p.classes.filter((c) => c.id !== id);
        const fallbackId = remaining[0].id;
        return {
          ...p,
          classes: remaining,
          cards: p.cards.map((card) =>
            card.classId === id ? { ...card, classId: fallbackId } : card
          ),
        };
      }),

    addRarity: (r) =>
      mutateProject((p) => ({
        ...p,
        rarities: [...p.rarities, { ...r, id: uid('rar') }],
      })),

    updateRarity: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        rarities: p.rarities.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      })),

    deleteRarity: (id) =>
      mutateProject((p) => {
        if (p.rarities.length <= 1) return p;
        const remaining = p.rarities.filter((r) => r.id !== id);
        const fallbackId = remaining[0].id;
        return {
          ...p,
          rarities: remaining,
          cards: p.cards.map((card) =>
            card.rarityId === id ? { ...card, rarityId: fallbackId } : card
          ),
        };
      }),

    addKeyword: (k) =>
      mutateProject((p) => ({
        ...p,
        keywords: [...p.keywords, { ...k, id: uid('kw') }],
      })),

    updateKeyword: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        keywords: p.keywords.map((k) => (k.id === id ? { ...k, ...patch } : k)),
      })),

    deleteKeyword: (id) =>
      mutateProject((p) => ({
        ...p,
        keywords: p.keywords.filter((k) => k.id !== id),
      })),

    addEffectTemplate: (t) =>
      mutateProject((p) => ({
        ...p,
        effectTemplates: [...p.effectTemplates, { ...t, id: uid('eff') }],
      })),

    updateEffectTemplate: (id, patch) =>
      mutateProject((p) => ({
        ...p,
        effectTemplates: p.effectTemplates.map((t) =>
          t.id === id ? { ...t, ...patch } : t
        ),
      })),

    deleteEffectTemplate: (id) =>
      mutateProject((p) => ({
        ...p,
        effectTemplates: p.effectTemplates.filter((t) => t.id !== id),
      })),

    addCustomFieldDef: (f) =>
      mutateProject((p) => ({
        ...p,
        customFieldDefs: [...p.customFieldDefs, { ...f, id: uid('fld') }],
      })),

    deleteCustomFieldDef: (id) =>
      mutateProject((p) => ({
        ...p,
        customFieldDefs: p.customFieldDefs.filter((f) => f.id !== id),
      })),

    updateLayoutElement: (id, patch) => {
      mutateProject(
        (p) => ({
          ...p,
          layout: {
            ...p.layout,
            [id]: { ...p.layout[id], ...patch },
          },
        }),
        false
      );
    },

    resetLayout: () =>
      mutateProject((p) => ({
        ...p,
        layout: structuredClone(DEFAULT_LAYOUT),
      })),
  };
});
