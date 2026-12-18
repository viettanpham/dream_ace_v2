import { useEffect, useRef, useState } from 'react';
import {
  extractGuardianNationName,
  sanitizeCapitalGuardianConfig,
} from '../engine/capitalGuardian';
import { useI18n } from '../i18n';
import { useGameStore } from '../store/useGameStore';
import type {
  BattleState,
  CapitalGuardianConfig,
  CapitalGuardianOverlordModeId,
} from '../types/game';
import {
  getGuardianModeGlowStyle,
  getGuardianOverlordModeName,
  getGuardianOverlordModeText,
} from '../utils/guardianDisplay';

export const GUARDIAN_BANNER_DURATION_MS = 3000;

export interface GuardianBannerItem {
  id: string;
  mode: CapitalGuardianOverlordModeId;
  modeName: string;
  flavour: string;
}

export interface GuardianBannerProps {
  battle: Pick<BattleState, 'units' | 'log'>;
  capitalGuardianCfg?: Partial<CapitalGuardianConfig> | null;
  durationMs?: number;
}

function inferModeIdFromName(
  modeName: string,
  cfg: CapitalGuardianConfig
): CapitalGuardianOverlordModeId {
  const normalized = modeName.trim().toUpperCase();
  const matched = cfg.overlord.find(
    (s) => s.nameVi.trim().toUpperCase() === normalized
  );
  if (matched) return matched.id;
  if (normalized.includes('GOD')) return 'god';
  if (normalized.includes('GOLDEN')) return 'golden';
  return 'silver';
}

export function GuardianBanner({
  battle,
  capitalGuardianCfg,
  durationMs = GUARDIAN_BANNER_DURATION_MS,
}: GuardianBannerProps) {
  const { lang, t } = useI18n();
  const storeCfg = useGameStore((s) => s.adminConfig.capitalGuardian);
  const cfg = sanitizeCapitalGuardianConfig(capitalGuardianCfg ?? storeCfg);

  const [queue, setQueue] = useState<GuardianBannerItem[]>([]);
  const [active, setActive] = useState<GuardianBannerItem | null>(null);

  const seenLogIdsRef = useRef<Set<string>>(new Set());
  const prevModesRef = useRef<Map<string, CapitalGuardianOverlordModeId | null>>(
    new Map()
  );
  const mountedRef = useRef(false);
  const seqRef = useRef(0);

  useEffect(() => {
    const additions: GuardianBannerItem[] = [];
    const loggedActorModes = new Set<string>();

    // 1. Detect newly added BR-16b log.guardianOverlordMode entries
    for (const entry of battle.log) {
      if (entry.templateKey !== 'log.guardianOverlordMode') continue;
      if (seenLogIdsRef.current.has(entry.id)) continue;
      seenLogIdsRef.current.add(entry.id);

      const modeName = String(entry.params?.modeName ?? '').trim() || 'SILVER MODE';
      const modeId = inferModeIdFromName(modeName, cfg);
      const actorName = String(entry.params?.actorName ?? entry.actorName ?? '');
      const nation = extractGuardianNationName(actorName);
      const flavour =
        lang === 'en'
          ? String(
              entry.params?.modeTextEn ??
                getGuardianOverlordModeText(modeId, 'en', cfg, nation)
            )
          : String(
              entry.params?.modeTextVi ??
                getGuardianOverlordModeText(modeId, 'vi', cfg, nation)
            );
      if (actorName) {
        loggedActorModes.add(`${actorName}:${modeId}`);
      }
      seqRef.current += 1;
      additions.push({
        id: `gb_log_${entry.id}_${seqRef.current}`,
        mode: modeId,
        modeName,
        flavour,
      });
    }

    // 2. Also detect unit.guardianOverlordMode transitions (if triggered without a log entry)
    const nextModes = new Map<string, CapitalGuardianOverlordModeId | null>();
    for (const u of battle.units) {
      if (!u.isGuardian) continue;
      const curMode = u.guardianOverlordMode ?? null;
      nextModes.set(u.id, curMode);
      if (mountedRef.current) {
        const prevMode = prevModesRef.current.get(u.id) ?? null;
        if (
          curMode !== null &&
          curMode !== prevMode &&
          !loggedActorModes.has(`${u.name}:${curMode}`)
        ) {
          const modeName =
            getGuardianOverlordModeName(curMode, cfg) ?? 'SILVER MODE';
          const flavour = getGuardianOverlordModeText(
            curMode,
            lang,
            cfg,
            extractGuardianNationName(u.name)
          );
          seqRef.current += 1;
          additions.push({
            id: `gb_unit_${u.id}_${curMode}_${seqRef.current}`,
            mode: curMode,
            modeName,
            flavour,
          });
        }
      }
    }
    prevModesRef.current = nextModes;
    mountedRef.current = true;

    if (additions.length > 0) {
      setQueue((prev) => [...prev, ...additions]);
    }
  }, [battle.log, battle.units, cfg, lang]);

  // Promote next queued banner when nothing is active
  useEffect(() => {
    if (active || queue.length === 0) return;
    const [next, ...rest] = queue;
    setActive(next);
    setQueue(rest);
  }, [active, queue]);

  // Auto-dismiss after 3s
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => {
      setActive(null);
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [active, durationMs]);

  if (!active) return null;

  const glowStyle = getGuardianModeGlowStyle(active.mode);

  return (
    <div
      data-testid="guardian-banner"
      data-guardian-mode={active.mode}
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,420px)] px-2"
    >
      <div
        style={glowStyle}
        className="rounded-xl border-2 bg-[#070E1A]/95 px-4 py-2.5 text-center shadow-2xl backdrop-blur-sm"
      >
        <div
          data-testid="guardian-banner-title"
          className={`font-display text-[14px] font-extrabold tracking-wider uppercase ${
            active.mode === 'god'
              ? 'text-white'
              : active.mode === 'golden'
              ? 'text-amber-300'
              : 'text-slate-200'
          }`}
        >
          {t('guardian.banner.title', { mode: active.modeName })}
        </div>
        <div
          data-testid="guardian-banner-flavour"
          className="mt-0.5 max-h-36 overflow-y-auto break-words pointer-events-auto text-[12px] leading-snug text-slate-200"
        >
          {active.flavour}
        </div>
      </div>
    </div>
  );
}
