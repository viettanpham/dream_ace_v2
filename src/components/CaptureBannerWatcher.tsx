import { useEffect, useRef, useState } from 'react';
import { getActiveMap } from '../data/maps';
import { getEnemyIntelLevel } from '../engine/enemyFaction';
import { sanitizeNoticeDurationSec } from '../engine/migration';
import { getNationBuffBaseLabel } from '../engine/nationBuffs';
import { getSectorName, useI18n } from '../i18n';
import { useGameStore } from '../store/useGameStore';
import type {
  BaseFaction,
  NationBuffId,
  WorldNewsEntry,
} from '../types/game';
import { getBannerBackground } from '../utils/bannerStyle';
import { getEnemyNationName } from '../utils/battleDisplay';
import { localizeCatalogBaseNames } from '../utils/worldNewsFormat';
import {
  openEventMissionDialog,
  type EventMissionTarget,
} from './EventMissionDialog';

export const CAPTURE_BANNER_MAX_QUEUED = 5;

export interface CaptureBannerItem {
  key: string;
  kind?: 'capture' | 'nation_buff' | 'event_mission';
  sectorId: string;
  winnerFaction: BaseFaction;
  buffId?: NationBuffId;
  buffPhase?: 'on' | 'change' | 'off';
  fromRank?: number;
  toRank?: number;
  eventMessage?: string;
  eventTarget?: EventMissionTarget;
}

function sameNewsEntry(a: WorldNewsEntry, b: WorldNewsEntry): boolean {
  if (a === b) return true;
  return (
    a.day === b.day &&
    a.kind === b.kind &&
    a.sectorId === b.sectorId &&
    a.otherId === b.otherId &&
    a.params?.winnerFaction === b.params?.winnerFaction &&
    a.params?.cause === b.params?.cause &&
    a.params?.buffId === b.params?.buffId &&
    a.params?.faction === b.params?.faction &&
    a.params?.phase === b.params?.phase &&
    a.params?.toRank === b.params?.toRank &&
    a.params?.eventId === b.params?.eventId &&
    a.params?.subtype === b.params?.subtype &&
    a.params?.convoyId === b.params?.convoyId &&
    a.params?.shipmentId === b.params?.shipmentId &&
    a.params?.opId === b.params?.opId
  );
}

function findAppendedNews(
  prev: readonly WorldNewsEntry[],
  next: readonly WorldNewsEntry[]
): WorldNewsEntry[] {
  if (next.length === 0) return [];
  if (prev.length === 0) return [...next];
  const maxOverlap = Math.min(prev.length, next.length);
  for (let len = maxOverlap; len >= 1; len--) {
    let matches = true;
    for (let i = 0; i < len; i++) {
      if (!sameNewsEntry(prev[prev.length - len + i], next[i])) {
        matches = false;
        break;
      }
    }
    if (matches) {
      return next.slice(len);
    }
  }
  return [...next];
}

/**
 * BR-8 ITEM 4: Watches `pilot.worldNews` for NEW 'capture' entries (both sides, any cause),
 * queues during active battles, and shows a timed banner matching EventToastWatcher size/opacity/countdown.
 */
