import { ChevronDown, ChevronRight, Copy, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DEFAULT_BASE_BUILDINGS } from '../../data/baseBuildings';
import { cloneGameEvent } from '../../data/events';
import {
  EFFECT_KEYS,
  formatEffectDisplayLabel,
  formatEffectDisplayValue,
  getEffectKeyMeta,
} from '../../engine/baseEffects';
import {
  applyEventReactivationToPilot,
  getEventFaction,
  getEventLayer,
  getEventTrigger,
  reactivateEvent,
  sanitizeGameEvents,
} from '../../engine/events';
import { sanitizeWorldTimeConfig } from '../../engine/migration';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  EventFactionScope,
  EventLayer,
  EventTriggerKind,
  GameEvent,
  Language,
  NationPolicyEffect,
} from '../../types/game';
import { formatEventModifiersWords } from '../../utils/eventUi';

export interface Event3CatalogAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  /** When set, renders just this layer's table directly; when omitted, renders all 3 collapsed sections. */
  layer?: EventLayer;
  onFlash?: (msg: string) => void;
}

const LAYERS: readonly EventLayer[] = ['world', 'nation', 'base'];
const TRIGGERS: readonly EventTriggerKind[] = [
  'calendar',
  'auto',
  'random',
  'paid',
  'card',
  'council',
];
const FACTIONS: readonly EventFactionScope[] = ['both', 'allied', 'hostile'];
const EFFECT_KEY_LIST = EFFECT_KEYS.map((e) => e.key).sort();

function fmtNum(n: number, lang: Language): string {
  return Math.round(n).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN');
}

function triggerLabel(tr: EventTriggerKind, lang: Language): string {
  const map: Record<EventTriggerKind, [string, string]> = {
    calendar: ['Theo lịch', 'Calendar'],
    auto: ['Tự động', 'Auto'],
    random: ['Ngẫu nhiên', 'Random'],
    paid: ['Trả phí', 'Paid'],
    card: ['Thẻ quyết định', 'Decision card'],
    council: ['Hội đồng mở', 'Council'],
  };
  return lang === 'en' ? map[tr][1] : map[tr][0];
}

function durationSummary(ev: GameEvent, lang: Language): string {
  if (ev.calendar) {
    const m = ev.calendar.month;
    if (ev.calendar.fromDay || ev.calendar.toDay) {
      return lang === 'en'
        ? `Month ${m}, days ${ev.calendar.fromDay ?? 1}-${ev.calendar.toDay ?? 30}`
        : `Tháng ${m}, ngày ${ev.calendar.fromDay ?? 1}-${ev.calendar.toDay ?? 30}`;
    }
    return lang === 'en' ? `Month ${m} (1 month)` : `Tháng ${m} (1 tháng)`;
  }
  if (typeof ev.durationDays === 'number' && ev.durationDays > 0) {
    return lang === 'en'
      ? `${ev.durationDays} days`
      : `${ev.durationDays} ngày`;
  }
  if (typeof ev.durationMonths === 'number' && ev.durationMonths > 0) {
    return lang === 'en'
      ? `${ev.durationMonths} mo`
      : `${ev.durationMonths} tháng`;
  }
  if (ev.duration.kind === 'worldMonths') {
    return lang === 'en'
      ? `${ev.duration.activeMonths}m / cd ${ev.duration.cooldownMonths}m`
      : `${ev.duration.activeMonths}th / nghỉ ${ev.duration.cooldownMonths}th`;
  }
  if (ev.duration.kind === 'weekly') {
    return `${ev.duration.start} (${ev.duration.lengthMin}m)`;
  }
  return lang === 'en' ? 'Until off' : 'Đến khi tắt';
}

function effectsSummary(ev: GameEvent, lang: Language): string {
  const parts: string[] = [];
  if (ev.baseEffects && ev.baseEffects.length > 0) {
    for (const eff of ev.baseEffects) {
      const label = formatEffectDisplayLabel(eff.key, lang);
      const val = formatEffectDisplayValue(eff.key, eff.value, lang);
      const meta = getEffectKeyMeta(eff.key);
      const suffix =
        meta?.status === 'later'
          ? lang === 'en'
            ? ' (pending)'
            : ' (chờ)'
          : '';
      parts.push(`${label} ${val}${suffix}`);
    }
  }
  if (ev.modifiers && ev.modifiers.length > 0) {
    const modWords = formatEventModifiersWords(ev.modifiers, lang);
    if (modWords) parts.push(modWords);
  }
  return parts.length > 0 ? parts.join(' · ') : '—';
}

