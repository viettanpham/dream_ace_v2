import { getActiveMap, getMapNodes } from '../data/maps';
import { LEGACY_SECURITY_BAND_LABELS } from '../engine/baseLifeConfig';
import { formatDotNumber } from '../engine/baseProduction';
import { sanitizeWorldTimeConfig } from '../engine/migration';
import { getNationBuffBaseLabel } from '../engine/nationBuffs';
import { getAlliedNationName } from '../engine/nationPolicies';
import { getSectorName } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import type {
  BaseLifeSecurityBand,
  Language,
  NationBuffId,
  WorldNewsEntry,
  WorldTimeConfig,
} from '../types/game';
import { getEnemyNationName } from './battleDisplay';
import { formatWorldDateFull, formatWorldMonthYear } from './worldDateFormat';

export function localizeCatalogBaseNames(
  text: string,
  lang: Language,
  rawBasesText?: string
): string {
  if (!text) return text;
  const nodes = getMapNodes();
  const byCatalogName = new Map<string, string>();
  for (const n of nodes) {
    if (!n.name) continue;
    let localized = n.name;
    try {
      localized = getSectorName(lang, n.id) || n.name;
    } catch {
      localized = n.name;
    }
    if (localized !== n.name) {
      byCatalogName.set(n.name, localized);
    }
  }
  if (rawBasesText && rawBasesText.trim().length > 0 && text.includes(rawBasesText)) {
    const replaced = rawBasesText
      .split(',')
      .map((part) => {
        const trimmed = part.trim();
        return byCatalogName.get(trimmed) ?? trimmed;
      })
      .join(', ');
    return text.replace(rawBasesText, replaced);
  }
  let out = text;
  const entries = [...byCatalogName.entries()].sort(
    (a, b) => b[0].length - a[0].length
  );
  for (const [eng, loc] of entries) {
    if (out.includes(eng)) {
      out = out.split(eng).join(loc);
    }
  }
  return out;
}

export type WorldNewsTranslateFn = (
  key: TranslationKey,
  params?: Record<string, string | number>
) => string;

export interface FormatWorldNewsOptions {
  lang: Language;
  t: WorldNewsTranslateFn;
  bands: readonly BaseLifeSecurityBand[];
  startYear?: number;
  worldTime?: Partial<WorldTimeConfig> | null;
}

