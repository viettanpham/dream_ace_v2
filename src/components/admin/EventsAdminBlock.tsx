import { useMemo, useState } from 'react';
import { Copy, Plus, SkipForward, Trash2 } from 'lucide-react';
import {
  cloneGameEvent,
  DEFAULT_EVENT_TIMEZONE,
  EVENT_ICON_IDS,
  EVENT_MODIFIER_TARGETS,
} from '../../data/events';
import {
  applyEventReactivationToPilot,
  formatEventModifierPhrase,
  formatEventPercent,
  getEventModifierTargetLabel,
  getEventStartGate,
  getWorldMonthsPhase,
  reactivateEvent,
  sanitizeGameEvent,
  sanitizeGameEvents,
} from '../../engine/events';
import {
  sanitizeThreatConfig,
  sanitizeWorldTimeConfig,
} from '../../engine/migration';
import { getDerivedSecondsPerDay } from '../../engine/worldClock';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  EventDuration,
  EventModifier,
  EventModifierSide,
  EventModifierTarget,
  EventScope,
  GameEvent,
  Language,
} from '../../types/game';
import {
  formatDurationHuman,
  formatEventModifiersWords,
  formatEventPreviewLine,
  formatEventRemainingText,
  formatEventScopeLabel,
  formatEventWorldDays,
  getEventCatalogIcon,
  getEventDisplayStatus,
  getEventLocalizedName,
  type EventDisplayStatus,
} from '../../utils/eventUi';
import { AdminFieldHint } from './AdminFieldHint';

export interface EventsAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  onFlash?: (msg: string) => void;
}

interface EventDraft {
  isNew: boolean;
  originalId: string | null;
  id: string;
  nameVi: string;
  nameEn: string;
  descriptionVi: string;
  descriptionEn: string;
  iconId: string;
  enabled: boolean;
  priority: number;
  modifiers: EventModifier[];
  scope: EventScope;
  durationKind: EventDuration['kind'];
  initialDurationKind: EventDuration['kind'];
  wmActiveMonths: string;
  wmCooldownMonths: string;
  wmOffsetMonths: string;
  wmRepeat: boolean;
  startAfterMonths: string;
  winOnly: boolean;
  combatsN: number;
  combatsDeadline: string;
  windowStartLocal: string;
  windowEndLocal: string;
  weeklyDays: number[];
  weeklyStart: string;
  weeklyLengthMin: number;
  createdBy: 'sys' | 'mods';
}

const WEEKDAY_LABELS_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;
const WEEKDAY_LABELS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function parseMonthsInput(raw: string): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return 0;
  const clamped = Math.max(0, Math.min(999_999_999, num));
  return Object.is(clamped, -0) ? 0 : clamped;
}

function formatNumCompact(n: number): string {
  const rounded = Math.round(n * 1000) / 1000;
  return Number.isFinite(rounded) ? String(rounded) : '0';
}

function formatRealDurationApprox(realSeconds: number, lang: Language): string {
  const safe = Math.max(0, Number.isFinite(realSeconds) ? realSeconds : 0);
  if (safe < 60) {
    const secs = Math.max(0, Math.round(safe));
    return lang === 'vi' ? `${secs} giây` : `${secs}s`;
  }
  if (safe < 7200) {
    const mins = Math.max(1, Math.round(safe / 60));
    return lang === 'vi' ? `${mins} phút` : `${mins}m`;
  }
  return formatDurationHuman(safe * 1000, lang);
}

