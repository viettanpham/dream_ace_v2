import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  cloneDefaultEventCaps,
  DEFAULT_EVENT_CAP_MAX_PCT,
  DEFAULT_EVENT_CAP_MIN_PCT,
  EVENT_MODIFIER_TARGETS,
  SYS_EVENT_GOLDEN_HOUR_ID,
  SYS_EVENT_NATIONAL_SUPPORT_ID,
} from '../../data/events';
import {
  getEventModifierTargetLabel,
  sanitizeEventCaps,
  sanitizeGameEvents,
} from '../../engine/events';
import { useI18n } from '../../i18n';
import type {
  AdminConfig,
  EventModifierTarget,
  GameEvent,
} from '../../types/game';
import { getEventLocalizedName } from '../../utils/eventUi';
import { AdminFieldHint } from './AdminFieldHint';

export interface EventCapsAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  onFlash?: (msg: string) => void;
}

function formatSignedPct(pct: number): string {
  const safe = Number.isFinite(pct) ? Math.round(pct * 100) / 100 : 0;
  return `${safe >= 0 ? `+${safe}` : safe}%`;
}

function sumCreditsPercent(ev: GameEvent | undefined): number {
  if (!ev) return 0;
  let sum = 0;
  for (const mod of ev.modifiers) {
    if (mod.target !== 'credits') continue;
    if (mod.side !== 'player' && mod.side !== 'both') continue;
    if (Number.isFinite(mod.percent)) {
      sum += mod.percent;
    }
  }
  return sum;
}