function makeUniqueId(baseId: string, existing: readonly GameEvent[]): string {
  const used = new Set(existing.map((e) => e.id));
  let idx = 2;
  let candidate = `${baseId}_copy`;
  while (used.has(candidate)) {
    candidate = `${baseId}_copy_${idx}`;
    idx += 1;
  }
  return candidate;
}

function createBlankEvent(layer: EventLayer, existing: readonly GameEvent[]): GameEvent {
  const id = makeUniqueId(`custom_${layer}`, existing);
  return {
    id,
    nameVi: 'Sự kiện mới',
    nameEn: 'New Event',
    descriptionVi: 'Mô tả sự kiện tại <căn cứ> thuộc <quốc gia>.',
    descriptionEn: 'Event description at <căn cứ> in <quốc gia>.',
    iconId: 'EV01',
    enabled: true,
    modifiers: [],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'mods',
    priority: 10,
    layer,
    faction: 'both',
    trigger: layer === 'base' ? 'paid' : 'random',
    durationMonths: 1,
    weight: 10,
    polarity: 'good',
    baseEffects: [{ key: 'happiness', value: 5 }],
  };
}

export function Event3CatalogAdminBlock({
  adminConfig,
  adminUpdateConfig,
  layer,
  onFlash,
}: Event3CatalogAdminBlockProps) {
  const { lang } = useI18n();
  const events = useMemo(
    () => sanitizeGameEvents(adminConfig.events),
    [adminConfig.events]
  );

  // Collapsed by default when rendering all 3 layers inside one block
  const [openLayers, setOpenLayers] = useState<Record<EventLayer, boolean>>({
    world: false,
    nation: false,
    base: false,
  });

  const [editing, setEditing] = useState<{
    isNew: boolean;
    originalId: string | null;
    draft: GameEvent;
  } | null>(null);

  const byLayer = useMemo(() => {
    const map: Record<EventLayer, GameEvent[]> = {
      world: [],
      nation: [],
      base: [],
    };
    for (const ev of events) {
      map[getEventLayer(ev)].push(ev);
    }
    return map;
  }, [events]);

  const [scheduleHint, setScheduleHint] = useState<string | null>(null);

  const handleToggleEnabled = (ev: GameEvent) => {
    if (ev.enabled) {
      setScheduleHint(null);
      const next = events.map((item) =>
        item.id === ev.id ? { ...item, enabled: false } : item
      );
      adminUpdateConfig({ events: next });
      return;
    }
    const storeState = useGameStore.getState();
    const worldDay = storeState.pilot.worldClock?.worldDay ?? 0;
    const dpm = sanitizeWorldTimeConfig(adminConfig.worldTime).daysPerMonth;
    const res = reactivateEvent(ev, worldDay, dpm, {
      nowMs: Date.now(),
      timeZone: adminConfig.eventTimezone,
      eventSystem: adminConfig.eventSystem,
    });
    const next = events.map((item) =>
      item.id === ev.id ? res.event : item
    );
    adminUpdateConfig({ events: next });
    const nextPilot = applyEventReactivationToPilot(storeState.pilot, res);
    if (nextPilot !== storeState.pilot) {
      useGameStore.setState({ pilot: nextPilot, hasSaveData: true });
    }
    const hint = lang === 'vi' ? res.scheduleHintVi : res.scheduleHintEn;
    setScheduleHint(hint);
    if (hint) {
      onFlash?.(hint);
    }
  };

  const handleDuplicate = (ev: GameEvent) => {
    const copy = cloneGameEvent(ev);
    copy.id = makeUniqueId(ev.id, events);
    copy.nameVi = `${ev.nameVi} (bản sao)`;
    copy.nameEn = `${ev.nameEn || ev.nameVi} (copy)`;
    copy.createdBy = 'mods';
    adminUpdateConfig({ events: [...events, copy] });
    onFlash?.(
      lang === 'en' ? `Duplicated ${ev.nameEn}` : `Đã nhân bản ${ev.nameVi}`
    );
  };

  const handleDelete = (ev: GameEvent) => {
    const next = events.filter((item) => item.id !== ev.id);
    adminUpdateConfig({ events: next });
    onFlash?.(lang === 'en' ? `Deleted ${ev.nameEn}` : `Đã xóa ${ev.nameVi}`);
  };

  const handleSaveDraft = () => {
    if (!editing) return;
    const d = editing.draft;
    const cleanId = d.id.trim();
    if (!cleanId) return;
    const prevEv = !editing.isNew
      ? events.find((item) => item.id === editing.originalId) ?? null
      : null;
    let normalized: GameEvent = {
      ...d,
      id: cleanId,
      nameVi: d.nameVi.trim() || cleanId,
      nameEn: d.nameEn.trim() || d.nameVi.trim() || cleanId,
      baseEffects: (d.baseEffects ?? []).filter((ef) => ef.key.trim().length > 0),
    };
    let reactivatedHint: string | null = null;
    if (prevEv && !prevEv.enabled && normalized.enabled) {
      const storeState = useGameStore.getState();
      const worldDay = storeState.pilot.worldClock?.worldDay ?? 0;
      const dpm = sanitizeWorldTimeConfig(adminConfig.worldTime).daysPerMonth;
      const res = reactivateEvent(normalized, worldDay, dpm, {
        nowMs: Date.now(),
        timeZone: adminConfig.eventTimezone,
        eventSystem: adminConfig.eventSystem,
      });
      normalized = res.event;
      const nextPilot = applyEventReactivationToPilot(storeState.pilot, res);
      if (nextPilot !== storeState.pilot) {
        useGameStore.setState({ pilot: nextPilot, hasSaveData: true });
      }
      reactivatedHint = lang === 'vi' ? res.scheduleHintVi : res.scheduleHintEn;
      setScheduleHint(reactivatedHint);
    }
    const next = editing.isNew
      ? [...events, normalized]
      : events.map((item) => (item.id === editing.originalId ? normalized : item));
    adminUpdateConfig({ events: next });
    setEditing(null);
    onFlash?.(
      reactivatedHint ??
        (lang === 'en'
          ? `Saved ${normalized.nameEn}`
          : `Đã lưu ${normalized.nameVi}`)
    );
  };

  const updateDraft = (patch: Partial<GameEvent>) => {
    setEditing((prev) =>
      prev ? { ...prev, draft: { ...prev.draft, ...patch } } : null
    );
  };

  const renderLayerTable = (targetLayer: EventLayer) => {
    const rows = byLayer[targetLayer];
    return (
      <div
        data-testid={`admin-event3-table-${targetLayer}`}
        className="space-y-2.5 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-400">
            {lang === 'en'
              ? `${rows.length} events in this layer`
              : `${rows.length} sự kiện trong tầng này`}
          </span>
          <button
            type="button"
            data-testid={`admin-event3-add-${targetLayer}`}
            onClick={() =>
              setEditing({
                isNew: true,
                originalId: null,
                draft: createBlankEvent(targetLayer, events),
              })
            }
            className="min-h-[38px] px-3 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'Add event' : 'Thêm sự kiện'}</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/60">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/80 text-[11px] text-slate-400">
                <th className="py-2 px-2.5 font-semibold">
                  {lang === 'en' ? 'Name' : 'Tên'}
                </th>
                <th className="py-2 px-2 font-semibold">
                  {lang === 'en' ? 'On/Off' : 'Bật/Tắt'}
                </th>
                <th className="py-2 px-2 font-semibold">
                  {lang === 'en' ? 'Trigger' : 'Kích hoạt'}
                </th>
                <th className="py-2 px-2 font-semibold">
                  {lang === 'en' ? 'Duration' : 'Thời hạn'}
                </th>
                <th className="py-2 px-2 font-semibold">
                  {lang === 'en' ? 'Effects' : 'Hiệu ứng'}
                </th>
                <th className="py-2 px-2 font-semibold text-right">
                  {lang === 'en' ? 'Actions' : 'Thao tác'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {rows.map((ev) => {
                const tr = getEventTrigger(ev);
                return (
                  <tr
                    key={ev.id}
                    data-testid={`admin-event3-row-${ev.id}`}
                    className="hover:bg-slate-900/50"
                  >
                    <td className="py-2 px-2.5 font-semibold text-slate-100 align-top">
                      <div className="break-words">
                        {lang === 'en' ? ev.nameEn || ev.nameVi : ev.nameVi}
                      </div>
                      <div className="text-[10px] font-mono-nums text-slate-500">
                        {ev.id}
                      </div>
                    </td>
                    <td className="py-2 px-2 align-top">
                      <button
                        type="button"
                        data-testid={`admin-event3-toggle-${ev.id}`}
                        onClick={() => handleToggleEnabled(ev)}
                        className={`min-h-[34px] px-2 rounded border text-[11px] font-semibold cursor-pointer ${
                          ev.enabled
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                            : 'border-slate-700 bg-slate-900 text-slate-400'
                        }`}
                      >
                        {ev.enabled
                          ? lang === 'en'
                            ? 'ON'
                            : 'Bật'
                          : lang === 'en'
                            ? 'OFF'
                            : 'Tắt'}
                      </button>
                    </td>
                    <td className="py-2 px-2 text-slate-300 align-top whitespace-nowrap">
                      {triggerLabel(tr, lang)}
                    </td>
                    <td className="py-2 px-2 text-slate-300 align-top whitespace-nowrap font-mono-nums">
                      {durationSummary(ev, lang)}
                    </td>
                    <td className="py-2 px-2 text-slate-300 align-top max-w-[260px]">
                      <div className="text-[11px] break-words">
                        {effectsSummary(ev, lang)}
                      </div>
                    </td>
                    <td className="py-2 px-2 align-top">
                      <div className="flex flex-wrap justify-end gap-1">
                        <button
                          type="button"
                          data-testid={`admin-event3-edit-${ev.id}`}
                          onClick={() =>
                            setEditing({
                              isNew: false,
                              originalId: ev.id,
                              draft: cloneGameEvent(ev),
                            })
                          }
                          className="min-h-[34px] px-2 rounded border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>{lang === 'en' ? 'Edit' : 'Sửa'}</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`admin-event3-dup-${ev.id}`}
                          onClick={() => handleDuplicate(ev)}
                          className="min-h-[34px] px-2 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{lang === 'en' ? 'Duplicate' : 'Nhân bản'}</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`admin-event3-del-${ev.id}`}
                          onClick={() => handleDelete(ev)}
                          className="min-h-[34px] px-2 rounded border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>{lang === 'en' ? 'Delete' : 'Xóa'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderEditModal = () => {
    if (!editing) return null;
    const d = editing.draft;
    const baseEffects: NationPolicyEffect[] = d.baseEffects ?? [];
    const effLayer = getEventLayer(d);
    const effFaction = getEventFaction(d);
    const effTrigger = getEventTrigger(d);

    const setBaseEffects = (nextEffs: NationPolicyEffect[]) => {
      updateDraft({ baseEffects: nextEffs });
    };

    return (
      <div
        role="dialog"
        aria-modal="true"
        data-testid="admin-event3-edit-dialog"
        className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-3"
      >
        <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-700 bg-[#0D1420] p-4 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
            <h3 className="text-sm font-bold text-amber-300">
              {editing.isNew
                ? lang === 'en'
                  ? 'Add New Event'
                  : 'Thêm sự kiện mới'
                : lang === 'en'
                  ? `Edit Event: ${d.nameEn || d.nameVi}`
                  : `Sửa sự kiện: ${d.nameVi}`}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              aria-label={lang === 'en' ? 'Close' : 'Đóng'}
              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Identity & descriptions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="text-xs text-slate-300 space-y-1">
              <span>ID</span>
              <input
                type="text"
                data-testid="admin-event3-edit-id"
                value={d.id}
                onChange={(e) => updateDraft({ id: e.target.value })}
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 font-mono-nums text-xs text-slate-100"
              />
            </label>
            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Name (VI)' : 'Tên (VI)'}</span>
              <input
                type="text"
                data-testid="admin-event3-edit-nameVi"
                value={d.nameVi}
                onChange={(e) => updateDraft({ nameVi: e.target.value })}
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
              />
            </label>
            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Name (EN)' : 'Tên (EN)'}</span>
              <input
                type="text"
                data-testid="admin-event3-edit-nameEn"
                value={d.nameEn}
                onChange={(e) => updateDraft({ nameEn: e.target.value })}
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="text-xs text-slate-300 space-y-1">
              <span>
                {lang === 'en'
                  ? 'Description (VI) — tokens: <quốc gia> <căn cứ> <ngày kết thúc>'
                  : 'Mô tả (VI) — token: <quốc gia> <căn cứ> <ngày kết thúc>'}
              </span>
              <textarea
                rows={3}
                data-testid="admin-event3-edit-descVi"
                value={d.descriptionVi}
                onChange={(e) => updateDraft({ descriptionVi: e.target.value })}
                className="w-full p-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
              />
            </label>
            <label className="text-xs text-slate-300 space-y-1">
              <span>
                {lang === 'en'
                  ? 'Description (EN) — tokens: <quốc gia> <căn cứ> <ngày kết thúc>'
                  : 'Mô tả (EN) — token: <quốc gia> <căn cứ> <ngày kết thúc>'}
              </span>
              <textarea
                rows={3}
                data-testid="admin-event3-edit-descEn"
                value={d.descriptionEn ?? ''}
                onChange={(e) => updateDraft({ descriptionEn: e.target.value })}
                className="w-full p-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
              />
            </label>
          </div>

          {/* Classification */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Layer' : 'Tầng'}</span>
              <select
                data-testid="admin-event3-edit-layer"
                value={effLayer}
                onChange={(e) =>
                  updateDraft({ layer: e.target.value as EventLayer })
                }
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
              >
                <option value="world">{lang === 'en' ? 'World' : 'Thế giới'}</option>
                <option value="nation">{lang === 'en' ? 'Nation' : 'Quốc gia'}</option>
                <option value="base">{lang === 'en' ? 'Base' : 'Căn cứ'}</option>
              </select>
            </label>
            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Faction' : 'Phe'}</span>
              <select
                data-testid="admin-event3-edit-faction"
                value={effFaction}
                onChange={(e) =>
                  updateDraft({ faction: e.target.value as EventFactionScope })
                }
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
              >
                {FACTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f === 'both'
                      ? lang === 'en'
                        ? 'Both'
                        : 'Cả hai phe'
                      : f === 'allied'
                        ? lang === 'en'
                          ? 'Allied'
                          : 'Phe ta'
                        : lang === 'en'
                          ? 'Hostile'
                          : 'Phe địch'}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Trigger' : 'Kích hoạt'}</span>
              <select
                data-testid="admin-event3-edit-trigger"
                value={effTrigger}
                onChange={(e) =>
                  updateDraft({ trigger: e.target.value as EventTriggerKind })
                }
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
              >
                {TRIGGERS.map((tr) => (
                  <option key={tr} value={tr}>
                    {triggerLabel(tr, lang)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Polarity' : 'Tính chất'}</span>
              <select
                value={d.polarity ?? 'neutral'}
                onChange={(e) =>
                  updateDraft({
                    polarity: e.target.value as 'good' | 'bad' | 'neutral',
                  })
                }
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
              >
                <option value="good">{lang === 'en' ? 'Good' : 'Lợi'}</option>
                <option value="bad">{lang === 'en' ? 'Bad' : 'Hại'}</option>
                <option value="neutral">{lang === 'en' ? 'Neutral' : 'Trung lập'}</option>
              </select>
            </label>
          </div>

          {/* Numeric tuning fields with live examples */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Duration (months)' : 'Thời hạn (tháng)'}</span>
              <input
                type="number"
                data-testid="admin-event3-edit-durationMonths"
                value={d.durationMonths ?? 0}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  updateDraft({ durationMonths: n > 0 ? n : undefined });
                }}
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 font-mono-nums text-xs text-slate-100"
              />
              <span className="block text-[10px] text-amber-200/80">
                {lang === 'en'
                  ? `≈ ${(d.durationMonths ?? 0) * 30} days`
                  : `≈ ${(d.durationMonths ?? 0) * 30} ngày`}
              </span>
            </label>

            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Duration (days)' : 'Thời hạn (ngày)'}</span>
              <input
                type="number"
                data-testid="admin-event3-edit-durationDays"
                value={d.durationDays ?? 0}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  updateDraft({ durationDays: n > 0 ? n : undefined });
                }}
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 font-mono-nums text-xs text-slate-100"
              />
              <span className="block text-[10px] text-amber-200/80">
                {lang === 'en'
                  ? 'Overrides months when > 0'
                  : 'Ưu tiên thay số tháng nếu > 0'}
              </span>
            </label>

            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Base Fee (CR)' : 'Chi phí gốc (CR)'}</span>
              <input
                type="number"
                data-testid="admin-event3-edit-feeCr"
                value={d.feeCr ?? 0}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  updateDraft({ feeCr: n > 0 ? n : undefined });
                }}
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 font-mono-nums text-xs text-slate-100"
              />
              <span className="block text-[10px] text-amber-200/80">
                {lang === 'en'
                  ? `Huge (×10): ${fmtNum((d.feeCr ?? 0) * 10, lang)} CR`
                  : `Siêu lớn (×10): ${fmtNum((d.feeCr ?? 0) * 10, lang)} CR`}
              </span>
            </label>

            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Cooldown (months)' : 'Hồi chiêu (tháng)'}</span>
              <input
                type="number"
                data-testid="admin-event3-edit-cooldownMonths"
                value={d.cooldownMonths ?? 0}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  updateDraft({ cooldownMonths: n > 0 ? n : undefined });
                }}
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 font-mono-nums text-xs text-slate-100"
              />
              <span className="block text-[10px] text-amber-200/80">
                {lang === 'en'
                  ? `Wait ${(d.cooldownMonths ?? 0) * 30} days`
                  : `Chờ ${(d.cooldownMonths ?? 0) * 30} ngày`}
              </span>
            </label>

            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Weight (base roll)' : 'Trọng số (roll căn cứ)'}</span>
              <input
                type="number"
                data-testid="admin-event3-edit-weight"
                value={d.weight ?? 10}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n)) updateDraft({ weight: n });
                }}
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 font-mono-nums text-xs text-slate-100"
              />
              <span className="block text-[10px] text-amber-200/80">
                {lang === 'en'
                  ? `×2 bonus => weight ${(d.weight ?? 10) * 2}`
                  : `Khi ×2 => trọng số ${(d.weight ?? 10) * 2}`}
              </span>
            </label>

            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Repeat ×2 window (days)' : 'Cửa sổ lặp giá ×2 (ngày)'}</span>
              <input
                type="number"
                value={d.repeatPenaltyDays ?? 0}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  updateDraft({ repeatPenaltyDays: n > 0 ? n : undefined });
                }}
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 font-mono-nums text-xs text-slate-100"
              />
              <span className="block text-[10px] text-amber-200/80">
                {lang === 'en'
                  ? `Repeat within ${d.repeatPenaltyDays ?? 0}d -> ×2 fee`
                  : `Mở lại trong ${d.repeatPenaltyDays ?? 0} ngày -> giá ×2`}
              </span>
            </label>

            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Chance / month (%)' : 'Tỉ lệ / tháng (%)'}</span>
              <input
                type="number"
                value={d.chancePerMonth ?? 0}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  updateDraft({ chancePerMonth: n > 0 ? n : undefined });
                }}
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 font-mono-nums text-xs text-slate-100"
              />
              <span className="block text-[10px] text-amber-200/80">
                {lang === 'en'
                  ? `~${(((d.chancePerMonth ?? 0) / 100) * 12).toFixed(1)}× / year`
                  : `~${(((d.chancePerMonth ?? 0) / 100) * 12).toFixed(1)} lần/năm`}
              </span>
            </label>

            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Chance / year (%)' : 'Tỉ lệ / năm (%)'}</span>
              <input
                type="number"
                value={d.chancePerYear ?? 0}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  updateDraft({ chancePerYear: n > 0 ? n : undefined });
                }}
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 font-mono-nums text-xs text-slate-100"
              />
              <span className="block text-[10px] text-amber-200/80">
                {lang === 'en'
                  ? `~1× every ${d.chancePerYear && d.chancePerYear > 0 ? Math.round(100 / d.chancePerYear) : '—'} yrs`
                  : `~1 lần mỗi ${d.chancePerYear && d.chancePerYear > 0 ? Math.round(100 / d.chancePerYear) : '—'} năm`}
              </span>
            </label>

            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'People / 1 CR (festival)' : 'Dân / 1 CR (lễ hội)'}</span>
              <input
                type="number"
                value={d.peoplePerCr ?? 0}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  updateDraft({ peoplePerCr: n > 0 ? n : undefined });
                }}
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 font-mono-nums text-xs text-slate-100"
              />
              <span className="block text-[10px] text-amber-200/80">
                {d.peoplePerCr && d.peoplePerCr > 0
                  ? lang === 'en'
                    ? `500k pop -> ${fmtNum(Math.ceil(500_000 / d.peoplePerCr), lang)} CR`
                    : `500.000 dân -> ${fmtNum(Math.ceil(500_000 / d.peoplePerCr), lang)} CR`
                  : '—'}
              </span>
            </label>

            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Hop radius' : 'Bán kính (bước nhảy)'}</span>
              <input
                type="number"
                value={d.radiusHops ?? 0}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  updateDraft({ radiusHops: n > 0 ? n : undefined });
                }}
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 font-mono-nums text-xs text-slate-100"
              />
            </label>

            <label className="text-xs text-slate-300 space-y-1">
              <span>{lang === 'en' ? 'Required building' : 'Công trình yêu cầu'}</span>
              <select
                value={d.needsBuildingId ?? ''}
                onChange={(e) =>
                  updateDraft({
                    needsBuildingId: e.target.value || undefined,
                  })
                }
                className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
              >
                <option value="">{lang === 'en' ? '(None)' : '(Không cần)'}</option>
                {DEFAULT_BASE_BUILDINGS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {lang === 'en' ? b.nameEn : b.nameVi}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-col justify-center gap-1.5 pt-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={d.enabled}
                  onChange={(e) => updateDraft({ enabled: e.target.checked })}
                  className="w-4 h-4 accent-amber-400"
                />
                <span>{lang === 'en' ? 'Enabled' : 'Đang bật'}</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(d.frontOnly)}
                  onChange={(e) => updateDraft({ frontOnly: e.target.checked })}
                  className="w-4 h-4 accent-amber-400"
                />
                <span>{lang === 'en' ? 'Frontline only' : 'Chỉ tiền tuyến'}</span>
              </label>
            </div>
          </div>

          {/* Calendar window (optional) */}
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                {lang === 'en' ? 'Annual Calendar Window' : 'Lịch cố định hàng năm'}
              </span>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(d.calendar)}
                  onChange={(e) =>
                    updateDraft({
                      calendar: e.target.checked
                        ? { month: 1, fromDay: 1, toDay: 15 }
                        : undefined,
                    })
                  }
                  className="w-4 h-4 accent-amber-400"
                />
                <span>{lang === 'en' ? 'Use calendar' : 'Dùng lịch năm'}</span>
              </label>
            </div>
            {d.calendar && (
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] text-slate-300 space-y-1">
                  <span>{lang === 'en' ? 'Month (1-12)' : 'Tháng (1-12)'}</span>
                  <input
                    type="number"
                    value={d.calendar.month}
                    onChange={(e) =>
                      updateDraft({
                        calendar: {
                          ...d.calendar!,
                          month: Math.max(1, Math.min(12, Number(e.target.value) || 1)),
                        },
                      })
                    }
                    className="w-full min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs text-slate-100"
                  />
                </label>
                <label className="text-[11px] text-slate-300 space-y-1">
                  <span>{lang === 'en' ? 'From day' : 'Từ ngày'}</span>
                  <input
                    type="number"
                    value={d.calendar.fromDay ?? 1}
                    onChange={(e) =>
                      updateDraft({
                        calendar: {
                          ...d.calendar!,
                          fromDay: Number(e.target.value) || undefined,
                        },
                      })
                    }
                    className="w-full min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs text-slate-100"
                  />
                </label>
                <label className="text-[11px] text-slate-300 space-y-1">
                  <span>{lang === 'en' ? 'To day' : 'Đến ngày'}</span>
                  <input
                    type="number"
                    value={d.calendar.toDay ?? 30}
                    onChange={(e) =>
                      updateDraft({
                        calendar: {
                          ...d.calendar!,
                          toDay: Number(e.target.value) || undefined,
                        },
                      })
                    }
                    className="w-full min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs text-slate-100"
                  />
                </label>
              </div>
            )}
          </div>

          {/* baseEffects editor */}
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-300">
                {lang === 'en' ? 'Effects (baseEffects)' : 'Danh sách hiệu ứng'}
              </span>
              <button
                type="button"
                data-testid="admin-event3-add-effect-btn"
                onClick={() =>
                  setBaseEffects([
                    ...baseEffects,
                    { key: 'happiness', value: 5 },
                  ])
                }
                className="min-h-[34px] px-2.5 rounded border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'Add effect' : 'Thêm hiệu ứng'}</span>
              </button>
            </div>
            {baseEffects.length === 0 ? (
              <p className="text-[11px] text-slate-400">
                {lang === 'en' ? 'No effects yet.' : 'Chưa có hiệu ứng nào.'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {baseEffects.map((ef, idx) => (
                  <div
                    key={`${ef.key}-${idx}`}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <select
                      value={ef.key}
                      onChange={(e) => {
                        const next = baseEffects.map((row, i) =>
                          i === idx ? { ...row, key: e.target.value } : row
                        );
                        setBaseEffects(next);
                      }}
                      className="flex-1 min-w-[160px] min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
                    >
                      {EFFECT_KEY_LIST.map((k) => (
                        <option key={k} value={k}>
                          {formatEffectDisplayLabel(k, lang)} ({k})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      data-testid={`admin-event3-eff-val-${idx}`}
                      value={ef.value}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isFinite(val)) return;
                        const next = baseEffects.map((row, i) =>
                          i === idx ? { ...row, value: val } : row
                        );
                        setBaseEffects(next);
                      }}
                      className="w-24 min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 font-mono-nums text-xs text-slate-100"
                    />
                    <span className="text-[11px] text-emerald-300 font-mono-nums">
                      {formatEffectDisplayValue(ef.key, ef.value, lang)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setBaseEffects(baseEffects.filter((_, i) => i !== idx))
                      }
                      aria-label={lang === 'en' ? 'Remove effect' : 'Xóa hiệu ứng'}
                      className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              data-testid="admin-event3-edit-cancel"
              onClick={() => setEditing(null)}
              className="min-h-[44px] px-4 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              {lang === 'en' ? 'Cancel' : 'Hủy'}
            </button>
            <button
              type="button"
              data-testid="admin-event3-edit-save"
              onClick={handleSaveDraft}
              className="min-h-[44px] px-4 rounded-lg border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/30 text-xs font-bold text-amber-100 cursor-pointer"
            >
              {lang === 'en' ? 'Save' : 'Lưu'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const scheduleHintNode = scheduleHint ? (
    <div
      data-testid="admin-event3-schedule-hint"
      className="mb-2 rounded border border-sky-500/40 bg-sky-950/30 px-2.5 py-1.5 text-[11px] text-sky-200"
    >
      {scheduleHint}
    </div>
  ) : null;

  if (layer) {
    return (
      <div className="min-w-0">
        {scheduleHintNode}
        {renderLayerTable(layer)}
        {renderEditModal()}
      </div>
    );
  }

  return (
    <div data-testid="admin-event3-catalog-all" className="space-y-2.5 min-w-0">
      {scheduleHintNode}
      {LAYERS.map((ly) => {
        const isOpen = openLayers[ly];
        const title =
          ly === 'world'
            ? lang === 'en'
              ? 'World Events'
              : 'Thế giới'
            : ly === 'nation'
              ? lang === 'en'
                ? 'Nation Events'
                : 'Quốc gia'
              : lang === 'en'
                ? 'Base Events'
                : 'Căn cứ';
        return (
          <div
            key={ly}
            data-testid={`admin-event3-layer-section-${ly}`}
            className="rounded-lg border border-slate-800 bg-slate-900/60 overflow-hidden"
          >
            <button
              type="button"
              data-testid={`admin-event3-layer-toggle-${ly}`}
              aria-expanded={isOpen}
              onClick={() =>
                setOpenLayers((prev) => ({ ...prev, [ly]: !prev[ly] }))
              }
              className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-800/70 cursor-pointer"
            >
              <span className="text-xs font-bold text-slate-100">
                {title}{' '}
                <span className="text-slate-400 font-mono-nums">
                  ({byLayer[ly].length})
                </span>
              </span>
              {isOpen ? (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {isOpen && (
              <div className="p-3 border-t border-slate-800">
                {renderLayerTable(ly)}
              </div>
            )}
          </div>
        );
      })}
      {renderEditModal()}
    </div>
  );
}