function toDateTimeLocalValue(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function fromDateTimeLocalValue(raw: string): number {
  if (!raw) return 0;
  const parsed = new Date(raw).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function makeDraftFromEvent(ev: GameEvent, isNew: boolean): EventDraft {
  const now = Date.now();
  const dur = ev.duration;
  return {
    isNew,
    originalId: isNew ? null : ev.id,
    id: ev.id,
    nameVi: ev.nameVi,
    nameEn: ev.nameEn,
    descriptionVi: ev.descriptionVi,
    descriptionEn: ev.descriptionEn ?? '',
    iconId: ev.iconId,
    enabled: ev.enabled,
    priority: ev.priority,
    modifiers: ev.modifiers.map((m) => ({ ...m })),
    scope:
      ev.scope === 'global'
        ? 'global'
        : 'base' in ev.scope
          ? { base: ev.scope.base }
          : { region: ev.scope.region },
    durationKind: dur.kind,
    initialDurationKind: dur.kind,
    wmActiveMonths: dur.kind === 'worldMonths' ? String(dur.activeMonths) : '3',
    wmCooldownMonths:
      dur.kind === 'worldMonths' ? String(dur.cooldownMonths) : '9',
    wmOffsetMonths: dur.kind === 'worldMonths' ? String(dur.offsetMonths) : '0',
    wmRepeat: dur.kind === 'worldMonths' ? dur.repeat : true,
    startAfterMonths:
      typeof ev.startAfterMonths === 'number' &&
      Number.isFinite(ev.startAfterMonths)
        ? String(ev.startAfterMonths)
        : '0',
    winOnly: ev.winOnly === true,
    combatsN: dur.kind === 'combats' ? dur.n : 10,
    combatsDeadline:
      dur.kind === 'combats' && dur.deadlineAt ? String(dur.deadlineAt) : '',
    windowStartLocal: toDateTimeLocalValue(
      dur.kind === 'window' ? dur.startAt : now
    ),
    windowEndLocal: toDateTimeLocalValue(
      dur.kind === 'window' ? dur.endAt : now + 3600_000
    ),
    weeklyDays: dur.kind === 'weekly' ? [...dur.days] : [0, 6],
    weeklyStart: dur.kind === 'weekly' ? dur.start : '20:00',
    weeklyLengthMin: dur.kind === 'weekly' ? dur.lengthMin : 120,
    createdBy: ev.createdBy,
  };
}

function buildNewEventDraft(existing: readonly GameEvent[]): EventDraft {
  const usedIds = new Set(existing.map((e) => e.id));
  let idx = 1;
  while (usedIds.has(`ev_custom_${idx}`)) {
    idx += 1;
  }
  const now = Date.now();
  return {
    isNew: true,
    originalId: null,
    id: `ev_custom_${idx}`,
    nameVi: `Sự kiện mới ${idx}`,
    nameEn: `Custom Event ${idx}`,
    descriptionVi: '',
    descriptionEn: '',
    iconId: 'EV10',
    enabled: true,
    priority: 50,
    modifiers: [{ target: 'exp', percent: 50, side: 'player' }],
    scope: 'global',
    durationKind: 'worldMonths',
    initialDurationKind: 'worldMonths',
    wmActiveMonths: '3',
    wmCooldownMonths: '9',
    wmOffsetMonths: '0',
    wmRepeat: true,
    startAfterMonths: '0',
    winOnly: false,
    combatsN: 10,
    combatsDeadline: '',
    windowStartLocal: toDateTimeLocalValue(now),
    windowEndLocal: toDateTimeLocalValue(now + 3600_000),
    weeklyDays: [0, 6],
    weeklyStart: '20:00',
    weeklyLengthMin: 120,
    createdBy: 'mods',
  };
}

function makeUniqueDuplicateId(baseId: string, list: readonly GameEvent[]): string {
  const used = new Set(list.map((e) => e.id));
  const stripped = baseId.startsWith('sys_') ? baseId.slice(4) : baseId;
  let candidate = `custom_${stripped}_copy`;
  let counter = 2;
  while (used.has(candidate)) {
    candidate = `custom_${stripped}_copy_${counter}`;
    counter += 1;
  }
  return candidate;
}

function buildDurationFromDraft(draft: EventDraft): EventDuration {
  switch (draft.durationKind) {
    case 'worldMonths':
      return {
        kind: 'worldMonths',
        activeMonths: parseMonthsInput(draft.wmActiveMonths),
        cooldownMonths: parseMonthsInput(draft.wmCooldownMonths),
        offsetMonths: parseMonthsInput(draft.wmOffsetMonths),
        repeat: draft.wmRepeat,
      };
    case 'combats': {
      const deadlineNum = Number(draft.combatsDeadline);
      return draft.combatsDeadline.trim() &&
        Number.isFinite(deadlineNum) &&
        deadlineNum > 0
        ? {
            kind: 'combats',
            n: Number.isFinite(draft.combatsN) ? draft.combatsN : 1,
            deadlineAt: Math.floor(deadlineNum),
          }
        : {
            kind: 'combats',
            n: Number.isFinite(draft.combatsN) ? draft.combatsN : 1,
          };
    }
    case 'window':
      return {
        kind: 'window',
        startAt: fromDateTimeLocalValue(draft.windowStartLocal),
        endAt: fromDateTimeLocalValue(draft.windowEndLocal),
      };
    case 'weekly':
      return {
        kind: 'weekly',
        days: draft.weeklyDays,
        start: draft.weeklyStart || '20:00',
        lengthMin: Number.isFinite(draft.weeklyLengthMin)
          ? draft.weeklyLengthMin
          : 60,
      };
    default:
      return { kind: 'untilOff' };
  }
}

function draftToRawGameEvent(draft: EventDraft): Record<string, unknown> {
  return {
    id: draft.originalId?.startsWith('sys_') ? draft.originalId : draft.id.trim(),
    nameVi: draft.nameVi,
    nameEn: draft.nameEn,
    descriptionVi: draft.descriptionVi,
    descriptionEn: draft.descriptionEn,
    iconId: draft.iconId,
    enabled: draft.enabled,
    priority: draft.priority,
    modifiers: draft.modifiers,
    scope: draft.scope,
    duration: buildDurationFromDraft(draft),
    winOnly: draft.winOnly,
    startAfterMonths:
      draft.durationKind === 'worldMonths'
        ? 0
        : parseMonthsInput(draft.startAfterMonths),
    createdBy: draft.originalId?.startsWith('sys_') ? 'sys' : draft.createdBy,
  };
}

const STATUS_BADGE_CLASS: Record<EventDisplayStatus, string> = {
  running: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
  upcoming: 'border-sky-500/50 bg-sky-500/15 text-sky-300',
  expired: 'border-amber-500/50 bg-amber-500/15 text-amber-300',
  disabled: 'border-slate-700 bg-slate-800/80 text-slate-400',
};

export function EventsAdminBlock({
  adminConfig,
  adminUpdateConfig,
  onFlash,
}: EventsAdminBlockProps) {
  const { t, lang } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const skipEvent = useGameStore((s) => s.skipEvent);

  const events = useMemo(
    () => sanitizeGameEvents(adminConfig.events),
    [adminConfig.events]
  );
  const timezone = adminConfig.eventTimezone ?? DEFAULT_EVENT_TIMEZONE;
  const nowMs = Date.now();
  const worldTimeCfg = useMemo(
    () => sanitizeWorldTimeConfig(adminConfig.worldTime),
    [adminConfig.worldTime]
  );
  const daysPerMonth = worldTimeCfg.daysPerMonth;
  const secondsPerDay = getDerivedSecondsPerDay(worldTimeCfg);
  const secondsPerMonth = daysPerMonth * secondsPerDay;
  const worldDay = pilot.worldClock?.worldDay ?? 0;
  const worldCtx = useMemo(
    () => ({ pilot, adminConfig, showAdditionalInfo: true }),
    [pilot, adminConfig]
  );

  const [draft, setDraft] = useState<EventDraft | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const previewSanitized = useMemo(() => {
    if (!draft) return null;
    return sanitizeGameEvent(draftToRawGameEvent(draft));
  }, [draft]);

  const [scheduleHint, setScheduleHint] = useState<string | null>(null);

  const handleToggleEnabled = (ev: GameEvent) => {
    if (ev.enabled) {
      setScheduleHint(null);
      const updated = events.map((item) =>
        item.id === ev.id ? { ...item, enabled: false } : item
      );
      adminUpdateConfig({ events: updated });
      return;
    }
    const res = reactivateEvent(ev, worldDay, daysPerMonth, {
      nowMs: Date.now(),
      timeZone: timezone,
      eventSystem: adminConfig.eventSystem,
    });
    const updated = events.map((item) =>
      item.id === ev.id ? res.event : item
    );
    adminUpdateConfig({ events: updated });
    const nextPilot = applyEventReactivationToPilot(
      useGameStore.getState().pilot,
      res
    );
    if (nextPilot !== useGameStore.getState().pilot) {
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
    copy.id = makeUniqueDuplicateId(ev.id, events);
    copy.nameVi = `${ev.nameVi} (Bản sao)`;
    copy.nameEn = `${ev.nameEn} (Copy)`;
    copy.createdBy = 'mods';
    copy.enabled = false;
    const nextList = [...events, copy];
    adminUpdateConfig({ events: nextList });
    setDraft(makeDraftFromEvent(copy, false));
    setFormError(null);
  };

  const handleDelete = (ev: GameEvent) => {
    if (ev.id.startsWith('sys_')) return;
    const nextList = events.filter((item) => item.id !== ev.id);
    adminUpdateConfig({ events: nextList });
    if (draft?.originalId === ev.id) {
      setDraft(null);
      setFormError(null);
    }
    onFlash?.(
      t('admin.events.deletedFlash', { name: getEventLocalizedName(ev, lang) })
    );
  };

  const handleSkip = (ev: GameEvent) => {
    skipEvent(ev.id);
    onFlash?.(
      t('admin.events.skippedFlash', { name: getEventLocalizedName(ev, lang) })
    );
  };

  const handleSaveDraft = () => {
    if (!draft) return;
    setFormError(null);

    const raw = draftToRawGameEvent(draft);
    const sanitized = sanitizeGameEvent(raw);
    if (!sanitized) {
      setFormError(t('admin.events.err.invalid'));
      return;
    }
    if (draft.modifiers.length === 0 || sanitized.modifiers.length === 0) {
      setFormError(t('admin.events.err.noModifiers'));
      return;
    }
    if (
      draft.isNew &&
      events.some((item) => item.id === sanitized.id)
    ) {
      setFormError(t('admin.events.err.duplicateId'));
      return;
    }
    if (
      sanitized.duration.kind === 'window' &&
      sanitized.duration.endAt <= sanitized.duration.startAt
    ) {
      setFormError(t('admin.events.err.windowRange'));
      return;
    }
    if (
      sanitized.duration.kind === 'weekly' &&
      sanitized.duration.days.length === 0
    ) {
      setFormError(t('admin.events.err.weeklyDays'));
      return;
    }

    const prevEv = !draft.isNew
      ? events.find((item) => item.id === draft.originalId) ?? null
      : null;
    let finalEvent: GameEvent =
      prevEv?.anchorWorldDay !== undefined &&
      sanitized.anchorWorldDay === undefined
        ? { ...sanitized, anchorWorldDay: prevEv.anchorWorldDay }
        : sanitized;
    let reactivatedHint: string | null = null;
    if (prevEv && !prevEv.enabled && finalEvent.enabled) {
      const res = reactivateEvent(finalEvent, worldDay, daysPerMonth, {
        nowMs: Date.now(),
        timeZone: timezone,
        eventSystem: adminConfig.eventSystem,
      });
      finalEvent = res.event;
      const nextPilot = applyEventReactivationToPilot(
        useGameStore.getState().pilot,
        res
      );
      if (nextPilot !== useGameStore.getState().pilot) {
        useGameStore.setState({ pilot: nextPilot, hasSaveData: true });
      }
      reactivatedHint = lang === 'vi' ? res.scheduleHintVi : res.scheduleHintEn;
      setScheduleHint(reactivatedHint);
    }

    const nextList = draft.isNew
      ? [...events, finalEvent]
      : events.map((item) =>
          item.id === draft.originalId ? finalEvent : item
        );
    adminUpdateConfig({ events: nextList });
    onFlash?.(
      reactivatedHint ??
        t('admin.events.savedFlash', {
          name: getEventLocalizedName(finalEvent, lang),
        })
    );
    setDraft(null);
  };

  const weekdayLabels = lang === 'vi' ? WEEKDAY_LABELS_VI : WEEKDAY_LABELS_EN;
  const isEditingSys = Boolean(draft?.originalId?.startsWith('sys_'));

  return (
    <div className="space-y-3 min-w-0" data-testid="admin-events-block">
      {scheduleHint && (
        <div
          data-testid="admin-event-schedule-hint"
          className="rounded border border-sky-500/40 bg-sky-950/30 px-2.5 py-1.5 text-[11px] text-sky-200"
        >
          {scheduleHint}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          data-testid="admin-event-create-btn"
          onClick={() => {
            setDraft(buildNewEventDraft(events));
            setFormError(null);
          }}
          className="min-h-[34px] px-3 rounded border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('admin.events.createBtn')}</span>
        </button>
      </div>
      <AdminFieldHint
        testId="admin-hint-events-actions"
        text={t('admin.hint.events.actions')}
      />

      {/* Event list */}
      {events.length === 0 ? (
        <div className="text-xs text-slate-400 p-2.5 rounded border border-slate-800 bg-slate-950/60">
          {t('admin.events.empty')}
        </div>
      ) : (
        <div className="space-y-2">
          <AdminFieldHint
            testId="admin-hint-events-listToggle"
            text={t('admin.hint.events.listToggle')}
          />
          {events.map((ev) => {
            const isSys = ev.id.startsWith('sys_');
            const status = getEventDisplayStatus(
              ev,
              { pilot, adminConfig, nowMs },
              nowMs
            );
            const icon = getEventCatalogIcon(ev.iconId);
            const isSkipped = Boolean(pilot.eventState?.[ev.id]?.skipped);
            const remText = formatEventRemainingText(
              ev,
              pilot.eventState,
              lang,
              nowMs,
              timezone,
              worldCtx
            );
            const modsText = formatEventModifiersWords(ev.modifiers, lang);

            return (
              <div
                key={ev.id}
                data-testid={`admin-event-row-${ev.id}`}
                className="p-2.5 rounded-lg border border-slate-800 bg-slate-950/70 space-y-2 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span
                      className="material-symbols-outlined text-[18px] leading-none select-none shrink-0"
                      style={{ color: icon.color }}
                      aria-hidden="true"
                    >
                      {icon.symbol}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-100 truncate">
                          {getEventLocalizedName(ev, lang)}
                        </span>
                        <span
                          data-testid={`admin-event-status-${ev.id}`}
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${STATUS_BADGE_CLASS[status]}`}
                        >
                          {t(`admin.events.status.${status}` as never)}
                        </span>
                        {isSkipped && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded border border-rose-500/40 bg-rose-500/15 text-rose-300">
                            {t('admin.events.skippedTag')}
                          </span>
                        )}
                      </div>
                      <div
                        data-testid={`admin-event-row-meta-${ev.id}`}
                        className="text-[11px] text-slate-400 break-words"
                      >
                        {modsText || '—'} ·{' '}
                        {remText || t('admin.events.alwaysOnLabel')}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid={`admin-event-toggle-${ev.id}`}
                    aria-pressed={ev.enabled}
                    onClick={() => handleToggleEnabled(ev)}
                    className={`min-h-[30px] px-2.5 rounded border text-[11px] font-bold cursor-pointer shrink-0 ${
                      ev.enabled
                        ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {ev.enabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/70">
                  <button
                    type="button"
                    data-testid={`admin-event-edit-${ev.id}`}
                    onClick={() => {
                      setDraft(makeDraftFromEvent(ev, false));
                      setFormError(null);
                    }}
                    className="min-h-[30px] px-2 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-[11px] font-semibold cursor-pointer"
                  >
                    {t('admin.events.editBtn')}
                  </button>

                  <button
                    type="button"
                    data-testid={`admin-event-duplicate-${ev.id}`}
                    onClick={() => handleDuplicate(ev)}
                    className="min-h-[30px] px-2 rounded border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>
                      {isSys
                        ? t('admin.events.duplicateSysBtn')
                        : t('admin.events.duplicateBtn')}
                    </span>
                  </button>

                  {!isSys && (
                    <button
                      type="button"
                      data-testid={`admin-event-delete-${ev.id}`}
                      onClick={() => handleDelete(ev)}
                      className="min-h-[30px] px-2 rounded border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{t('admin.events.deleteBtn')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid={`admin-event-skip-${ev.id}`}
                    disabled={isSkipped}
                    onClick={() => handleSkip(ev)}
                    className="min-h-[30px] px-2 rounded border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 disabled:opacity-45 text-amber-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <SkipForward className="w-3 h-3" />
                    <span>{t('admin.events.skipBtn')}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Form */}
      {draft && (
        <div
          data-testid="admin-event-form"
          className="p-3 rounded-lg border border-sky-500/40 bg-[#0A111D] space-y-3 min-w-0"
        >
          <div className="text-xs font-bold text-sky-300">
            {draft.isNew
              ? t('admin.events.formTitleNew')
              : t('admin.events.formTitleEdit')}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-300 block">
                {t('admin.events.idLabel')}
              </span>
              <input
                type="text"
                data-testid="admin-event-form-id"
                value={draft.id}
                disabled={isEditingSys || !draft.isNew}
                onChange={(e) => setDraft({ ...draft, id: e.target.value })}
                className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 disabled:opacity-60 text-xs font-mono text-slate-100"
              />
              {isEditingSys && (
                <span className="text-[10px] text-amber-300 block">
                  {t('admin.events.idReadOnlyNote')}
                </span>
              )}
              <AdminFieldHint
                testId="admin-hint-events-id"
                text={t('admin.hint.events.id')}
              />
            </label>

            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-300 block">
                {t('admin.events.priorityLabel')}
              </span>
              <input
                type="number"
                data-testid="admin-event-form-priority"
                value={draft.priority}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    priority: Number.isFinite(Number(e.target.value))
                      ? Number(e.target.value)
                      : 0,
                  })
                }
                className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
              />
              <AdminFieldHint
                testId="admin-hint-events-priority"
                text={t('admin.hint.events.priority')}
              />
              <span
                data-testid="admin-event-form-priority-ex"
                className="text-[10px] text-sky-300 block"
              >
                {t('admin.events.priorityEx', {
                  priority: Math.floor(draft.priority || 0),
                })}
              </span>
            </label>

            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-300 block">
                {t('admin.events.nameViLabel')}
              </span>
              <input
                type="text"
                data-testid="admin-event-form-name-vi"
                value={draft.nameVi}
                onChange={(e) => setDraft({ ...draft, nameVi: e.target.value })}
                className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              />
              <AdminFieldHint
                testId="admin-hint-events-nameVi"
                text={t('admin.hint.events.nameVi')}
              />
            </label>

            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-300 block">
                {t('admin.events.nameEnLabel')}
              </span>
              <input
                type="text"
                data-testid="admin-event-form-name-en"
                value={draft.nameEn}
                onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })}
                className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              />
              <AdminFieldHint
                testId="admin-hint-events-nameEn"
                text={t('admin.hint.events.nameEn')}
              />
            </label>

            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-300 block">
                {t('admin.events.descViLabel')}
              </span>
              <input
                type="text"
                data-testid="admin-event-form-desc-vi"
                value={draft.descriptionVi}
                onChange={(e) =>
                  setDraft({ ...draft, descriptionVi: e.target.value })
                }
                className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              />
              <AdminFieldHint
                testId="admin-hint-events-descVi"
                text={t('admin.hint.events.descVi')}
              />
            </label>

            <label className="space-y-1 block min-w-0">
              <span className="text-[11px] font-semibold text-slate-300 block">
                {t('admin.events.descEnLabel')}
              </span>
              <input
                type="text"
                data-testid="admin-event-form-desc-en"
                value={draft.descriptionEn}
                onChange={(e) =>
                  setDraft({ ...draft, descriptionEn: e.target.value })
                }
                className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              />
              <AdminFieldHint
                testId="admin-hint-events-descEn"
                text={t('admin.hint.events.descEn')}
              />
            </label>
          </div>

          {/* Icon selector & enabled */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-300">
                {t('admin.events.iconLabel')}
              </span>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="admin-event-form-enabled"
                  checked={draft.enabled}
                  onChange={(e) =>
                    setDraft({ ...draft, enabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-emerald-500"
                />
                <span>{t('admin.events.enabledLabel')}</span>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <AdminFieldHint
                testId="admin-hint-events-icon"
                text={t('admin.hint.events.icon')}
              />
              <AdminFieldHint
                testId="admin-hint-events-enabled"
                text={t('admin.hint.events.enabled')}
              />
            </div>
            <div className="pt-1 space-y-1">
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="admin-event-form-win-only"
                  checked={draft.winOnly}
                  onChange={(e) =>
                    setDraft({ ...draft, winOnly: e.target.checked })
                  }
                  className="w-4 h-4 accent-amber-400"
                />
                <span>{t('admin.events.winOnlyLabel')}</span>
              </label>
              <AdminFieldHint
                testId="admin-event-hint-win-only"
                text={t('admin.events.winOnlyHint')}
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {EVENT_ICON_IDS.map((iconId) => {
                const icon = getEventCatalogIcon(iconId);
                const selected = draft.iconId === iconId;
                return (
                  <button
                    key={iconId}
                    type="button"
                    data-testid={`admin-event-icon-${iconId}`}
                    onClick={() => setDraft({ ...draft, iconId })}
                    title={iconId}
                    className={`h-8 px-1.5 rounded border inline-flex items-center gap-1 cursor-pointer ${
                      selected
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className="material-symbols-outlined text-[16px] leading-none"
                      style={{ color: icon.color }}
                      aria-hidden="true"
                    >
                      {icon.symbol}
                    </span>
                    <span className="text-[10px] font-mono">{iconId}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Modifiers */}
          <div className="space-y-2 p-2.5 rounded border border-slate-800 bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-200">
                {t('admin.events.modifiersLabel')}
              </span>
              <button
                type="button"
                data-testid="admin-event-add-mod"
                onClick={() =>
                  setDraft({
                    ...draft,
                    modifiers: [
                      ...draft.modifiers,
                      { target: 'exp', percent: 50, side: 'player' },
                    ],
                  })
                }
                className="min-h-[28px] px-2 rounded border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-[11px] font-semibold cursor-pointer"
              >
                {t('admin.events.addModifierBtn')}
              </button>
            </div>

            {draft.modifiers.map((mod, idx) => {
              const isEnemyGear = mod.target === 'enemyGear';
              const isEnemyCount = mod.target === 'enemyCount';
              const isEnemyOnlyTarget = isEnemyGear || isEnemyCount;
              const threatCfg = sanitizeThreatConfig(adminConfig.threat);
              const isSwitchOff =
                (isEnemyCount && !threatCfg.enemyCountEnabled) ||
                (isEnemyGear && !threatCfg.enemyGearEnabled);
              const mult = Math.max(
                mod.target === 'damage' ? 0.1 : 0,
                1 + (mod.percent || 0) / 100
              ).toFixed(2);
              return (
                <div
                  key={idx}
                  data-testid={`admin-event-mod-row-${idx}`}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start p-2 rounded border border-slate-800 bg-slate-900/60"
                >
                  <label className="sm:col-span-4 space-y-0.5 block">
                    <span className="text-[10px] text-slate-400 block">
                      {t('admin.events.modTargetLabel')}
                    </span>
                    <select
                      data-testid={`admin-event-mod-target-${idx}`}
                      value={mod.target}
                      onChange={(e) => {
                        const nextTarget = e.target.value as EventModifierTarget;
                        const nextMods = [...draft.modifiers];
                        nextMods[idx] = {
                          ...mod,
                          target: nextTarget,
                          ...(nextTarget === 'enemyCount' ||
                          nextTarget === 'enemyGear'
                            ? { side: 'enemy' }
                            : {}),
                        };
                        setDraft({ ...draft, modifiers: nextMods });
                      }}
                      className="w-full h-8 px-1.5 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
                    >
                      {EVENT_MODIFIER_TARGETS.map((tgt) => (
                        <option key={tgt} value={tgt}>
                          {getEventModifierTargetLabel(tgt, lang)}
                        </option>
                      ))}
                    </select>
                    <AdminFieldHint
                      testId={`admin-hint-events-modTarget-${idx}`}
                      text={t('admin.hint.events.modTarget')}
                    />
                  </label>

                  <label className="sm:col-span-4 space-y-0.5 block">
                    <span className="text-[10px] text-slate-400 block">
                      {isEnemyGear
                        ? t('admin.events.modLevelLabel')
                        : t('admin.events.modPercentLabel')}
                    </span>
                    <input
                      type="number"
                      data-testid={`admin-event-mod-pct-${idx}`}
                      value={mod.percent}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        const nextMods = [...draft.modifiers];
                        nextMods[idx] = {
                          ...mod,
                          percent: Number.isFinite(val) ? val : 0,
                        };
                        setDraft({ ...draft, modifiers: nextMods });
                      }}
                      className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-950 text-xs font-mono-nums text-slate-100"
                    />
                    <AdminFieldHint
                      testId={`admin-hint-events-modPercent-${idx}`}
                      text={t('admin.hint.events.modPercent')}
                    />
                    <span
                      data-testid={`admin-event-mod-pct-ex-${idx}`}
                      className="text-[10px] text-sky-300 block"
                    >
                      {isEnemyOnlyTarget
                        ? t('admin.events.modLevelEx', {
                            phrase: formatEventModifierPhrase(
                              {
                                target: mod.target,
                                percent: mod.percent || 0,
                                side: 'enemy',
                              },
                              lang
                            ),
                          })
                        : t('admin.events.modPercentEx', {
                            signed: formatEventPercent(mod.percent || 0),
                            mult,
                          })}
                    </span>
                  </label>

                  <label className="sm:col-span-3 space-y-0.5 block">
                    <span className="text-[10px] text-slate-400 block">
                      {t('admin.events.modSideLabel')}
                    </span>
                    <select
                      data-testid={`admin-event-mod-side-${idx}`}
                      value={isEnemyOnlyTarget ? 'enemy' : mod.side}
                      disabled={isEnemyOnlyTarget}
                      onChange={(e) => {
                        const nextMods = [...draft.modifiers];
                        nextMods[idx] = {
                          ...mod,
                          side: e.target.value as EventModifierSide,
                        };
                        setDraft({ ...draft, modifiers: nextMods });
                      }}
                      className="w-full h-8 px-1.5 rounded border border-slate-700 bg-slate-950 disabled:opacity-70 disabled:cursor-not-allowed text-xs text-slate-100"
                    >
                      <option value="player">
                        {t('admin.events.side.player')}
                      </option>
                      <option value="enemy">
                        {t('admin.events.side.enemy')}
                      </option>
                      <option value="both">{t('admin.events.side.both')}</option>
                    </select>
                    <AdminFieldHint
                      testId={`admin-hint-events-modSide-${idx}`}
                      text={t('admin.hint.events.modSide')}
                    />
                  </label>

                  <div className="sm:col-span-1 flex items-end justify-end sm:pt-4">
                    <button
                      type="button"
                      data-testid={`admin-event-remove-mod-${idx}`}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          modifiers: draft.modifiers.filter((_, i) => i !== idx),
                        })
                      }
                      className="h-8 px-2 rounded border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 text-[11px] font-semibold cursor-pointer"
                    >
                      {t('admin.events.removeModifierBtn')}
                    </button>
                  </div>

                  {isSwitchOff && (
                    <p
                      data-testid={`admin-event-mod-off-warn-${idx}`}
                      className="sm:col-span-12 text-[11px] text-amber-300 leading-snug"
                    >
                      {t('admin.events.threatSwitchOffWarn')}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Scope */}
          <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1">
            <div className="text-[11px] font-semibold text-slate-300">
              {t('admin.events.scopeLabel')}
            </div>
            {draft.scope === 'global' ? (
              <div className="text-xs font-semibold text-slate-100">
                {t('admin.events.scopeGlobal')}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-amber-200">
                  {t('admin.events.scopeReadOnlyNote', {
                    scope: formatEventScopeLabel(draft.scope, lang),
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, scope: 'global' })}
                  className="h-7 px-2 rounded border border-slate-700 bg-slate-900 text-[11px] text-slate-200 cursor-pointer"
                >
                  {t('admin.events.scopeResetGlobalBtn')}
                </button>
              </div>
            )}
          </div>

          {/* Duration */}
          <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2">
            <label className="space-y-1 block">
              <span className="text-[11px] font-semibold text-slate-300 block">
                {t('admin.events.durationLabel')}
              </span>
              <select
                data-testid="admin-event-form-duration-kind"
                value={draft.durationKind}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    durationKind: e.target.value as EventDuration['kind'],
                  })
                }
                className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              >
                <option value="worldMonths">
                  {t('admin.events.durKind.worldMonths')}
                </option>
                <option value="combats">
                  {t('admin.events.durKind.combats')}
                </option>
                <option value="untilOff">
                  {t('admin.events.durKind.untilOff')}
                </option>
                {(draft.initialDurationKind === 'weekly' ||
                  draft.durationKind === 'weekly') && (
                  <option value="weekly">
                    {t('admin.events.durKind.weekly')} (
                    {t('admin.events.durKindLegacyTag')})
                  </option>
                )}
                {(draft.initialDurationKind === 'window' ||
                  draft.durationKind === 'window') && (
                  <option value="window">
                    {t('admin.events.durKind.window')} (
                    {t('admin.events.durKindLegacyTag')})
                  </option>
                )}
              </select>
              <AdminFieldHint
                testId="admin-hint-events-durationKind"
                text={t('admin.hint.events.durationKind')}
              />
              {(draft.durationKind === 'weekly' ||
                draft.durationKind === 'window') && (
                <div
                  data-testid="admin-event-legacy-duration-hint"
                  className="text-[11px] text-amber-300 leading-snug"
                >
                  {t('admin.events.legacyDurationHint')}
                </div>
              )}
            </label>

            {draft.durationKind === 'worldMonths' &&
              (() => {
                const activeM = parseMonthsInput(draft.wmActiveMonths);
                const cooldownM = parseMonthsInput(draft.wmCooldownMonths);
                const offsetM = parseMonthsInput(draft.wmOffsetMonths);
                const prevAnchor = !draft.isNew
                  ? events.find((e) => e.id === draft.originalId)?.anchorWorldDay
                  : undefined;
                const phase = getWorldMonthsPhase(
                  {
                    kind: 'worldMonths',
                    activeMonths: activeM,
                    cooldownMonths: cooldownM,
                    offsetMonths: offsetM,
                    repeat: draft.wmRepeat,
                  },
                  worldDay,
                  daysPerMonth,
                  prevAnchor
                );
                const cycleMonths =
                  draft.wmRepeat && cooldownM > 0 ? activeM + cooldownM : activeM;
                const cycleDaysStr = formatNumCompact(cycleMonths * daysPerMonth);
                const cycleRealStr = formatRealDurationApprox(
                  cycleMonths * secondsPerMonth,
                  lang
                );
                const monthSecStr = formatNumCompact(secondsPerMonth);

                const cycleLine =
                  draft.wmRepeat && cooldownM <= 0
                    ? t('admin.events.wmAlwaysOnCycleEx', {
                        months: formatNumCompact(activeM),
                        sec: monthSecStr,
                      })
                    : !draft.wmRepeat
                      ? t('admin.events.wmSingleCycleEx', {
                          months: formatNumCompact(activeM),
                          days: cycleDaysStr,
                          real: cycleRealStr,
                          sec: monthSecStr,
                        })
                      : t('admin.events.wmCycleEx', {
                          months: formatNumCompact(cycleMonths),
                          days: cycleDaysStr,
                          real: cycleRealStr,
                          sec: monthSecStr,
                        });

                const saveLine = phase.active
                  ? phase.daysLeft === null
                    ? t('admin.events.wmSaveAlwaysOn')
                    : t('admin.events.wmSaveRunning', {
                        time: formatEventWorldDays(
                          phase.daysLeft,
                          daysPerMonth,
                          lang
                        ),
                      })
                  : phase.daysUntilStart !== null
                    ? t('admin.events.wmSaveStartsIn', {
                        time: formatEventWorldDays(
                          phase.daysUntilStart,
                          daysPerMonth,
                          lang
                        ),
                      })
                    : t('admin.events.wmSaveEnded');

                return (
                  <div
                    data-testid="admin-event-form-world-months"
                    className="space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <label className="space-y-1 block min-w-0">
                        <span className="text-[11px] text-slate-300 block">
                          {t('admin.events.wmActiveLabel')}
                        </span>
                        <input
                          type="number"
                          step="any"
                          min={0}
                          max={999999999}
                          data-testid="admin-event-form-wm-active"
                          value={draft.wmActiveMonths}
                          onChange={(e) =>
                            setDraft({ ...draft, wmActiveMonths: e.target.value })
                          }
                          className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                        />
                      </label>

                      <label className="space-y-1 block min-w-0">
                        <span className="text-[11px] text-slate-300 block">
                          {t('admin.events.wmCooldownLabel')}
                        </span>
                        <input
                          type="number"
                          step="any"
                          min={0}
                          max={999999999}
                          data-testid="admin-event-form-wm-cooldown"
                          value={draft.wmCooldownMonths}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              wmCooldownMonths: e.target.value,
                            })
                          }
                          className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                        />
                        <AdminFieldHint
                          testId="admin-event-hint-wm-cooldown"
                          text={t('admin.events.wmCooldownHint')}
                        />
                      </label>

                      <label className="space-y-1 block min-w-0">
                        <span className="text-[11px] text-slate-300 block">
                          {t('admin.events.wmOffsetLabel')}
                        </span>
                        <input
                          type="number"
                          step="any"
                          min={0}
                          max={999999999}
                          data-testid="admin-event-form-wm-offset"
                          value={draft.wmOffsetMonths}
                          onChange={(e) =>
                            setDraft({ ...draft, wmOffsetMonths: e.target.value })
                          }
                          className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                        />
                      </label>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid="admin-event-form-wm-repeat"
                        checked={draft.wmRepeat}
                        onChange={(e) =>
                          setDraft({ ...draft, wmRepeat: e.target.checked })
                        }
                        className="w-4 h-4 accent-emerald-500"
                      />
                      <span>{t('admin.events.wmRepeatLabel')}</span>
                    </label>

                    <div className="space-y-0.5 text-[11px] leading-snug">
                      <div
                        data-testid="admin-event-form-wm-cycle-ex"
                        className="text-sky-300"
                      >
                        {cycleLine}
                      </div>
                      <div
                        data-testid="admin-event-form-wm-save-ex"
                        className="text-amber-300"
                      >
                        {saveLine}
                      </div>
                    </div>
                  </div>
                );
              })()}

            {draft.durationKind === 'combats' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="space-y-1 block">
                  <span className="text-[11px] text-slate-300 block">
                    {t('admin.events.combatsNLabel')}
                  </span>
                  <input
                    type="number"
                    data-testid="admin-event-form-combats-n"
                    value={draft.combatsN}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        combatsN: Number.isFinite(Number(e.target.value))
                          ? Number(e.target.value)
                          : 0,
                      })
                    }
                    className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                  <AdminFieldHint
                    testId="admin-hint-events-combatsN"
                    text={t('admin.hint.events.combatsN')}
                  />
                  <span
                    data-testid="admin-event-form-combats-n-ex"
                    className="text-[10px] text-sky-300 block"
                  >
                    {t('admin.events.combatsNEx', {
                      n: Math.max(1, Math.floor(draft.combatsN || 1)),
                    })}
                  </span>
                </label>

                <label className="space-y-1 block">
                  <span className="text-[11px] text-slate-300 block">
                    {t('admin.events.combatsDeadlineLabel')}
                  </span>
                  <input
                    type="number"
                    data-testid="admin-event-form-combats-deadline"
                    value={draft.combatsDeadline}
                    onChange={(e) =>
                      setDraft({ ...draft, combatsDeadline: e.target.value })
                    }
                    className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                  <AdminFieldHint
                    testId="admin-hint-events-combatsDeadline"
                    text={t('admin.hint.events.combatsDeadline')}
                  />
                  <span className="text-[10px] text-sky-300 block">
                    {draft.combatsDeadline.trim() &&
                    Number(draft.combatsDeadline) > 0
                      ? new Date(Number(draft.combatsDeadline)).toLocaleString(
                          lang === 'vi' ? 'vi-VN' : 'en-US'
                        )
                      : '—'}
                  </span>
                </label>
              </div>
            )}

            {draft.durationKind === 'window' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="space-y-1 block">
                  <span className="text-[11px] text-slate-300 block">
                    {t('admin.events.windowStartLabel')}
                  </span>
                  <input
                    type="datetime-local"
                    data-testid="admin-event-form-window-start"
                    value={draft.windowStartLocal}
                    onChange={(e) =>
                      setDraft({ ...draft, windowStartLocal: e.target.value })
                    }
                    className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
                  />
                  <AdminFieldHint
                    testId="admin-hint-events-windowStart"
                    text={t('admin.hint.events.windowStart')}
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-[11px] text-slate-300 block">
                    {t('admin.events.windowEndLabel')}
                  </span>
                  <input
                    type="datetime-local"
                    data-testid="admin-event-form-window-end"
                    value={draft.windowEndLocal}
                    onChange={(e) =>
                      setDraft({ ...draft, windowEndLocal: e.target.value })
                    }
                    className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
                  />
                  <AdminFieldHint
                    testId="admin-hint-events-windowEnd"
                    text={t('admin.hint.events.windowEnd')}
                  />
                </label>
              </div>
            )}

            {draft.durationKind === 'weekly' && (
              <div className="space-y-2">
                <div className="space-y-1">
                  <span className="text-[11px] text-slate-300 block">
                    {t('admin.events.weeklyDaysLabel')}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {weekdayLabels.map((lbl, dayIdx) => {
                      const active = draft.weeklyDays.includes(dayIdx);
                      return (
                        <button
                          key={dayIdx}
                          type="button"
                          onClick={() => {
                            const nextDays = active
                              ? draft.weeklyDays.filter((d) => d !== dayIdx)
                              : [...draft.weeklyDays, dayIdx].sort(
                                  (a, b) => a - b
                                );
                            setDraft({ ...draft, weeklyDays: nextDays });
                          }}
                          className={`h-7 px-2 rounded border text-[11px] font-semibold cursor-pointer ${
                            active
                              ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                              : 'border-slate-700 bg-slate-900 text-slate-400'
                          }`}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>
                  <AdminFieldHint
                    testId="admin-hint-events-weeklyDays"
                    text={t('admin.hint.events.weeklyDays')}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-slate-300 block">
                      {t('admin.events.weeklyStartLabel')}
                    </span>
                    <input
                      type="text"
                      data-testid="admin-event-form-weekly-start"
                      value={draft.weeklyStart}
                      placeholder="20:00"
                      onChange={(e) =>
                        setDraft({ ...draft, weeklyStart: e.target.value })
                      }
                      className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono text-slate-100"
                    />
                    <AdminFieldHint
                      testId="admin-hint-events-weeklyStart"
                      text={t('admin.hint.events.weeklyStart')}
                    />
                  </label>

                  <label className="space-y-1 block">
                    <span className="text-[11px] text-slate-300 block">
                      {t('admin.events.weeklyLengthLabel')}
                    </span>
                    <input
                      type="number"
                      data-testid="admin-event-form-weekly-length"
                      value={draft.weeklyLengthMin}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          weeklyLengthMin: Number.isFinite(
                            Number(e.target.value)
                          )
                            ? Number(e.target.value)
                            : 0,
                        })
                      }
                      className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                    />
                    <AdminFieldHint
                      testId="admin-hint-events-weeklyLength"
                      text={t('admin.hint.events.weeklyLength')}
                    />
                    <span
                      data-testid="admin-event-form-weekly-length-ex"
                      className="text-[10px] text-sky-300 block"
                    >
                      {t('admin.events.weeklyLengthEx', {
                        mins: Math.max(1, Math.floor(draft.weeklyLengthMin || 1)),
                        dur: formatDurationHuman(
                          Math.max(1, draft.weeklyLengthMin || 1) * 60_000,
                          lang
                        ),
                      })}
                    </span>
                  </label>
                </div>
              </div>
            )}

            {draft.durationKind !== 'worldMonths' &&
              (() => {
                const startM = parseMonthsInput(draft.startAfterMonths);
                const gate = getEventStartGate(
                  {
                    duration: buildDurationFromDraft(draft),
                    startAfterMonths: startM,
                  },
                  worldDay,
                  daysPerMonth
                );
                const startExLine =
                  startM <= 0
                    ? t('admin.events.startAfterNowEx')
                    : t('admin.events.startAfterEx', {
                        months: formatNumCompact(startM),
                        days: formatNumCompact(startM * daysPerMonth),
                        real: formatRealDurationApprox(
                          startM * secondsPerMonth,
                          lang
                        ),
                      });
                const startSaveLine = gate.waiting
                  ? t('admin.events.startAfterSaveWaiting', {
                      time: formatEventWorldDays(
                        gate.daysUntilStart,
                        daysPerMonth,
                        lang
                      ),
                    })
                  : t('admin.events.startAfterSaveStarted');

                return (
                  <div
                    data-testid="admin-event-form-start-after-wrap"
                    className="pt-2 border-t border-slate-800/70 space-y-1.5"
                  >
                    <label className="space-y-1 block min-w-0">
                      <span className="text-[11px] text-slate-300 block">
                        {t('admin.events.startAfterLabel')}
                      </span>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        max={999999999}
                        data-testid="admin-event-form-start-after"
                        value={draft.startAfterMonths}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            startAfterMonths: e.target.value,
                          })
                        }
                        className="w-full sm:max-w-[220px] h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                      />
                    </label>
                    <AdminFieldHint
                      testId="admin-event-hint-start-after"
                      text={t('admin.events.startAfterHint')}
                    />
                    <div className="space-y-0.5 text-[11px] leading-snug">
                      <div
                        data-testid="admin-event-form-start-after-ex"
                        className="text-sky-300"
                      >
                        {startExLine}
                      </div>
                      <div
                        data-testid="admin-event-form-start-after-save"
                        className="text-amber-300"
                      >
                        {startSaveLine}
                      </div>
                    </div>
                  </div>
                );
              })()}
          </div>

          {/* Live preview */}
          <div
            data-testid="admin-event-form-preview"
            className="p-2 rounded border border-slate-800 bg-slate-900/70 text-xs text-amber-200 break-words"
          >
            <span className="text-slate-400 mr-1">
              {t('admin.events.previewLabel')}:
            </span>
            {previewSanitized
              ? formatEventPreviewLine(
                  previewSanitized,
                  pilot.eventState,
                  lang,
                  nowMs,
                  timezone,
                  worldCtx
                )
              : '—'}
          </div>

          {formError && (
            <div
              data-testid="admin-event-form-error"
              role="alert"
              className="text-xs text-rose-200 bg-rose-950/40 border border-rose-500/40 rounded px-2.5 py-1.5"
            >
              {formError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              data-testid="admin-event-form-cancel"
              onClick={() => {
                setDraft(null);
                setFormError(null);
              }}
              className="min-h-[34px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              {t('admin.events.cancelBtn')}
            </button>
            <button
              type="button"
              data-testid="admin-event-form-save"
              onClick={handleSaveDraft}
              className="min-h-[34px] px-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              {t('admin.events.saveBtn')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