export function EventCapsAdminBlock({
  adminConfig,
  adminUpdateConfig,
  onFlash,
}: EventCapsAdminBlockProps) {
  const { t, lang } = useI18n();
  const caps = useMemo(
    () => sanitizeEventCaps(adminConfig.eventCaps),
    [adminConfig.eventCaps]
  );
  const events = useMemo(
    () => sanitizeGameEvents(adminConfig.events),
    [adminConfig.events]
  );
  const [rawEdits, setRawEdits] = useState<Record<string, string>>({});

  const updateCapField = (
    target: EventModifierTarget,
    field: 'maxPct' | 'minPct',
    rawValue: string
  ) => {
    const key = `${target}:${field}`;
    setRawEdits((prev) => ({ ...prev, [key]: rawValue }));

    const trimmed = rawValue.trim();
    if (!trimmed || trimmed === '-') return;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) return;

    const current = caps[target];
    const nextRule =
      field === 'maxPct'
        ? {
            maxPct: Math.max(0, Math.min(DEFAULT_EVENT_CAP_MAX_PCT, parsed)),
            minPct: current.minPct,
          }
        : {
            maxPct: current.maxPct,
            minPct: Math.max(DEFAULT_EVENT_CAP_MIN_PCT, Math.min(0, parsed)),
          };

    adminUpdateConfig({
      eventCaps: sanitizeEventCaps({
        ...caps,
        [target]: nextRule,
      }),
    });
  };

  const clearRawEdit = (target: EventModifierTarget, field: 'maxPct' | 'minPct') => {
    const key = `${target}:${field}`;
    setRawEdits((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const goldenEv = events.find((e) => e.id === SYS_EVENT_GOLDEN_HOUR_ID);
  const nationalEv = events.find((e) => e.id === SYS_EVENT_NATIONAL_SUPPORT_ID);
  const goldenName = goldenEv
    ? getEventLocalizedName(goldenEv, lang)
    : lang === 'vi'
      ? 'Giờ vàng'
      : 'Golden Hour';
  const nationalName = nationalEv
    ? getEventLocalizedName(nationalEv, lang)
    : lang === 'vi'
      ? 'Trợ cấp quốc gia'
      : 'National subsidy';
  const goldenPct = goldenEv ? sumCreditsPercent(goldenEv) : 100;
  const nationalPct = nationalEv ? sumCreditsPercent(nationalEv) : 200;
  const rawCreditsTotal = goldenPct + nationalPct;
  const creditsCap = caps.credits;
  const cappedCreditsTotal = Math.max(
    creditsCap.minPct,
    Math.min(creditsCap.maxPct, rawCreditsTotal)
  );
  const isCapped = cappedCreditsTotal !== rawCreditsTotal;
  const liveExampleText = isCapped
    ? t('admin.eventCaps.liveExampleCapped', {
        goldenName,
        goldenPct: formatSignedPct(goldenPct),
        nationalName,
        nationalPct: formatSignedPct(nationalPct),
        finalPct: formatSignedPct(cappedCreditsTotal),
        capPct: formatSignedPct(cappedCreditsTotal),
      })
    : t('admin.eventCaps.liveExample', {
        goldenName,
        goldenPct: formatSignedPct(goldenPct),
        nationalName,
        nationalPct: formatSignedPct(nationalPct),
        finalPct: formatSignedPct(cappedCreditsTotal),
      });

  return (
    <div className="space-y-3 min-w-0" data-testid="admin-event-caps-block">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AdminFieldHint
          testId="admin-event-caps-hint"
          text={t('admin.eventCaps.unlimitedHint')}
        />
        <button
          type="button"
          data-testid="admin-event-caps-reset"
          onClick={() => {
            setRawEdits({});
            adminUpdateConfig({ eventCaps: cloneDefaultEventCaps() });
            onFlash?.(t('admin.eventCaps.resetFlash'));
          }}
          className="min-h-[32px] px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t('admin.eventCaps.resetBtn')}</span>
        </button>
      </div>

      <div
        data-testid="admin-event-caps-table-wrap"
        className="w-full max-w-full overflow-x-auto rounded border border-slate-800 bg-slate-950/60"
      >
        <table className="w-full min-w-[320px] border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-300">
              <th className="text-left font-semibold px-2.5 py-2">
                {t('admin.eventCaps.colTarget')}
              </th>
              <th className="text-left font-semibold px-2 py-2">
                {t('admin.eventCaps.colMax')}
              </th>
              <th className="text-left font-semibold px-2 py-2">
                {t('admin.eventCaps.colMin')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {EVENT_MODIFIER_TARGETS.map((target) => {
              const rule = caps[target];
              const maxKey = `${target}:maxPct`;
              const minKey = `${target}:minPct`;
              const maxVal =
                maxKey in rawEdits ? rawEdits[maxKey] : String(rule.maxPct);
              const minVal =
                minKey in rawEdits ? rawEdits[minKey] : String(rule.minPct);

              return (
                <tr key={target} data-testid={`admin-event-cap-row-${target}`}>
                  <td className="px-2.5 py-1.5 font-medium text-slate-200 whitespace-nowrap">
                    {getEventModifierTargetLabel(target, lang)}
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="number"
                      min={0}
                      max={DEFAULT_EVENT_CAP_MAX_PCT}
                      data-testid={`admin-event-cap-max-${target}`}
                      value={maxVal}
                      onChange={(e) =>
                        updateCapField(target, 'maxPct', e.target.value)
                      }
                      onBlur={() => clearRawEdit(target, 'maxPct')}
                      className="w-28 h-7 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="number"
                      min={DEFAULT_EVENT_CAP_MIN_PCT}
                      max={0}
                      data-testid={`admin-event-cap-min-${target}`}
                      value={minVal}
                      onChange={(e) =>
                        updateCapField(target, 'minPct', e.target.value)
                      }
                      onBlur={() => clearRawEdit(target, 'minPct')}
                      className="w-24 h-7 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div
        data-testid="admin-event-caps-live-example"
        className="p-2 rounded border border-slate-800 bg-slate-900/70 text-[11px] text-sky-300 leading-snug break-words"
      >
        {liveExampleText}
      </div>
    </div>
  );
}
