import { Mail } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  listAutoDeployEntries,
  type AutoDeployAllResult,
  type AutoDeployKind,
} from '../engine/autoDeployAll';
import { sanitizeAutoMissionsConfig } from '../engine/autoMissions';
import { useI18n } from '../i18n';
import { useGameStore } from '../store/useGameStore';
import { BottomSheet } from './BottomSheet';
import { BtnIcon } from './BtnIcon';
import { getInboxBadgeState, useQuickInboxStore } from './QuickInboxDialog';
import { isInboxAvailable } from './SidebarNav';

const KINDS: readonly AutoDeployKind[] = ['mission', 'pirate', 'patrol'];
// The button tones are see-through: the dark wrapper keeps map names from shining through
const BACKING = 'rounded-lg bg-[#0A0F1A] shadow-lg';
const BTN =
  'min-h-[40px] px-3 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer';

/** Buttons that float on the map: dispatch at every base, and the inbox. */
export function MapQuickActions({ compact }: { compact: boolean }) {
  const { t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const startEverywhere = useGameStore((s) => s.startAutoRunsEverywhere);
  const openInbox = useQuickInboxStore((s) => s.open);
  const [open, setOpen] = useState(false);
  // Bases already patrol on a schedule, so patrols are an extra the player opts into
  const [picked, setPicked] = useState<readonly AutoDeployKind[]>(['mission', 'pirate']);
  const [result, setResult] = useState<Omit<AutoDeployAllResult, 'pilot'> | null>(null);

  const autoOn = sanitizeAutoMissionsConfig(adminConfig.autoMissions).switchOn;
  const counts = useMemo(() => {
    const out: Record<AutoDeployKind, { jobs: number; bases: Set<string> }> = {
      mission: { jobs: 0, bases: new Set() },
      pirate: { jobs: 0, bases: new Set() },
      patrol: { jobs: 0, bases: new Set() },
    };
    for (const { ref } of listAutoDeployEntries(pilot, adminConfig)) {
      out[ref.kind].jobs += 1;
      out[ref.kind].bases.add(ref.sectorId);
    }
    return out;
  }, [pilot, adminConfig]);
  const urgentJobs = counts.mission.jobs + counts.pirate.jobs;
  const pickedJobs = picked.reduce((n, k) => n + counts[k].jobs, 0);
  const letters = getInboxBadgeState(pilot);

  const close = () => {
    setOpen(false);
    setResult(null);
  };
  const toggle = (kind: AutoDeployKind) => {
    setResult(null);
    setPicked((prev) =>
      prev.includes(kind) ? prev.filter((k) => k !== kind) : [...prev, kind]
    );
  };

  return (
    <>
      <div
        data-testid="map-quick-actions"
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute top-2 left-2 z-10 flex flex-wrap items-center gap-1.5"
      >
        {autoOn && (
          <div className={BACKING}>
            <button
              type="button"
              data-tone="auto"
              data-testid="map-auto-everywhere-btn"
              onClick={() => setOpen(true)}
              className={`${BTN} border-violet-400/60 bg-[#1B1638] text-violet-100`}
            >
              <BtnIcon n="auto" />
              {t(compact ? 'map.autoAll.btnShort' : 'map.autoAll.btn', { n: urgentJobs })}
            </button>
          </div>
        )}
        {isInboxAvailable(adminConfig) && (
          <div className={BACKING}>
            <button
              type="button"
              data-tone="see"
              data-testid="map-inbox-btn"
              onClick={openInbox}
              className={`${BTN} ${
                letters.hasUrgent
                  ? 'border-rose-400/80 bg-[#3B0F1D] text-rose-100'
                  : 'border-blue-400/60 bg-[#0F1E38] text-blue-100'
              }`}
            >
              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
              {t('map.inboxBtn', { n: letters.waitingCount })}
            </button>
          </div>
        )}
      </div>

      <BottomSheet
        open={open}
        onClose={close}
        testId="map-auto-everywhere-dialog"
        title={t('map.autoAll.title')}
        footer={
          <button
            type="button"
            data-tone={result ? 'quiet' : 'auto'}
            data-testid="map-auto-everywhere-confirm"
            disabled={!result && pickedJobs === 0}
            onClick={() => (result ? close() : setResult(startEverywhere(picked)))}
            className="w-full min-h-[46px] rounded-lg border border-violet-400/60 bg-violet-500/20 text-violet-50 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {result ? (
              t('common.close')
            ) : (
              <>
                <BtnIcon n="auto" />
                {t('map.autoAll.confirm', { n: pickedJobs })}
              </>
            )}
          </button>
        }
      >
        <div className="space-y-2">
          {KINDS.map((kind) => {
            const on = picked.includes(kind);
            const { jobs, bases } = counts[kind];
            return (
              <label
                key={kind}
                className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer ${
                  on ? 'border-violet-400/60 bg-violet-500/10' : 'border-slate-700 bg-slate-900/60'
                }`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  data-testid={`map-auto-everywhere-${kind}`}
                  onChange={() => toggle(kind)}
                  className="mt-0.5 w-5 h-5 shrink-0 accent-violet-400"
                />
                <span className="min-w-0 text-[13px] leading-snug">
                  <span className="block font-bold text-slate-100">
                    {t(`map.autoAll.kind.${kind}`)}:{' '}
                    {jobs > 0
                      ? t('map.autoAll.count', { jobs, bases: bases.size })
                      : t('map.autoAll.none')}
                  </span>
                  <span className="block text-slate-400">{t(`map.autoAll.hint.${kind}`)}</span>
                </span>
              </label>
            );
          })}
          <p
            role="status"
            data-testid="map-auto-everywhere-result"
            className="text-sm text-slate-100 leading-snug min-h-[1.25rem]"
          >
            {result &&
              [
                result.started > 0
                  ? t('map.autoAll.done', { jobs: result.started, bases: result.bases })
                  : t('map.autoAll.doneNone'),
                result.noGear > 0 && t('map.autoAll.skippedGear', { n: result.noGear }),
                result.failed > 0 && t('map.autoAll.skippedOther', { n: result.failed }),
              ]
                .filter(Boolean)
                .join(' ')}
          </p>
        </div>
      </BottomSheet>
    </>
  );
}