export function CaptureBannerWatcher() {
  const { lang, t } = useI18n();
  const screen = useGameStore((s) => s.screen);
  const battle = useGameStore((s) => s.battle);
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const selectSector = useGameStore((s) => s.selectSector);
  const requestMapFocus = useGameStore((s) => s.requestMapFocus);
  const setScreen = useGameStore((s) => s.setScreen);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const openBaseScreen = useGameStore((s) => s.openBaseScreen);

  const dismissSec = sanitizeNoticeDurationSec(adminConfig.noticeDurationSec);
  const bannerOpacityPct = adminConfig.ui?.bannerOpacityPct;
  const isBattleActive =
    screen === 'BATTLE' && Boolean(battle && !battle.summary);

  const [queue, setQueue] = useState<CaptureBannerItem[]>([]);
  const [visibleItem, setVisibleItem] = useState<CaptureBannerItem | null>(
    null
  );
  const [expanded, setExpanded] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number>(dismissSec);

  const prevNewsRef = useRef<WorldNewsEntry[] | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    const currentNews = pilot.worldNews ?? [];
    if (prevNewsRef.current === null) {
      prevNewsRef.current = [...currentNews];
      return;
    }

    const appended = findAppendedNews(prevNewsRef.current, currentNews);
    prevNewsRef.current = [...currentNews];

    const additions: CaptureBannerItem[] = [];
    for (const entry of appended) {
      if (entry.kind === 'capture') {
        seqRef.current += 1;
        const wfRaw = entry.params?.winnerFaction;
        const winnerFaction: BaseFaction =
          wfRaw === 'allied' || wfRaw === 'hostile' || wfRaw === 'neutral'
            ? wfRaw
            : 'hostile';
        additions.push({
          key: `capture:${entry.day}:${entry.sectorId}:${seqRef.current}`,
          kind: 'capture',
          sectorId: entry.sectorId,
          winnerFaction,
        });
      } else if (entry.kind === 'nation_buff') {
        seqRef.current += 1;
        const fRaw = entry.params?.faction;
        const winnerFaction: BaseFaction =
          fRaw === 'hostile' ? 'hostile' : 'allied';
        const rawBuffId = String(entry.params?.buffId ?? 'guard');
        const buffId: NationBuffId =
          rawBuffId === 'support' ||
          rawBuffId === 'momentum' ||
          rawBuffId === 'revenge'
            ? rawBuffId
            : 'guard';
        const pRaw = String(entry.params?.phase ?? 'on');
        const buffPhase: 'on' | 'change' | 'off' =
          pRaw === 'off' || pRaw === 'change' ? pRaw : 'on';
        additions.push({
          key: `nation_buff:${entry.day}:${buffId}:${seqRef.current}`,
          kind: 'nation_buff',
          sectorId: entry.sectorId ?? '',
          winnerFaction,
          buffId,
          buffPhase,
          fromRank: Number(entry.params?.fromRank ?? 0),
          toRank: Number(entry.params?.toRank ?? 0),
        });
      } else if (
        entry.kind === 'fleet_event' &&
        (entry.params?.subtype === 'start' || entry.params?.subtype === 'retreat') &&
        typeof entry.params?.eventId === 'string'
      ) {
        seqRef.current += 1;
        const subtype = String(entry.params.subtype);
        const bannerText =
          subtype === 'start' && typeof entry.params.banner === 'string'
            ? localizeCatalogBaseNames(
                entry.params.banner,
                lang,
                typeof entry.params.basesText === 'string'
                  ? entry.params.basesText
                  : undefined
              )
            : t('worldNews.fleet_event_retreat', {
                leader: String(entry.params.leaderName ?? ''),
                sector: (() => {
                  try {
                    return getSectorName(lang, entry.sectorId);
                  } catch {
                    return entry.sectorId;
                  }
                })(),
                pool: Number(entry.params.pool ?? 0),
                hpPct: Math.round(Number(entry.params.hpPct ?? 100)),
              });
        additions.push({
          key: `fleet_event:${entry.day}:${entry.params.eventId}:${subtype}:${seqRef.current}`,
          kind: 'event_mission',
          sectorId: entry.sectorId,
          winnerFaction: entry.params.faction === 'allied' ? 'allied' : 'hostile',
          eventMessage: bannerText,
          eventTarget: {
            kind: 'fleetEvent',
            eventId: entry.params.eventId,
            baseSectorId: entry.sectorId,
          },
        });
      } else if (
        entry.kind === 'convoy' &&
        (entry.params?.subtype === 'ambush' ||
          entry.params?.subtype === 'intercept_avail') &&
        typeof entry.params?.convoyId === 'string'
      ) {
        seqRef.current += 1;
        const isIntercept = entry.params.subtype === 'intercept_avail';
        const secLabel = (() => {
          try {
            return getSectorName(lang, entry.sectorId);
          } catch {
            return entry.sectorId;
          }
        })();
        additions.push({
          key: `convoy:${entry.day}:${entry.params.convoyId}:${seqRef.current}`,
          kind: 'event_mission',
          sectorId: entry.sectorId,
          winnerFaction: isIntercept ? 'allied' : 'hostile',
          eventMessage: t(
            isIntercept
              ? 'eventBanner.convoyIntercept'
              : 'eventBanner.convoyAmbush',
            { sector: secLabel }
          ),
          eventTarget: {
            kind: 'convoy',
            convoyId: entry.params.convoyId,
            baseSectorId: entry.sectorId,
          },
        });
      } else if (
        entry.kind === 'gear_shipment' &&
        (entry.params?.type === 'ambush' || entry.params?.subtype === 'ambush') &&
        typeof entry.params?.shipmentId === 'string' &&
        entry.params?.faction !== 'hostile'
      ) {
        seqRef.current += 1;
        const secLabel = (() => {
          try {
            return getSectorName(lang, entry.sectorId);
          } catch {
            return entry.sectorId;
          }
        })();
        additions.push({
          key: `gship:${entry.day}:${entry.params.shipmentId}:${seqRef.current}`,
          kind: 'event_mission',
          sectorId: entry.sectorId,
          winnerFaction: 'hostile',
          eventMessage: t('eventBanner.gearShipmentAmbush', { sector: secLabel }),
          eventTarget: {
            kind: 'gearShipment',
            shipmentId: entry.params.shipmentId,
            baseSectorId: entry.sectorId,
          },
        });
      } else if (
        entry.kind === 'world_op' &&
        entry.params?.opKind === 'phan_cong'
      ) {
        seqRef.current += 1;
        const secLabel = (() => {
          try {
            return getSectorName(lang, entry.sectorId);
          } catch {
            return entry.sectorId;
          }
        })();
        additions.push({
          key: `phan_cong:${entry.day}:${entry.sectorId}:${seqRef.current}`,
          kind: 'event_mission',
          sectorId: entry.sectorId,
          winnerFaction: entry.params?.faction === 'hostile' ? 'hostile' : 'allied',
          eventMessage: t('eventBanner.counterAttack', { sector: secLabel }),
          eventTarget: {
            kind: 'counterAttack',
            opId:
              typeof entry.params?.opId === 'string'
                ? entry.params.opId
                : undefined,
            baseSectorId: entry.sectorId,
          },
        });
      }
    }

    if (additions.length > 0) {
      setQueue((prev) => {
        const combined = [...prev, ...additions];
        return combined.length > CAPTURE_BANNER_MAX_QUEUED
          ? combined.slice(combined.length - CAPTURE_BANNER_MAX_QUEUED)
          : combined;
      });
    }
  }, [pilot.worldNews, lang, t]);

  useEffect(() => {
    if (visibleItem || queue.length === 0) return;
    if (isBattleActive) {
      const eventIdx = queue.findIndex((item) => item.kind === 'event_mission');
      if (eventIdx < 0) return;
      const chosen = queue[eventIdx];
      setVisibleItem(chosen);
      setQueue(queue.filter((_, i) => i !== eventIdx));
      return;
    }
    const [next, ...rest] = queue;
    setVisibleItem(next);
    setExpanded(false);
    setQueue(rest);
  }, [isBattleActive, visibleItem, queue]);

  const canShowDuringBattle = visibleItem?.kind === 'event_mission';

  useEffect(() => {
    if ((isBattleActive && !canShowDuringBattle) || !visibleItem || dismissSec <= 0) {
      setRemainingSec(0);
      return;
    }
    setRemainingSec(dismissSec);
    const interval = window.setInterval(() => {
      setRemainingSec((prev) => (prev > 1 ? prev - 1 : 1));
    }, 1000);
    const timer = window.setTimeout(() => {
      setVisibleItem(null);
    }, dismissSec * 1000);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timer);
    };
  }, [isBattleActive, canShowDuringBattle, visibleItem, dismissSec]);

  if (!visibleItem || (isBattleActive && !canShowDuringBattle)) return null;

  const isEventMissionBanner = visibleItem.kind === 'event_mission';
  const isNationBuffBanner = visibleItem.kind === 'nation_buff';
  const isOurBanner = visibleItem.winnerFaction === 'allied';
  const ourNationName =
    t('command.overview.vssLeaderSubtitle') || 'Liên Minh VSS';
  const enemyNationName =
    getEnemyNationName(pilot, adminConfig?.mapPack, getActiveMap()) ||
    t('worldNews.captureFactionHostile');
  const nationName = isOurBanner ? ourNationName : enemyNationName;

  let sectorName = visibleItem.sectorId;
  if (visibleItem.sectorId) {
    try {
      sectorName = getSectorName(lang, visibleItem.sectorId);
    } catch {
      sectorName = visibleItem.sectorId;
    }
  }

  const baseFaction = visibleItem.sectorId
    ? pilot.baseStates?.[visibleItem.sectorId]?.faction
    : undefined;
  const intelLevel = visibleItem.sectorId
    ? getEnemyIntelLevel(pilot, visibleItem.sectorId)
    : 0;
  const isBaseVisible = Boolean(
    visibleItem.sectorId && (baseFaction === 'allied' || intelLevel >= 1)
  );

  const nationBuffText = isNationBuffBanner
    ? (() => {
        const buff = getNationBuffBaseLabel(visibleItem.buffId ?? 'guard', lang);
        if (visibleItem.buffPhase === 'off') {
          return t('worldNews.nationBuff_off', { nation: nationName, buff });
        }
        if (visibleItem.buffPhase === 'change') {
          return t('worldNews.nationBuff_change', {
            nation: nationName,
            buff,
            from: visibleItem.fromRank ?? 0,
            to: visibleItem.toRank ?? 0,
          });
        }
        return t('worldNews.nationBuff_on', {
          nation: nationName,
          buff,
          rank: visibleItem.toRank ?? 1,
        });
      })()
    : '';

  const template = isNationBuffBanner
    ? ''
    : t(isOurBanner ? 'captureBanner.alliedWon' : 'captureBanner.enemyWon', {
        nation: nationName,
        sector: '__SECTOR__',
      });
  const parts = isNationBuffBanner ? [] : template.split('__SECTOR__');
  const iconName = isNationBuffBanner
    ? 'shield'
    : isOurBanner
      ? 'military_tech'
      : 'crisis_alert';

  const handleBannerClick = () => {
    if (isEventMissionBanner && visibleItem.eventTarget) {
      openEventMissionDialog(visibleItem.eventTarget);
      setVisibleItem(null);
      return;
    }
    if (!isBaseVisible || !visibleItem.sectorId) return;
    openBaseScreen(null);
    selectSector(visibleItem.sectorId);
    requestMapFocus(visibleItem.sectorId);
    setScreen('HANGAR');
    setActiveTab('map');
    setVisibleItem(null);
  };

  const clickable = isEventMissionBanner || isBaseVisible;

  return (
    <div
      role="status"
      data-testid="capture-banner"
      data-kind={visibleItem.kind ?? 'capture'}
      data-winner={visibleItem.winnerFaction}
      data-expanded={expanded ? 'true' : 'false'}
      onClick={clickable ? handleBannerClick : () => setExpanded((prev) => !prev)}
      style={{
        backgroundColor: getBannerBackground(
          bannerOpacityPct,
          isEventMissionBanner
            ? '120, 53, 15'
            : isOurBanner
              ? '6, 78, 59'
              : '154, 52, 18'
        ),
      }}
      className={`fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4 left-1/2 -translate-x-1/2 ${
        isEventMissionBanner ? 'z-[80]' : 'z-[51]'
      } w-max max-w-[min(92vw,26rem)] rounded-lg border px-3.5 py-2 text-xs shadow-lg flex items-center gap-2.5 text-left ${
        isEventMissionBanner
          ? 'border-amber-400/85 text-amber-50'
          : isOurBanner
            ? 'border-emerald-400/80 text-emerald-50'
            : 'border-orange-400/80 text-orange-50'
      } cursor-pointer ${clickable ? 'hover:brightness-110' : ''}`}
    >
      <span
        data-testid="capture-banner-icon"
        aria-hidden="true"
        className={`material-symbols-outlined text-[18px] leading-none select-none shrink-0 ${
          isEventMissionBanner
            ? 'text-amber-300'
            : isOurBanner
              ? 'text-emerald-300'
              : 'text-orange-200'
        }`}
      >
        {isEventMissionBanner ? 'campaign' : iconName}
      </span>

      <span
        className={`min-w-0 flex-1 break-words leading-snug ${
          expanded ? '' : 'line-clamp-2 md:line-clamp-none'
        }`}
      >
        {isEventMissionBanner ? (
          <span className="flex flex-col gap-0.5">
            <span data-testid="capture-banner-event-text" className="font-semibold">
              {visibleItem.eventMessage}
            </span>
            <span
              data-testid="capture-banner-click-hint"
              className="text-[11px] font-bold underline decoration-amber-300/80 text-amber-200"
            >
              {t('eventBanner.clickToViewMission')}
            </span>
          </span>
        ) : isNationBuffBanner ? (
          <span data-testid="capture-banner-nation-buff">{nationBuffText}</span>
        ) : (
          <>
            {parts[0]}
            <span
              data-testid="capture-banner-sector"
              className={
                isBaseVisible
                  ? 'font-bold underline decoration-current/60'
                  : 'font-semibold text-slate-400'
              }
            >
              {sectorName}
            </span>
            {parts.slice(1).join(sectorName)}
          </>
        )}
        {dismissSec > 0 && remainingSec > 0 && (
          <span
            data-testid="capture-banner-countdown"
            className={`ml-1.5 font-mono-nums text-[11px] whitespace-nowrap ${
              isOurBanner ? 'text-emerald-200/90' : 'text-orange-200/90'
            }`}
          >
            ({t('eventUi.toastAutoClose', { sec: remainingSec })})
          </span>
        )}
      </span>

      <button
        type="button"
        data-testid="capture-banner-close"
        onClick={(e) => {
          e.stopPropagation();
          setVisibleItem(null);
        }}
        aria-label="Close"
        className="text-white/75 hover:text-white px-1 cursor-pointer shrink-0"
      >
        ×
      </button>
    </div>
  );
}