export function formatWorldNewsParts(
  entry: WorldNewsEntry,
  opts: FormatWorldNewsOptions
): { dateText: string; bodyText: string } {
  const { lang, t, bands } = opts;
  const effectiveWorldTime: Partial<WorldTimeConfig> | undefined =
    opts.worldTime !== undefined && opts.worldTime !== null
      ? opts.startYear !== undefined && opts.worldTime.startYear === undefined
        ? { ...opts.worldTime, startYear: opts.startYear }
        : opts.worldTime
      : opts.startYear !== undefined
      ? { startYear: opts.startYear }
      : undefined;
  const startYear =
    sanitizeWorldTimeConfig(effectiveWorldTime).startYear ?? 2150;
  const safeSectorName = (id: string) => {
    try {
      return getSectorName(lang, id);
    } catch {
      return id;
    }
  };
  const sector = safeSectorName(entry.sectorId);
  const other = entry.otherId ? safeSectorName(entry.otherId) : '';
  const params = entry.params ?? {};
  const dateText =
    typeof entry.day === 'number' && Number.isFinite(entry.day)
      ? formatWorldDateFull(entry.day, effectiveWorldTime, lang)
      : t('map.life.intelDayPrefix', { day: entry.day });
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const bandLabel = (bandKey: unknown) => {
    const k = String(bandKey ?? '');
    const found = bands.find((b) => b.key === k);
    if (found) {
      return lang === 'en' ? found.labelEn : found.labelVi;
    }
    const legacy = LEGACY_SECURITY_BAND_LABELS[k];
    if (legacy) {
      return lang === 'en' ? legacy.labelEn : legacy.labelVi;
    }
    return k;
  };

  let body: string;
  switch (entry.kind) {
    case 'security_band':
      body = t('worldNews.security_band', {
        sector,
        fromBand: bandLabel(params.fromBand),
        toBand: bandLabel(params.toBand),
        score: Number(params.score ?? 0),
      });
      break;
    case 'pop_milestone': {
      const fromPct =
        typeof params.fromPct === 'number' ? params.fromPct : undefined;
      const toPct = Number(params.toPct ?? 0);
      const isDown =
        params.direction === 'down' ||
        (params.direction !== 'up' &&
          ((fromPct !== undefined && toPct < fromPct) || toPct <= 0));
      const pop = Number(params.pop ?? 0).toLocaleString(locale);
      if (isDown) {
        const upperBound = Math.min(100, Math.max(10, toPct + 10));
        body = t('worldNews.pop_milestone_down', {
          sector,
          upperBound,
          pop,
        });
      } else {
        body = t('worldNews.pop_milestone', {
          sector,
          toPct: Math.max(10, toPct),
          pop,
        });
      }
      break;
    }
    case 'supply_low':
      body = t('worldNews.supply_low', {
        sector,
        supply: Number(params.supply ?? 0),
      });
      break;
    case 'skirmish':
      body =
        params.winner === 'allied'
          ? t('map.life.skirmishLineWin', { sector, other })
          : t('map.life.skirmishLineLose', {
              sector,
              other,
              shieldLost: Number(params.shieldLost ?? 0),
            });
      break;
    case 'raid':
      if (params.outcome === 'started') {
        body = t('worldNews.raid_started', {
          sector,
          other,
          days: Number(params.musterDays ?? 0),
        });
      } else if (params.outcome === 'auto_win') {
        body = t('worldNews.raid_auto_win', { sector });
      } else if (params.outcome === 'auto_lose') {
        body = t('worldNews.raid_auto_lose', {
          sector,
          shieldLost: Number(params.shieldLost ?? 0),
        });
      } else {
        body = t('map.life.intelFallback', { sector, kind: entry.kind });
      }
      break;
    case 'garrison':
      body = t('worldNews.garrison_battle', {
        sector,
        damaged: Number(params.damaged ?? 0),
        lost: Number(params.lost ?? 0),
      });
      break;
    case 'building':
      if (params.type === 'auto_expansion') {
        body = t('worldNews.building_auto_expansion', {
          level: Number(params.level ?? 1),
          cost: Number(params.cost ?? 0).toLocaleString(locale),
        });
      } else if (params.type === 'auto_build') {
        const list = String(
          lang === 'en'
            ? (params.listEn ?? params.listVi ?? '')
            : (params.listVi ?? params.listEn ?? '')
        );
        body = t('worldNews.building_auto_build', {
          sector,
          list,
          cost: Number(params.cost ?? 0).toLocaleString(locale),
        });
      } else if (params.type === 'gov_policy') {
        const policyLabel = (id: unknown): string => {
          const key = String(id ?? '');
          if (key === 'khan_cap') return t('govPolicy.name.khan_cap');
          if (key === 'tiet_kiem') return t('govPolicy.name.tiet_kiem');
          if (key === 'quoc_phong') return t('govPolicy.name.quoc_phong');
          if (key === 'phat_trien') return t('govPolicy.name.phat_trien');
          if (key === 'auto_off') return t('govPolicy.name.auto_off');
          return key;
        };
        const reasonLabel = (r: unknown): string => {
          const key = String(r ?? 'attack');
          if (key === 'siege_hp') return t('govPolicy.reason.siege_hp');
          if (key === 'supply') return t('govPolicy.reason.supply');
          if (key === 'situation') return t('govPolicy.reason.situation');
          return t('govPolicy.reason.attack');
        };
        const ev = String(params.event ?? '');
        if (ev === 'enter_emergency') {
          const reason = reasonLabel(params.reason);
          if (params.manualPolicy) {
            body = t('worldNews.building_gov_enter_emergency_manual', {
              reason,
              manual: policyLabel(params.manualPolicy),
            });
          } else {
            body = t('worldNews.building_gov_enter_emergency', { reason });
          }
        } else if (ev === 'switched_emergency') {
          body = t('worldNews.building_gov_switched_emergency', {
            policy: policyLabel(params.policy),
          });
        } else if (ev === 'leave_emergency_commander') {
          body = t('worldNews.building_gov_leave_emergency_commander', {
            policy: policyLabel(params.policy),
          });
        } else if (ev === 'leave_emergency_auto') {
          body = t('worldNews.building_gov_leave_emergency_auto', {
            policy: policyLabel(params.policy),
          });
        } else if (ev === 'manual_expired') {
          body = t('worldNews.building_gov_manual_expired');
        } else {
          body = t('worldNews.building_gov_policy_change', {
            sector,
            policy: policyLabel(params.policy),
          });
        }
      } else if (params.type === 'gov_month') {
        const baseBody = t('worldNews.building_gov_month', {
          month: Number(params.month ?? 1),
          bases: Number(params.bases ?? 0).toLocaleString(locale),
          builds: Number(params.builds ?? 0).toLocaleString(locale),
          spentCr: Number(params.spentCr ?? 0).toLocaleString(locale),
          aids: Number(params.aids ?? 0).toLocaleString(locale),
          aidCr: Number(params.aidCr ?? 0).toLocaleString(locale),
        });
        const levelSummary = String(
          lang === 'en'
            ? (params.aidLevelSummaryEn ?? params.aidLevelSummaryVi ?? '')
            : (params.aidLevelSummaryVi ?? params.aidLevelSummaryEn ?? '')
        );
        body = levelSummary ? `${baseBody} [${levelSummary}]` : baseBody;
      } else if (params.type === 'gov_aid') {
        const lvlKey = String(params.aidLevel ?? 'cao');
        const levelKey =
          lvlKey === 'khan_cap'
            ? 'govAid.level.khan_cap'
            : lvlKey === 'binh_thuong'
              ? 'govAid.level.binh_thuong'
              : lvlKey === 'thap'
                ? 'govAid.level.thap'
                : 'govAid.level.cao';
        const level = t(levelKey);
        const amount = Number(params.cost ?? 0).toLocaleString(locale);
        const detail = String(
          lang === 'en'
            ? (params.listEn ?? params.listVi ?? '')
            : (params.listVi ?? params.listEn ?? '')
        );
        body = detail
          ? t('worldNews.building_gov_aid_detail', {
              level,
              amount,
              detail,
            })
          : t('worldNews.building_gov_aid_line', {
              level,
              amount,
            });
      } else if (params.type === 'gov_emergency_aid') {
        const list = String(
          lang === 'en'
            ? (params.listEn ?? params.listVi ?? '')
            : (params.listVi ?? params.listEn ?? '')
        );
        const reliefNum = Number(params.reliefCr ?? 0);
        const reliefStr =
          reliefNum > 0 ? `${reliefNum.toLocaleString(locale)} CR` : '';
        const detail =
          list && reliefStr
            ? `${list} + ${reliefStr}`
            : list || reliefStr;
        body = t('worldNews.building_gov_emergency_aid', {
          sector,
          detail,
        });
      } else if (params.type === 'mk_up') {
        body = t('worldNews.building_mk_up', {
          sector,
          mkLabel: String(params.mkLabel ?? `MK-${Number(params.mk ?? 1)}`),
        });
      } else {
        body = t('worldNews.building_done', {
          building: String(
            lang === 'en'
              ? (params.nameEn ?? params.buildingId ?? '')
              : (params.nameVi ?? params.buildingId ?? '')
          ),
          level: Number(params.level ?? 1),
          sector,
        });
      }
      break;
    case 'economy':
      if (params.type === 'desertion') {
        body = t('worldNews.garrison_desertion', { sector });
      } else if (params.type === 'manager_salary') {
        const amountStr = Number(params.amount ?? 0).toLocaleString(locale);
        if (
          typeof params.count === 'number' &&
          typeof params.monthIndex === 'number' &&
          params.monthIndex >= 1
        ) {
          const monthIdx = Math.floor(params.monthIndex);
          const m = ((monthIdx - 1) % 12) + 1;
          const year = startYear + Math.floor((monthIdx - 1) / 12);
          body = t('worldNews.manager_salary', {
            count: params.count,
            m,
            year,
            amount: amountStr,
          });
        } else {
          body = t('worldNews.manager_salaryFallback', {
            amount: amountStr,
          });
        }
      } else if (params.type === 'wp_autocover') {
        body = t('worldNews.wp_autocover', {
          sector,
          wp: Number(params.wp ?? 0).toLocaleString(locale),
          cr: Number(params.cr ?? 0).toLocaleString(locale),
        });
      } else if (params.type === 'aid_base') {
        body = t('worldNews.aid_base', {
          sector,
          cr: Number(params.cr ?? 0).toLocaleString(locale),
          wp: Number(params.wp ?? 0).toLocaleString(locale),
        });
      } else if (params.type === 'pop_fix_restore') {
        body = t('worldNews.pop_fix_restore');
      } else if (params.type === 'pop_monthly_report') {
        const monthYear = formatWorldMonthYear(
          Number(params.monthNumber ?? 1),
          effectiveWorldTime,
          lang
        );
        const pctRaw = Number(params.pct ?? 0);
        const sign = pctRaw > 0 ? '+' : pctRaw < 0 ? '−' : '+';
        const pctAbs = Math.abs(pctRaw).toLocaleString(locale, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        });
        body = t('worldNews.pop_monthly_report', {
          monthYear,
          total: Number(params.total ?? 0).toLocaleString(locale),
          pctStr: `${sign}${pctAbs}%`,
          born: Number(params.born ?? 0).toLocaleString(locale),
          died: Number(params.died ?? 0).toLocaleString(locale),
          arrived: Number(params.arrived ?? 0).toLocaleString(locale),
          left: Number(params.left ?? 0).toLocaleString(locale),
        });
        if (
          params.refugeesIn !== undefined ||
          params.movedOut !== undefined
        ) {
          body += t('worldNews.pop_monthly_report_m2_suffix', {
            refugeesIn: Number(params.refugeesIn ?? 0).toLocaleString(locale),
            movedOut: Number(params.movedOut ?? 0).toLocaleString(locale),
          });
        }
      } else if (params.type === 'nm_share') {
        const bases = Number(params.bases ?? 0).toLocaleString(locale);
        const nm = Number(params.nm ?? 0).toLocaleString(locale);
        const supply = Number(params.supply ?? 0).toLocaleString(locale);
        body =
          params.faction === 'hostile'
            ? t('worldNews.nm_share_hostile', {
                nation:
                  getEnemyNationName(undefined, undefined, getActiveMap()) ||
                  t('worldNews.captureFactionHostile'),
                bases,
                nm,
                supply,
              })
            : t('worldNews.nm_share', { bases, nm, supply });
      } else if (params.type === 'gear_production') {
        const made = Number(params.made ?? 0);
        const toGarrison = Number(params.toGarrison ?? 0);
        const sent = Number(params.sent ?? 0);
        const sold = Number(params.sold ?? 0);
        const soldCrNum = Number(params.soldCr ?? 0);
        const parts: string[] = [];
        if (toGarrison > 0) {
          parts.push(
            t('worldNews.gear_production_part_garrison', {
              count: toGarrison,
            })
          );
        }
        if (sent > 0) {
          parts.push(
            t('worldNews.gear_production_part_sent', {
              count: sent,
            })
          );
        }
        if (sold > 0) {
          const soldCrText =
            lang === 'en'
              ? Math.max(0, Math.round(soldCrNum)).toLocaleString('en-US')
              : formatDotNumber(soldCrNum);
          parts.push(
            t('worldNews.gear_production_part_sold', {
              count: sold,
              cr: soldCrText,
            })
          );
        }
        const detail = parts.length > 0 ? ` (${parts.join(', ')})` : '';
        body = t('worldNews.gear_production', { made, detail });
      } else {
        body = t('map.life.intelFallback', { sector, kind: entry.kind });
      }
      break;
    case 'managers': {
      const mType = String(params.type ?? '');
      const name = String(params.name ?? params.managerId ?? '');
      if (mType === 'unpaid_leave') {
        body = t('worldNews.manager_unpaid_leave', { name });
      } else if (mType === 'base_lost_recall') {
        body = t('worldNews.manager_base_lost_recall', { name, sector });
      } else if (mType === 'enemy_withdraw') {
        body = t('worldNews.enemy_manager_withdraw', { name, sector });
      } else if (mType === 'force_commit_defend') {
        body = t('worldNews.manager_force_commit_defend', { sector });
      } else {
        body = t('map.life.intelFallback', { sector, kind: entry.kind });
      }
      break;
    }
    case 'mission': {
      const mKind = String(params.missionKind ?? '');
      if (mKind === 'auto_run') {
        const autoKind = String(params.autoKind ?? 'patrol');
        const won = Boolean(params.won);
        const our = Number(params.ourStart ?? 0);
        const enemy = Number(params.enemyStart ?? 0);
        const lost = Number(params.ourLosses ?? 0);
        const cr = Math.round(Number(params.baseCr ?? 0)).toLocaleString(
          lang === 'en' ? 'en-US' : 'vi-VN'
        );
        const key =
          autoKind === 'pirate'
            ? won
              ? 'worldNews.auto_pirate_win'
              : 'worldNews.auto_pirate_loss'
            : autoKind === 'mission'
              ? won
                ? 'worldNews.auto_mission_win'
                : 'worldNews.auto_mission_loss'
              : won
                ? 'worldNews.auto_patrol_win'
                : 'worldNews.auto_patrol_loss';
        body = t(key, { sector, our, enemy, lost, cr });
      } else if (mKind === 'tuan_tra') {
        body = t('worldNews.mission_tuan_tra', { sector });
      } else if (mKind === 'ho_tong') {
        body = t('worldNews.mission_ho_tong', { sector, other });
      } else if (mKind === 'ho_tong_gear') {
        body = t('worldNews.mission_ho_tong_gear', { sector });
      } else if (mKind === 'trinh_sat') {
        body = t('worldNews.mission_trinh_sat', { sector });
      } else if (mKind === 'truy_quet') {
        body = t('worldNews.mission_truy_quet', { sector, other });
      } else {
        body = t('map.life.intelFallback', { sector, kind: entry.kind });
      }
      break;
    }
    case 'policy': {
      const rawName = String(
        lang === 'en'
          ? (params.nameEn ?? params.policyId ?? '')
          : (params.nameVi ?? params.policyId ?? '')
      );
      const nationName = String(
        lang === 'en'
          ? (params.nationNameEn ?? 'VSS Alliance')
          : (params.nationNameVi ?? 'Liên Minh VSS')
      ).trim();
      const name = rawName
        ? rawName.startsWith('[')
          ? rawName
          : `[${nationName || (lang === 'en' ? 'VSS Alliance' : 'Liên Minh VSS')}] ${rawName}`
        : '';
      const source = String(params.source ?? '');
      if (source === 'cleared') {
        body = t('worldNews.policy_cleared', {
          slot: Number(params.slot ?? 0) + 1,
        });
      } else if (source === 'council') {
        body = t('worldNews.policy_council', {
          name,
          votesFor: Number(params.votesFor ?? 0),
          votesAgainst: Number(params.votesAgainst ?? 0),
        });
      } else if (source === 'enemy') {
        body = t('worldNews.policy_applied', { name });
      } else if (source === 'commander') {
        body = t('worldNews.policy_commander', { name });
      } else {
        body = t('worldNews.policy_auto', { name });
      }
      break;
    }
    case 'enemy_leader': {
      const outcome = String(params.outcome ?? '');
      const faction = String(params.factionName ?? '');
      const hasProfile =
        outcome === 'elected' ||
        params.specialtyVi !== undefined ||
        params.specialtyEn !== undefined;
      if (hasProfile) {
        const leader = String(
          params.newLeaderName ??
            params.leaderName ??
            params.newLeaderId ??
            params.leaderId ??
            ''
        );
        const specialty = String(
          lang === 'en'
            ? (params.specialtyEn ?? 'none')
            : (params.specialtyVi ?? 'không có')
        );
        const never = String(
          lang === 'en'
            ? (params.neverEn ?? 'none')
            : (params.neverVi ?? 'không có')
        );
        body = t('worldNews.enemy_leader_elected_profile', {
          faction,
          leader,
          specialty,
          never,
        });
      } else if (outcome === 'reelected') {
        body = t('worldNews.enemy_leader_reelected', {
          faction,
          title: String(params.leaderTitle ?? 'Chấp chính'),
          leader: String(params.leaderName ?? params.leaderId ?? ''),
          approval: Number(params.approval ?? 0),
        });
      } else {
        body = t('worldNews.enemy_leader_replaced', {
          faction,
          title: String(params.oldLeaderTitle ?? 'Chấp chính'),
          oldLeader: String(params.oldLeaderName ?? params.oldLeaderId ?? ''),
          newLeader: String(params.newLeaderName ?? params.newLeaderId ?? ''),
        });
      }
      break;
    }
    case 'intel': {
      const ev = String(params.event ?? '');
      if (ev === 'arrived') {
        body = t('worldNews.intel_merchant_arrived', {
          days: Number(params.stayDays ?? 30),
        });
      } else if (ev === 'sold_out') {
        body = t('worldNews.intel_merchant_sold_out');
      } else {
        body = t('worldNews.intel_merchant_left');
      }
      break;
    }
    case 'world_level': {
      body = t('worldNews.world_level', {
        level: Number(params.level ?? 0),
      });
      break;
    }
    case 'capture': {
      const winner =
        params.winnerFaction === 'allied'
          ? t('worldNews.captureFactionAllied')
          : t('worldNews.captureFactionHostile');
      const loser =
        params.loserFaction === 'allied'
          ? t('worldNews.captureFactionAllied')
          : t('worldNews.captureFactionHostile');
      const fundWpPct = Number(params.fundWpPct ?? 100);
      const wpPart =
        params.wpLostAll || fundWpPct >= 100
          ? t('worldNews.captureWpAll')
          : t('worldNews.captureWpPct', { fundWpPct });
      body = t('worldNews.capture', {
        winner,
        sector,
        buildingsPct: Number(params.buildingsPct ?? 0),
        fundCrPct: Number(params.fundCrPct ?? 0),
        evacuatedCr: Number(params.evacuatedCr ?? 0).toLocaleString(locale),
        loser,
        wpPart,
        popPct: Number(params.popPct ?? 0),
      });
      break;
    }
    case 'takeover': {
      const phase = String(params.phase ?? '');
      if (phase === 'start') {
        body = t('worldNews.takeover_start', {
          sector,
          days: Number(params.maxDays ?? 10),
        });
      } else if (phase === 'step') {
        const modeText =
          params.mode === 'player'
            ? t('worldNews.takeover_mode_player')
            : t('worldNews.takeover_mode_auto');
        body = t('worldNews.takeover_step', {
          step: Number(params.step ?? 1),
          total: Number(params.totalSteps ?? 3),
          hpPct: Number(params.hpPct ?? 0),
          shieldPct: Number(params.shieldPct ?? 0),
          mode: modeText,
        });
      } else if (phase === 'done_early') {
        const unusedCharges = Math.max(
          0,
          Math.floor(Number(params.unusedCharges ?? 0))
        );
        const unusedSuffix =
          unusedCharges > 0
            ? t('worldNews.takeover_unused_suffix', { count: unusedCharges })
            : '';
        body =
          t('worldNews.takeover_done_early', {
            sector,
            days: Number(params.elapsedDays ?? 1),
            hpPct: Number(params.hpPct ?? 100),
            shieldPct: Number(params.shieldPct ?? 100),
          }) + unusedSuffix;
      } else {
        const unusedCharges = Math.max(
          0,
          Math.floor(Number(params.unusedCharges ?? 0))
        );
        const unusedSuffix =
          unusedCharges > 0
            ? t('worldNews.takeover_unused_suffix', { count: unusedCharges })
            : '';
        body =
          t('worldNews.takeover_done_timeout', {
            days: Number(params.maxDays ?? 10),
            hpPct: Number(params.hpPct ?? 0),
            shieldPct: Number(params.shieldPct ?? 0),
          }) + unusedSuffix;
      }
      break;
    }
    case 'nation_buff': {
      const rawBuffId = String(params.buffId ?? 'guard');
      const buffId: NationBuffId =
        rawBuffId === 'support' ||
        rawBuffId === 'momentum' ||
        rawBuffId === 'revenge'
          ? rawBuffId
          : 'guard';
      const buff = getNationBuffBaseLabel(buffId, lang);
      const isAllied = params.faction !== 'hostile';
      const nation = isAllied
        ? String(
            lang === 'en'
              ? (params.nationNameEn ?? getAlliedNationName('en'))
              : (params.nationNameVi ?? getAlliedNationName('vi'))
          )
        : String(
            lang === 'en'
              ? (params.nationNameEn ||
                  getEnemyNationName(undefined, undefined, getActiveMap()) ||
                  t('worldNews.captureFactionHostile'))
              : (params.nationNameVi ||
                  getEnemyNationName(undefined, undefined, getActiveMap()) ||
                  t('worldNews.captureFactionHostile'))
          );
      const phase = String(params.phase ?? 'on');
      const fromRank = Number(params.fromRank ?? 0);
      const toRank = Number(params.toRank ?? 0);
      if (phase === 'off') {
        body = t('worldNews.nationBuff_off', { nation, buff });
      } else if (phase === 'change') {
        body = t('worldNews.nationBuff_change', {
          nation,
          buff,
          from: fromRank,
          to: toRank,
        });
      } else {
        body = t('worldNews.nationBuff_on', {
          nation,
          buff,
          rank: toRank,
        });
      }
      break;
    }
    case 'guardian_killed': {
      const nation = String(
        lang === 'en'
          ? (params.nationEn ?? params.nationVi ?? '')
          : (params.nationVi ?? params.nationEn ?? '')
      );
      const capital = String(params.capitalName ?? sector);
      body = t('worldNews.guardian_killed', { nation, capital });
      break;
    }
    case 'fleet': {
      const fleetType = String(params.type ?? 'enemy_reinforce');
      const fleetName = String(params.fleetName ?? '');
      if (fleetType === 'open_road_win') {
        const shieldLost = Math.max(0, Math.round(Number(params.shieldLost ?? 0)));
        const hpLost = Math.max(0, Math.round(Number(params.hpLost ?? 0)));
        if (shieldLost > 0 && hpLost > 0) {
          body = t('worldNews.fleet_open_road_win_both', {
            fleet: fleetName,
            sector,
            shield: shieldLost,
            hp: hpLost,
          });
        } else if (shieldLost > 0) {
          body = t('worldNews.fleet_open_road_win_shield', {
            fleet: fleetName,
            sector,
            shield: shieldLost,
          });
        } else {
          body = t('worldNews.fleet_open_road_win_hp', {
            fleet: fleetName,
            sector,
            hp: hpLost,
          });
        }
        break;
      }
      if (fleetType === 'open_road_lose') {
        const lost = Math.max(0, Math.round(Number(params.lostGear ?? 0)));
        body = t('worldNews.fleet_open_road_lose', {
          fleet: fleetName,
          sector,
          lost,
        });
        break;
      }
      if (fleetType === 'open_road_capture') {
        const roadOpen = Boolean(params.roadOpen);
        const goalId =
          typeof params.goalId === 'string' && params.goalId.length > 0
            ? params.goalId
            : entry.otherId ?? '';
        const goal = goalId ? safeSectorName(goalId) : '';
        body =
          roadOpen && goal
            ? t('worldNews.fleet_open_road_capture_open', { sector, goal })
            : t('worldNews.fleet_open_road_capture', { sector });
        break;
      }
      if (fleetType === 'open_road_neutral') {
        body = t('worldNews.fleet_open_road_neutral', {
          fleet: fleetName,
          sector,
        });
        break;
      }
      const fallbackNation =
        getEnemyNationName(undefined, undefined, getActiveMap()) ||
        t('worldNews.captureFactionHostile');
      const nation = String(
        lang === 'en'
          ? (params.nationEn ?? params.nationVi ?? fallbackNation)
          : (params.nationVi ?? params.nationEn ?? fallbackNation)
      );
      body = t('worldNews.fleet_enemy_reinforce', { nation, sector });
      break;
    }
    case 'trade': {
      const routes = Math.max(0, Math.floor(Number(params.routes ?? 0)));
      const credits = Math.max(
        0,
        Math.round(Number(params.credits ?? 0))
      ).toLocaleString(locale);
      const blocked = Math.max(0, Math.floor(Number(params.blocked ?? 0)));
      const isHostile = params.faction === 'hostile';
      if (isHostile) {
        const nation =
          getEnemyNationName(undefined, undefined, getActiveMap()) ||
          t('worldNews.captureFactionHostile');
        body =
          blocked > 0
            ? t('worldNews.trade_hostile_blocked', {
                nation,
                routes,
                credits,
                blocked,
              })
            : t('worldNews.trade_hostile', { nation, routes, credits });
      } else {
        body =
          blocked > 0
            ? t('worldNews.trade_blocked', { routes, credits, blocked })
            : t('worldNews.trade', { routes, credits });
      }
      break;
    }
    case 'world_op': {
      const faction = params.faction === 'allied' ? 'allied' : 'hostile';
      const nation =
        faction === 'allied'
          ? getAlliedNationName(lang)
          : (getEnemyNationName(undefined, undefined, getActiveMap()) ||
            t('worldNews.captureFactionHostile'));
      const kind = String(params.kind ?? 'pha_hoai');
      const subKind = String(params.subKind ?? '');
      const opLabel =
        kind === 'tong_tan_cong'
          ? t('worldNews.world_op_kind_tong_tan_cong')
          : kind === 'phan_cong'
          ? t('worldNews.world_op_kind_phan_cong')
          : kind === 'chan_doan_tiep_te'
          ? t('worldNews.world_op_kind_chan_doan_tiep_te')
          : subKind === 'phong_toa_tiep_te'
          ? t('worldNews.world_op_sub_phong_toa_tiep_te')
          : subKind === 'gay_nhieu_radar'
          ? t('worldNews.world_op_sub_gay_nhieu_radar')
          : subKind === 'tang_vien_tien_tuyen'
          ? t('worldNews.world_op_sub_tang_vien_tien_tuyen')
          : t('worldNews.world_op_kind_pha_hoai');
      const phase = String(params.phase ?? 'buy');
      if (phase === 'activate') {
        body = t('worldNews.world_op_activate', { nation, op: opLabel, sector });
      } else if (phase === 'counter') {
        body = t('worldNews.world_op_counter', { nation, op: opLabel, sector });
      } else if (phase === 'end') {
        body = t('worldNews.world_op_end', { nation, op: opLabel, sector });
      } else {
        body = t('worldNews.world_op_buy', { nation, op: opLabel, sector });
      }
      break;
    }
    case 'residents': {
      const resType = String(params.type ?? 'base_settle');
      if (resType === 'nation_settle') {
        const year = Math.floor(Number(params.year ?? startYear));
        const total = Math.max(
          0,
          Math.floor(Number(params.total ?? 0))
        ).toLocaleString(locale);
        body = t('worldNews.residents_nation_settle', { year, total });
      } else if (resType === 'refugees_lost') {
        const refused = Math.max(
          0,
          Math.floor(Number(params.refused ?? 0))
        ).toLocaleString(locale);
        const leftMap = Math.max(
          0,
          Math.floor(Number(params.leftMap ?? 0))
        ).toLocaleString(locale);
        body = t('worldNews.residents_refugees_lost', { refused, leftMap });
      } else if (resType === 'camp_closed') {
        body = t('worldNews.residents_camp_closed', { sector });
      } else if (resType === 'social_transfer') {
        const amount = Math.max(
          0,
          Math.floor(Number(params.amount ?? 0))
        ).toLocaleString(locale);
        const actor = String(params.actor ?? 'commander');
        body =
          actor === 'government'
            ? t('worldNews.residents_social_transfer_gov', { sector, amount })
            : t('worldNews.residents_social_transfer_commander', {
                sector,
                amount,
              });
      } else if (
        resType === 'social_campaign_done' ||
        resType === 'social_campaign_refused' ||
        resType === 'social_campaign_cancelled'
      ) {
        const rawPurpose = String(params.purpose ?? 'quoc_phong');
        const purposeKey =
          rawPurpose === 'cuu_tro'
            ? 'baseScreen.residents.social.campaignPurpose.cuu_tro'
            : rawPurpose === 'xay_dung'
              ? 'baseScreen.residents.social.campaignPurpose.xay_dung'
              : 'baseScreen.residents.social.campaignPurpose.quoc_phong';
        const purpose = t(purposeKey);
        if (resType === 'social_campaign_done') {
          const amount = Math.max(
            0,
            Math.floor(Number(params.amount ?? 0))
          ).toLocaleString(locale);
          body = t('worldNews.residents_social_campaign_done', {
            sector,
            purpose,
            amount,
          });
        } else if (resType === 'social_campaign_refused') {
          body = t('worldNews.residents_social_campaign_refused', {
            sector,
            purpose,
          });
        } else {
          body = t('worldNews.residents_social_campaign_cancelled', {
            sector,
            purpose,
          });
        }
      } else if (resType === 'relocate_ministry') {
        const fromId = String(params.fromId ?? entry.sectorId ?? '');
        const toId = String(params.toId ?? '');
        const viaId = typeof params.viaId === 'string' ? params.viaId : '';
        const fromName = fromId ? getSectorName(lang, fromId) : sector;
        const toName = toId ? getSectorName(lang, toId) : '';
        const fleets = Math.max(0, Math.floor(Number(params.fleets ?? 0)));
        const days = Math.max(1, Math.floor(Number(params.days ?? 1)));
        body = viaId
          ? t('worldNews.residents_relocate_ministry_via', {
              from: fromName,
              to: toName,
              via: getSectorName(lang, viaId),
              fleets,
              days,
            })
          : t('worldNews.residents_relocate_ministry', {
              from: fromName,
              to: toName,
              fleets,
              days,
            });
      } else {
        const count = Math.max(
          0,
          Math.floor(Number(params.count ?? 0))
        ).toLocaleString(locale);
        body = t('worldNews.residents_base_settle', { count, sector });
      }
      break;
    }
    case 'cruise_missile': {
      const intercepted = Number(params.intercepted ?? 0) === 1;
      if (intercepted) {
        body = t('worldNews.cruise_missile_intercepted', {
          sector,
          other,
        });
      } else {
        body = t('worldNews.cruise_missile_hit', {
          sector,
          other,
          shieldDmg: Number(params.shieldDmg ?? 0).toLocaleString(locale),
          hpDmg: Number(params.hpDmg ?? 0).toLocaleString(locale),
        });
      }
      break;
    }
    case 'convoy': {
      const faction = params.faction === 'allied' ? 'allied' : 'hostile';
      const nation =
        faction === 'allied'
          ? getAlliedNationName(lang)
          : (getEnemyNationName(undefined, undefined, getActiveMap()) ||
            t('worldNews.captureFactionHostile'));
      const phase = String(params.phase ?? 'started');
      const cargo = Number(params.cargo ?? params.remainingCargo ?? 0);
      if (phase === 'ambushed') {
        body = t('worldNews.convoy_ambushed', { nation, sector, other });
      } else if (phase === 'ambush_won') {
        body = t('worldNews.convoy_ambush_won', {
          nation,
          sector,
          cargo: cargo.toLocaleString(locale),
        });
      } else if (phase === 'ambush_lost') {
        body = t('worldNews.convoy_ambush_lost', {
          nation,
          sector,
          cargo: cargo.toLocaleString(locale),
        });
      } else if (phase === 'intercepted') {
        body = t('worldNews.convoy_intercepted', {
          sector,
          cr: Number(params.creditLoot ?? 0).toLocaleString(locale),
          cargo: cargo.toLocaleString(locale),
        });
      } else if (phase === 'arrived') {
        body = t('worldNews.convoy_arrived', {
          nation,
          sector,
          other,
          cargo: cargo.toLocaleString(locale),
        });
      } else {
        body = t('worldNews.convoy_started', {
          nation,
          sector,
          other,
          cargo: cargo.toLocaleString(locale),
          days: Number(params.totalDays ?? 0).toLocaleString(locale),
        });
      }
      break;
    }
    case 'fleet_event': {
      const subtype = String(params.subtype ?? 'start');
      const customBanner =
        typeof params.banner === 'string' && params.banner.trim().length > 0
          ? params.banner.trim()
          : '';
      const leaderName = String(params.leaderName ?? '');
      const fleetName = String(params.fleetName ?? '');
      const eventName = String(params.eventName ?? '');
      if (subtype === 'start' && customBanner) {
        body = localizeCatalogBaseNames(
          customBanner,
          lang,
          typeof params.basesText === 'string' ? params.basesText : undefined
        );
      } else if (subtype === 'killed') {
        body = t('worldNews.fleet_event_killed', {
          leader: leaderName,
          fleet: fleetName,
          event: eventName,
          sector,
        });
      } else if (subtype === 'retreat') {
        body = t('worldNews.fleet_event_retreat', {
          leader: leaderName,
          pool: Number(params.pool ?? 0),
          hpPct: Number(params.leaderHpPct ?? 0),
          sector,
        });
      } else if (subtype === 'escaped') {
        body = t('worldNews.fleet_event_escaped', {
          leader: leaderName,
          event: eventName,
          sector,
        });
      } else {
        body = t('worldNews.fleet_event_expired', {
          leader: leaderName,
          fleet: fleetName,
          event: eventName,
          sector,
        });
      }
      break;
    }
    case 'gear_shipment': {
      const faction = params.faction === 'hostile' ? 'hostile' : 'allied';
      const nation =
        faction === 'allied'
          ? getAlliedNationName(lang)
          : (getEnemyNationName(undefined, undefined, getActiveMap()) ||
            t('worldNews.captureFactionHostile'));
      const subtype = String(params.type ?? params.subtype ?? 'arrived');
      const count = Number(params.cargo ?? params.count ?? 0).toLocaleString(locale);
      const lost = Number(params.lostCargo ?? params.lost ?? 0).toLocaleString(locale);
      if (subtype === 'ambush') {
        body = t('worldNews.gear_shipment_ambushed', {
          nation,
          count,
          from: String(params.fromName ?? other),
          to: other,
          sector,
        });
      } else if (subtype === 'ambush_won') {
        body = t('worldNews.gear_shipment_ambush_won', {
          nation,
          sector,
        });
      } else if (subtype === 'ambush_lost') {
        body = t('worldNews.gear_shipment_ambush_lost', {
          nation,
          sector,
          lost,
        });
      } else {
        body = t('worldNews.gear_shipment_arrived', {
          nation,
          count,
          from: other,
          to: sector,
        });
      }
      break;
    }
    case 'event3': {
      body = String(
        lang === 'en'
          ? (params.textEn ?? params.textVi ?? '')
          : (params.textVi ?? params.textEn ?? '')
      );
      break;
    }
    case 'world_fx': {
      const fxId = String(params.fxId ?? '');
      const phase = String(params.phase ?? 'start');
      const fxNameMap: Record<string, TranslationKey> = {
        bao_ion: 'worldFx.names.bao_ion',
        mua_thien_thach_vt: 'worldFx.names.mua_thien_thach_vt',
        tinh_van: 'worldFx.names.tinh_van',
        gio_mat_troi: 'worldFx.names.gio_mat_troi',
        trong_luc: 'worldFx.names.trong_luc',
        lang_song: 'worldFx.names.lang_song',
      };
      const fxName = fxNameMap[fxId] ? t(fxNameMap[fxId]) : fxId;
      if (phase === 'end') {
        body = t('worldNews.world_fx_end', { name: fxName, sector });
      } else {
        const days = Math.max(1, Math.floor(Number(params.durationDays ?? 1)));
        const areaCount = Math.max(1, Math.floor(Number(params.areaCount ?? 1)));
        body = t('worldNews.world_fx_start', {
          name: fxName,
          sector,
          days,
          areaCount,
        });
      }
      break;
    }
    case 'base_reinforce': {
      const count = Math.max(0, Math.floor(Number(params.count ?? 0)));
      const days = Math.max(1, Math.floor(Number(params.days ?? 1)));
      const sourceKind = String(params.sourceKind ?? 'base');
      const fromId =
        typeof params.fromSectorId === 'string' ? params.fromSectorId.trim() : '';
      const sender =
        sourceKind === 'fleet' &&
        typeof params.fleetName === 'string' &&
        params.fleetName.trim()
          ? params.fleetName.trim()
          : fromId
            ? getSectorName(lang, fromId)
            : other;
      body = t('worldNews.base_reinforce_sent', {
        target: sector,
        sender,
        count: count.toLocaleString(locale),
        days,
      });
      break;
    }
    case 'freelancer': {
      const cat = String(params.category ?? 'tuyen');
      const count = Math.max(0, Math.floor(Number(params.count ?? 0)));
      const fromId =
        typeof params.fromSectorId === 'string' ? params.fromSectorId.trim() : '';
      const fromName = fromId ? getSectorName(lang, fromId) : sector;
      if (cat === 'tuyen') {
        body = t('worldNews.freelancer_tuyen', {
          sector,
          from: fromName,
          count: count.toLocaleString(locale),
          wage: Math.max(0, Math.round(Number(params.wage ?? 0))).toLocaleString(locale),
        });
      } else if (cat === 'nghi_viec') {
        body = t('worldNews.freelancer_nghi_viec', {
          sector,
          count: count.toLocaleString(locale),
        });
      } else if (cat === 'dieu_chuyen') {
        const phase = String(params.phase ?? 'sent');
        const days = Math.max(1, Math.floor(Number(params.days ?? 1)));
        body = t(
          phase === 'arrived'
            ? 'worldNews.freelancer_dieu_chuyen_arrived'
            : 'worldNews.freelancer_dieu_chuyen_sent',
          {
            from: fromName,
            to: sector,
            count: count.toLocaleString(locale),
            days,
          }
        );
      } else if (cat === 'tot_nghiep') {
        const regularFilled = Math.max(
          0,
          Math.floor(Number(params.regularFilled ?? 0))
        );
        const toIdle = Math.max(0, Math.floor(Number(params.toIdle ?? 0)));
        body = t('worldNews.freelancer_tot_nghiep', {
          sector,
          regular: regularFilled.toLocaleString(locale),
          idle: toIdle.toLocaleString(locale),
        });
      } else {
        const fee = Math.max(0, Math.round(Number(params.fee ?? 0)));
        body = t('worldNews.freelancer_thue_nhiem_vu', {
          sector,
          count: count.toLocaleString(locale),
          fee: fee.toLocaleString(locale),
        });
      }
      break;
    }
    default:
      body = t('map.life.intelFallback', { sector, kind: entry.kind });
      break;
  }

  const cleanedBody = body
    .replace(/^\s*\[\s*\]\s*/, '')
    .replace(/\s*\[\s*\]\s*/g, ' ')
    .trim();
  return { dateText, bodyText: cleanedBody };
}

export function formatWorldNewsEntry(
  entry: WorldNewsEntry,
  opts: FormatWorldNewsOptions
): string {
  const { dateText, bodyText } = formatWorldNewsParts(entry, opts);
  return `${dateText} · ${bodyText}`;
}
