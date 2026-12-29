import { useEffect, useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  ALL_JOB_GROUPS,
  DEFAULT_BASE_LIFE_CAMP_CONFIG,
  DEFAULT_BASE_LIFE_CONFIG,
  DEFAULT_BASE_LIFE_JOBS,
  DEFAULT_BASE_LIFE_MIGRATION2_CONFIG,
  DEFAULT_BASE_LIFE_MOOD_CONFIG,
  DEFAULT_BASE_LIFE_NANO,
  DEFAULT_BASE_LIFE_PRODUCTION_CONFIG,
  DEFAULT_BASE_LIFE_RELOCATION_CONFIG,
  DEFAULT_BASE_LIFE_TRANSPORT_CONFIG,
  NANO_MAX_STORAGE,
  cloneBaseLifeJobsConfig,
  sanitizeAutoBuildAidConfig,
  sanitizeAutoBuildConfig,
  sanitizeBaseLifeCampConfig,
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeJobsConfig,
  sanitizeBaseLifeMigration2Config,
  sanitizeBaseLifeMoodConfig,
  sanitizeBaseLifeNanoConfig,
  sanitizeBaseLifeProductionConfig,
  sanitizeBaseLifeRelocationConfig,
  sanitizeBaseLifeTransportConfig,
} from '../../engine/baseLifeConfig';
import { ALL_BASE_TYPES } from '../../engine/baseTypes';
import {
  DEFAULT_NATION_GEAR_SUBSIDY_CONFIG,
  sanitizeNationConfig,
  sanitizeNationGearSubsidyConfig,
} from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  BaseLifeCampConfig,
  BaseLifeCampFeedTier,
  BaseLifeConfig,
  BaseLifeJobsConfig,
  BaseLifeMigration2Config,
  BaseLifeMoodBandTerms,
  BaseLifeMoodConfig,
  BaseLifeNanoConfig,
  BaseLifeProductionConfig,
  BaseLifeRelocationConfig,
  BaseLifeTransportConfig,
  BaseProductionSurplusMode,
  BaseType,
  BuildingJobGroup,
  NationGearSubsidyConfig,
} from '../../types/game';
import { AdminFieldHint } from './AdminFieldHint';

const AMT_MAX = 999_999_999;

const BAND_KEYS: readonly (keyof BaseLifeMoodBandTerms)[] = [
  'rat_an_toan',
  'an_toan',
  'trung_binh',
  'nguy_hiem',
  'nguy_hiem_cao',
];

export interface ResidentsBlockProps {
  onFlash?: (msg: string) => void;
}

function fmt(n: number, lang: 'vi' | 'en', maxDec = 2): string {
  const safe = Number.isFinite(n) ? Number(n.toFixed(maxDec)) : 0;
  if (Number.isInteger(safe)) {
    return safe.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US');
  }
  const s = String(safe);
  return lang === 'vi' ? s.replace('.', ',') : s;
}

function useEditors(onFlash?: (msg: string) => void) {
  const { lang, t } = useI18n();
  const rawBaseLife = useGameStore((s) => s.adminConfig.baseLife);
  const rawNation = useGameStore((s) => s.adminConfig.nation);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);

  const cfg = sanitizeBaseLifeConfig(rawBaseLife);
  const nationCfg = sanitizeNationConfig(rawNation);

  const commitBaseLife = (next: BaseLifeConfig, flash?: string) => {
    adminUpdateConfig({ baseLife: sanitizeBaseLifeConfig(next) });
    if (flash) onFlash?.(flash);
  };

  const commitNationSubsidy = (next: NationGearSubsidyConfig, flash?: string) => {
    adminUpdateConfig({
      nation: {
        ...nationCfg,
        gearSubsidy: sanitizeNationGearSubsidyConfig(next),
      },
    });
    if (flash) onFlash?.(flash);
  };

  return { lang, t, cfg, nationCfg, commitBaseLife, commitNationSubsidy };
}

function SwitchRow({
  testId,
  label,
  checked,
  onChange,
}: {
  testId: string;
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="min-h-[44px] px-2.5 py-2 rounded border border-slate-800 bg-slate-950/60 flex items-center justify-between gap-2 cursor-pointer min-w-0">
      <span className="text-[11px] font-medium text-slate-200 leading-snug">
        {label}
      </span>
      <input
        type="checkbox"
        data-testid={testId}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 accent-emerald-400 shrink-0 cursor-pointer"
      />
    </label>
  );
}

function ResetBtn({
  testId,
  label,
  onClick,
}: {
  testId: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className="min-h-[44px] sm:min-h-[32px] px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-300 inline-flex items-center gap-1 cursor-pointer shrink-0"
    >
      <RotateCcw className="w-3 h-3" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

function NumField({
  testId,
  label,
  hint,
  example,
  value,
  min = 0,
  max = AMT_MAX,
  step = 1,
  integer = true,
  onCommit,
}: {
  testId: string;
  label: string;
  hint: string;
  example: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const parse = (raw: string): number | null => {
    const trimmed = raw.trim().replace(',', '.');
    if (!trimmed || trimmed === '-' || trimmed === '.') return null;
    const n = Number(trimmed);
    if (!Number.isFinite(n)) return null;
    const bounded = Math.max(min, Math.min(max, n));
    return integer ? Math.round(bounded) : bounded;
  };

  return (
    <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 min-w-0">
      <label className="block text-[11px] font-medium text-slate-200 leading-snug">
        {label}
      </label>
      <input
        type="number"
        data-testid={testId}
        value={draft}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          setDraft(e.target.value);
          const parsed = parse(e.target.value);
          if (parsed !== null) onCommit(parsed);
        }}
        onBlur={() => {
          const parsed = parse(draft);
          if (parsed !== null) {
            setDraft(String(parsed));
            onCommit(parsed);
          } else {
            setDraft(String(value));
          }
        }}
        className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
      />
      <AdminFieldHint testId={`${testId}-hint`} text={hint} />
      <p
        data-testid={`${testId}-ex`}
        className="text-[10px] leading-snug text-emerald-300 break-words"
      >
        {example}
      </p>
    </div>
  );
}

function TextField({
  testId,
  label,
  hint,
  value,
  onCommit,
}: {
  testId: string;
  label: string;
  hint: string;
  value: string;
  onCommit: (next: string) => void;
}) {
  return (
    <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 min-w-0">
      <label className="block text-[11px] font-medium text-slate-200 leading-snug">
        {label}
      </label>
      <input
        type="text"
        data-testid={testId}
        value={value}
        onChange={(e) => onCommit(e.target.value)}
        className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
      />
      <AdminFieldHint testId={`${testId}-hint`} text={hint} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Vật liệu nano
// ---------------------------------------------------------------------------
export function BaseLifeNanoAdminBlock({ onFlash }: ResidentsBlockProps) {
  const { lang, t, cfg, commitBaseLife } = useEditors(onFlash);
  const nano = sanitizeBaseLifeNanoConfig(cfg.nano);
  const ex = (text: string) => t('admin.p211b.example', { text });
  const patch = (p: Partial<BaseLifeNanoConfig>) =>
    commitBaseLife({ ...cfg, nano: sanitizeBaseLifeNanoConfig({ ...nano, ...p }) });

  return (
    <div data-testid="admin-baselife-nano-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex-1 min-w-[200px]">
          <SwitchRow
            testId="admin-nano-enabled"
            label={`${t('admin.p211b.enabled')} — ${t('admin.baselifeSection.nano.title')}`}
            checked={nano.enabled}
            onChange={(enabled) => patch({ enabled })}
          />
        </div>
        <ResetBtn
          testId="admin-nano-reset"
          label={t('admin.p211b.reset')}
          onClick={() =>
            commitBaseLife(
              { ...cfg, nano: { ...DEFAULT_BASE_LIFE_NANO } },
              t('admin.p211b.saved')
            )
          }
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <TextField
          testId="admin-nano-nameVi"
          label={t('admin.p211b.nano.nameVi')}
          hint={lang === 'vi' ? 'Tên hiển thị đầy đủ cho tài nguyên.' : 'Display name for the resource.'}
          value={nano.nameVi}
          onCommit={(nameVi) => patch({ nameVi })}
        />
        <TextField
          testId="admin-nano-shortVi"
          label={t('admin.p211b.nano.shortVi')}
          hint={lang === 'vi' ? 'Ký hiệu viết tắt hiển thị cạnh số lượng.' : 'Short unit symbol next to amounts.'}
          value={nano.shortVi}
          onCommit={(shortVi) => patch({ shortVi })}
        />
        <NumField
          testId="admin-nano-storageBase"
          label={t('admin.p211b.nano.storageBase')}
          hint={lang === 'vi' ? 'Sức chứa kho NM gốc cho căn cứ thường.' : 'Base NM storage for normal bases.'}
          example={ex(`${fmt(nano.storageBase, lang)} ${nano.shortVi}`)}
          value={nano.storageBase}
          max={NANO_MAX_STORAGE}
          onCommit={(storageBase) => patch({ storageBase })}
        />
        <NumField
          testId="admin-nano-capitalStorageBase"
          label={t('admin.p211b.nano.capitalStorageBase')}
          hint={lang === 'vi' ? 'Sức chứa kho NM gốc cho tổng hành dinh.' : 'Base NM storage for the capital.'}
          example={ex(`${fmt(nano.capitalStorageBase, lang)} ${nano.shortVi}`)}
          value={nano.capitalStorageBase}
          max={NANO_MAX_STORAGE}
          onCommit={(capitalStorageBase) => patch({ capitalStorageBase })}
        />
        <NumField
          testId="admin-nano-lootMin"
          label={t('admin.p211b.nano.lootMin')}
          hint={lang === 'vi' ? 'NM tối thiểu rơi theo mỗi cấp địch hạ gục.' : 'Min NM loot per defeated enemy level.'}
          example={ex(
            lang === 'vi'
              ? `Địch cấp 10 rơi tối thiểu ${fmt(nano.lootPerEnemyLevelMin * 10, lang)} ${nano.shortVi}`
              : `Lv 10 enemy drops min ${fmt(nano.lootPerEnemyLevelMin * 10, lang)} ${nano.shortVi}`
          )}
          value={nano.lootPerEnemyLevelMin}
          integer={false}
          step={0.5}
          onCommit={(lootPerEnemyLevelMin) => patch({ lootPerEnemyLevelMin })}
        />
        <NumField
          testId="admin-nano-lootMax"
          label={t('admin.p211b.nano.lootMax')}
          hint={lang === 'vi' ? 'NM tối đa rơi theo mỗi cấp địch hạ gục.' : 'Max NM loot per defeated enemy level.'}
          example={ex(
            lang === 'vi'
              ? `Địch cấp 10 rơi tối đa ${fmt(Math.max(nano.lootPerEnemyLevelMin, nano.lootPerEnemyLevelMax) * 10, lang)} ${nano.shortVi}`
              : `Lv 10 enemy drops max ${fmt(Math.max(nano.lootPerEnemyLevelMin, nano.lootPerEnemyLevelMax) * 10, lang)} ${nano.shortVi}`
          )}
          value={nano.lootPerEnemyLevelMax}
          integer={false}
          step={0.5}
          onCommit={(lootPerEnemyLevelMax) => patch({ lootPerEnemyLevelMax })}
        />
        <NumField
          testId="admin-nano-crPerNm"
          label={t('admin.p211b.nano.crPerNm')}
          hint={lang === 'vi' ? 'Giá trị CR tương đương 1 đơn vị NM.' : 'CR equivalent for 1 NM unit.'}
          example={ex(`1.000 ${nano.shortVi} = ${fmt(nano.crPerNm * 1000, lang)} CR`)}
          value={nano.crPerNm}
          onCommit={(crPerNm) => patch({ crPerNm })}
        />
        <NumField
          testId="admin-nano-industryCrPerNm"
          label={t('admin.p211b.nano.industryCrPerNm')}
          hint={lang === 'vi' ? 'Lượng CR công nghiệp để tạo ra 1 NM.' : 'Industry CR output needed for 1 NM.'}
          example={ex(
            nano.industryCrPerNm > 0
              ? `10.000 CR = ${fmt(10000 / nano.industryCrPerNm, lang)} ${nano.shortVi}`
              : '0'
          )}
          value={nano.industryCrPerNm}
          onCommit={(industryCrPerNm) => patch({ industryCrPerNm })}
        />
        <NumField
          testId="admin-nano-marketFeePct"
          label={t('admin.p211b.nano.marketFeePct')}
          hint={lang === 'vi' ? 'Phần trăm phí khi trao đổi NM trên chợ.' : 'Market fee percent when trading NM.'}
          example={ex(
            lang === 'vi'
              ? `Bán 10.000 CR mất phí ${fmt((10000 * nano.marketFeePct) / 100, lang)} CR`
              : `10,000 CR trade costs ${fmt((10000 * nano.marketFeePct) / 100, lang)} CR`
          )}
          value={nano.marketFeePct}
          max={100}
          integer={false}
          step={0.5}
          onCommit={(marketFeePct) => patch({ marketFeePct })}
        />
        <NumField
          testId="admin-nano-sharePctPerMonth"
          label={t('admin.p211b.nano.sharePctPerMonth')}
          hint={lang === 'vi' ? 'Phần trăm tồn kho chia sẻ cho căn cứ thiếu mỗi tháng.' : 'Monthly % of surplus shared to low bases.'}
          example={ex(
            lang === 'vi'
              ? `Kho 10.000 ${nano.shortVi} chia ${fmt((10000 * nano.sharePctPerMonth) / 100, lang)} ${nano.shortVi}/tháng`
              : `10,000 ${nano.shortVi} stock shares ${fmt((10000 * nano.sharePctPerMonth) / 100, lang)} ${nano.shortVi}/mo`
          )}
          value={nano.sharePctPerMonth}
          max={100}
          integer={false}
          step={0.5}
          onCommit={(sharePctPerMonth) => patch({ sharePctPerMonth })}
        />
        <NumField
          testId="admin-nano-shareBelowPct"
          label={t('admin.p211b.nano.shareBelowPct')}
          hint={lang === 'vi' ? 'Căn cứ dưới ngưỡng % kho này sẽ được chia sẻ NM.' : 'Bases below this storage % receive NM share.'}
          example={ex(
            lang === 'vi'
              ? `Nhận khi dưới ${fmt((nano.storageBase * nano.shareBelowPct) / 100, lang)} ${nano.shortVi}`
              : `Receives below ${fmt((nano.storageBase * nano.shareBelowPct) / 100, lang)} ${nano.shortVi}`
          )}
          value={nano.shareBelowPct}
          max={100}
          integer={false}
          step={0.5}
          onCommit={(shareBelowPct) => patch({ shareBelowPct })}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Việc làm, thuế & trợ cấp
// ---------------------------------------------------------------------------
export function BaseLifeJobsAdminBlock({ onFlash }: ResidentsBlockProps) {
  const { lang, t, cfg, commitBaseLife } = useEditors(onFlash);
  const jobs = sanitizeBaseLifeJobsConfig(cfg.jobs);
  const ex = (text: string) => t('admin.p211b.example', { text });
  const patch = (p: Partial<BaseLifeJobsConfig>) =>
    commitBaseLife({ ...cfg, jobs: sanitizeBaseLifeJobsConfig({ ...jobs, ...p }) });
  const setOut = (g: BuildingJobGroup, v: number) =>
    patch({ outputPer1000: { ...jobs.outputPer1000, [g]: v } });
  const setNatTax = (g: BuildingJobGroup, v: number) =>
    patch({ nationalTaxPct: { ...jobs.nationalTaxPct, [g]: v } });

  return (
    <div data-testid="admin-baselife-jobs-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 min-w-[200px]">
          <SwitchRow
            testId="admin-jobs-enabled"
            label={`${t('admin.p211b.enabled')} — ${t('admin.baselifeSection.jobs.title')}`}
            checked={jobs.enabled}
            onChange={(enabled) => patch({ enabled })}
          />
          <SwitchRow
            testId="admin-jobs-nationInterest"
            label={t('admin.p211b.jobs.nationInterest')}
            checked={jobs.nationInterestEnabled}
            onChange={(nationInterestEnabled) => patch({ nationInterestEnabled })}
          />
        </div>
        <ResetBtn
          testId="admin-jobs-reset"
          label={t('admin.p211b.reset')}
          onClick={() =>
            commitBaseLife(
              { ...cfg, jobs: cloneBaseLifeJobsConfig(DEFAULT_BASE_LIFE_JOBS) },
              t('admin.p211b.saved')
            )
          }
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <NumField
          testId="admin-jobs-workforcePct"
          label={t('admin.p211b.jobs.workforcePct')}
          hint={lang === 'vi' ? 'Phần trăm dân số trong độ tuổi lao động.' : 'Share of residents in the workforce.'}
          example={ex(
            lang === 'vi'
              ? `10.000 dân -> ${fmt(10000 * (jobs.workforcePct / 100), lang)} lao động`
              : `10,000 pop -> ${fmt(10000 * (jobs.workforcePct / 100), lang)} workers`
          )}
          value={jobs.workforcePct}
          max={100}
          integer={false}
          onCommit={(workforcePct) => patch({ workforcePct })}
        />
        <NumField
          testId="admin-jobs-minStaffPct"
          label={t('admin.p211b.jobs.minStaffPct')}
          hint={lang === 'vi' ? 'Mức nhân lực tối thiểu để công trình còn chạy.' : 'Minimum staffing % for a building to run.'}
          example={ex(
            lang === 'vi'
              ? `Cần 100 người -> tối thiểu ${fmt(jobs.minStaffPct, lang)} người`
              : `Needs 100 -> min ${fmt(jobs.minStaffPct, lang)} staff`
          )}
          value={jobs.minStaffPct}
          max={100}
          integer={false}
          onCommit={(minStaffPct) => patch({ minStaffPct })}
        />
        <NumField
          testId="admin-jobs-fundTargetMonths"
          label={t('admin.p211b.jobs.fundTargetMonths')}
          hint={lang === 'vi' ? 'Số tháng chi tiêu căn cứ muốn dự trữ.' : 'Target reserve months of upkeep.'}
          example={ex(
            lang === 'vi'
              ? `Chi 1.000 CR/tháng -> mục tiêu ${fmt(1000 * jobs.fundTargetMonths, lang)} CR`
              : `1,000 CR/mo -> target ${fmt(1000 * jobs.fundTargetMonths, lang)} CR`
          )}
          value={jobs.fundTargetMonths}
          integer={false}
          onCommit={(fundTargetMonths) => patch({ fundTargetMonths })}
        />
        <NumField
          testId="admin-jobs-localTaxMin"
          label={t('admin.p211b.jobs.localTaxMin')}
          hint={lang === 'vi' ? 'Mức thuế địa phương thấp nhất chỉ huy đặt được.' : 'Lowest local tax a commander can set.'}
          example={ex(`${fmt(jobs.localTaxMin, lang)}% – ${fmt(jobs.localTaxMax, lang)}%`)}
          value={jobs.localTaxMin}
          max={100}
          integer={false}
          onCommit={(localTaxMin) => patch({ localTaxMin })}
        />
        <NumField
          testId="admin-jobs-localTaxMax"
          label={t('admin.p211b.jobs.localTaxMax')}
          hint={lang === 'vi' ? 'Mức thuế địa phương cao nhất.' : 'Highest allowed local tax.'}
          example={ex(`${fmt(jobs.localTaxMin, lang)}% – ${fmt(jobs.localTaxMax, lang)}%`)}
          value={jobs.localTaxMax}
          max={100}
          integer={false}
          onCommit={(localTaxMax) => patch({ localTaxMax })}
        />
        <NumField
          testId="admin-jobs-heavyTaxWarnPct"
          label={t('admin.p211b.jobs.heavyTaxWarnPct')}
          hint={lang === 'vi' ? 'Ngưỡng cảnh báo thuế nặng trên màn hình căn cứ.' : 'Warning threshold for heavy tax.'}
          example={ex(
            lang === 'vi'
              ? `Tổng thuế > ${fmt(jobs.heavyTaxWarnPct, lang)}% sẽ hiện cảnh báo`
              : `Total tax > ${fmt(jobs.heavyTaxWarnPct, lang)}% warns`
          )}
          value={jobs.heavyTaxWarnPct}
          max={100}
          integer={false}
          onCommit={(heavyTaxWarnPct) => patch({ heavyTaxWarnPct })}
        />
        <NumField
          testId="admin-jobs-autoTaxMin"
          label={t('admin.p211b.jobs.autoTaxMin')}
          hint={lang === 'vi' ? 'Biên dưới cho chế độ thuế tự động.' : 'Lower bound for auto tax.'}
          example={ex(`${fmt(jobs.autoTaxMin, lang)}% – ${fmt(jobs.autoTaxMax, lang)}%`)}
          value={jobs.autoTaxMin}
          max={100}
          integer={false}
          onCommit={(autoTaxMin) => patch({ autoTaxMin })}
        />
        <NumField
          testId="admin-jobs-autoTaxMax"
          label={t('admin.p211b.jobs.autoTaxMax')}
          hint={lang === 'vi' ? 'Biên trên cho chế độ thuế tự động.' : 'Upper bound for auto tax.'}
          example={ex(`${fmt(jobs.autoTaxMin, lang)}% – ${fmt(jobs.autoTaxMax, lang)}%`)}
          value={jobs.autoTaxMax}
          max={100}
          integer={false}
          onCommit={(autoTaxMax) => patch({ autoTaxMax })}
        />
        <NumField
          testId="admin-jobs-autoStepPerMonth"
          label={t('admin.p211b.jobs.autoStepPerMonth')}
          hint={lang === 'vi' ? 'Mỗi tháng thuế tự động đổi tối đa bao nhiêu %.' : 'Max % step auto tax changes per month.'}
          example={ex(`±${fmt(jobs.autoStepPerMonth, lang)}% / ${lang === 'vi' ? 'tháng' : 'mo'}`)}
          value={jobs.autoStepPerMonth}
          max={100}
          integer={false}
          onCommit={(autoStepPerMonth) => patch({ autoStepPerMonth })}
        />
        <NumField
          testId="admin-jobs-autoLowerBelow"
          label={t('admin.p211b.jobs.autoLowerBelow')}
          hint={lang === 'vi' ? 'Hài lòng dưới ngưỡng này thì tự giảm thuế.' : 'Auto-lower tax below this happiness.'}
          example={ex(`< ${fmt(jobs.autoLowerBelowHappiness, lang)} -> -${fmt(jobs.autoStepPerMonth, lang)}%`)}
          value={jobs.autoLowerBelowHappiness}
          max={100}
          integer={false}
          onCommit={(autoLowerBelowHappiness) => patch({ autoLowerBelowHappiness })}
        />
        <NumField
          testId="admin-jobs-autoRaiseAbove"
          label={t('admin.p211b.jobs.autoRaiseAbove')}
          hint={lang === 'vi' ? 'Hài lòng trên ngưỡng này thì có thể tăng thuế.' : 'May raise tax above this happiness.'}
          example={ex(`> ${fmt(jobs.autoRaiseAboveHappiness, lang)} -> +${fmt(jobs.autoStepPerMonth, lang)}%`)}
          value={jobs.autoRaiseAboveHappiness}
          max={100}
          integer={false}
          onCommit={(autoRaiseAboveHappiness) => patch({ autoRaiseAboveHappiness })}
        />
        <NumField
          testId="admin-jobs-welfareCost"
          label={t('admin.p211b.jobs.welfareCost')}
          hint={lang === 'vi' ? 'Chi phí trợ cấp mỗi tháng trên 1.000 dân ở mức 100%.' : 'Monthly welfare cost per 1,000 pop at 100%.'}
          example={ex(
            lang === 'vi'
              ? `10.000 dân @ 100% tốn ${fmt(jobs.welfare.costPer1000PerMonth * 10, lang)} CR`
              : `10,000 pop @ 100% costs ${fmt(jobs.welfare.costPer1000PerMonth * 10, lang)} CR`
          )}
          value={jobs.welfare.costPer1000PerMonth}
          integer={false}
          onCommit={(costPer1000PerMonth) =>
            patch({ welfare: { ...jobs.welfare, costPer1000PerMonth } })
          }
        />
        <NumField
          testId="admin-jobs-welfareCancel"
          label={t('admin.p211b.jobs.welfareCancel')}
          hint={lang === 'vi' ? 'Tỷ lệ xóa bỏ điểm trừ thất nghiệp ở mức 100%.' : 'Unemployment penalty cancelled at 100%.'}
          example={ex(
            lang === 'vi'
              ? `Mức 100% giảm ${fmt(jobs.welfare.cancelPctAt100, lang)}% bất mãn`
              : `100% cancels ${fmt(jobs.welfare.cancelPctAt100, lang)}% penalty`
          )}
          value={jobs.welfare.cancelPctAt100}
          max={100}
          integer={false}
          onCommit={(cancelPctAt100) =>
            patch({ welfare: { ...jobs.welfare, cancelPctAt100 } })
          }
        />
        <NumField
          testId="admin-jobs-welfareExtraHappy"
          label={t('admin.p211b.jobs.welfareExtraHappy')}
          hint={lang === 'vi' ? 'Điểm Hài lòng thưởng thêm mỗi 100% vượt 200%.' : 'Bonus happiness per 100% above 200%.'}
          example={ex(
            lang === 'vi'
              ? `Ở 300%: +${fmt(jobs.welfare.extraHappinessPer100Above200, lang)} điểm`
              : `At 300%: +${fmt(jobs.welfare.extraHappinessPer100Above200, lang)} pts`
          )}
          value={jobs.welfare.extraHappinessPer100Above200}
          max={100}
          integer={false}
          onCommit={(extraHappinessPer100Above200) =>
            patch({ welfare: { ...jobs.welfare, extraHappinessPer100Above200 } })
          }
        />
        <NumField
          testId="admin-jobs-welfareMaxPct"
          label={t('admin.p211b.jobs.welfareMaxPct')}
          hint={lang === 'vi' ? 'Mức trần % trợ cấp cho căn cứ.' : 'Maximum welfare level percent.'}
          example={ex(`0% – ${fmt(jobs.welfare.maxLevelPct, lang)}%`)}
          value={jobs.welfare.maxLevelPct}
          onCommit={(maxLevelPct) =>
            patch({ welfare: { ...jobs.welfare, maxLevelPct } })
          }
        />
        <NumField
          testId="admin-jobs-purchaseBasePct"
          label={t('admin.p211b.jobs.purchaseBasePct')}
          hint={lang === 'vi' ? 'Phần trăm thuế mua sắm nộp về quỹ căn cứ.' : 'Purchase tax share going to base fund.'}
          example={ex(
            lang === 'vi'
              ? `Đơn 10.000 CR -> căn cứ +${fmt((10000 * jobs.purchaseTax.basePct) / 100, lang)} CR`
              : `10,000 CR sale -> base +${fmt((10000 * jobs.purchaseTax.basePct) / 100, lang)} CR`
          )}
          value={jobs.purchaseTax.basePct}
          max={100}
          integer={false}
          onCommit={(basePct) =>
            patch({ purchaseTax: { ...jobs.purchaseTax, basePct } })
          }
        />
        <NumField
          testId="admin-jobs-purchaseNationPct"
          label={t('admin.p211b.jobs.purchaseNationPct')}
          hint={lang === 'vi' ? 'Phần trăm thuế mua sắm nộp về quỹ quốc gia.' : 'Purchase tax share going to nation fund.'}
          example={ex(
            lang === 'vi'
              ? `Đơn 10.000 CR -> quốc gia +${fmt((10000 * jobs.purchaseTax.nationPct) / 100, lang)} CR`
              : `10,000 CR sale -> nation +${fmt((10000 * jobs.purchaseTax.nationPct) / 100, lang)} CR`
          )}
          value={jobs.purchaseTax.nationPct}
          max={100}
          integer={false}
          onCommit={(nationPct) =>
            patch({ purchaseTax: { ...jobs.purchaseTax, nationPct } })
          }
        />
      </div>

      <div className="space-y-1.5 min-w-0">
        <p className="text-[11px] font-semibold text-slate-300">
          {t('admin.p211b.jobs.outputGroup')}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 min-w-0">
          {ALL_JOB_GROUPS.map((g) => (
            <NumField
              key={`out-${g}`}
              testId={`admin-jobs-output-${g}`}
              label={t(`admin.p211b.job.${g}` as TranslationKey)}
              hint={t('admin.p211b.jobs.outputGroup')}
              example={ex(`5.000 = ${fmt(jobs.outputPer1000[g] * 5, lang)} CR`)}
              value={jobs.outputPer1000[g]}
              integer={false}
              onCommit={(v) => setOut(g, v)}
            />
          ))}
        </div>
      </div>

      <div className="space-y-1.5 min-w-0">
        <p className="text-[11px] font-semibold text-slate-300">
          {t('admin.p211b.jobs.natTaxGroup')}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 min-w-0">
          {ALL_JOB_GROUPS.map((g) => (
            <NumField
              key={`tax-${g}`}
              testId={`admin-jobs-nattax-${g}`}
              label={t(`admin.p211b.job.${g}` as TranslationKey)}
              hint={t('admin.p211b.jobs.natTaxGroup')}
              example={ex(`1.000 CR -> ${fmt((1000 * jobs.nationalTaxPct[g]) / 100, lang)} CR`)}
              value={jobs.nationalTaxPct[g]}
              max={100}
              integer={false}
              onCommit={(v) => setNatTax(g, v)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Hài lòng & Gắn bó
// ---------------------------------------------------------------------------
export function BaseLifeMoodAdminBlock({ onFlash }: ResidentsBlockProps) {
  const { lang, t, cfg, commitBaseLife } = useEditors(onFlash);
  const mood = sanitizeBaseLifeMoodConfig(cfg.mood);
  const ex = (text: string) => t('admin.p211b.example', { text });
  const patch = (p: Partial<BaseLifeMoodConfig>) =>
    commitBaseLife({ ...cfg, mood: sanitizeBaseLifeMoodConfig({ ...mood, ...p }) });

  return (
    <div data-testid="admin-baselife-mood-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex-1 min-w-[200px]">
          <SwitchRow
            testId="admin-mood-enabled"
            label={`${t('admin.p211b.enabled')} — ${t('admin.baselifeSection.mood.title')}`}
            checked={mood.enabled}
            onChange={(enabled) => patch({ enabled })}
          />
        </div>
        <ResetBtn
          testId="admin-mood-reset"
          label={t('admin.p211b.reset')}
          onClick={() =>
            commitBaseLife(
              {
                ...cfg,
                mood: {
                  ...DEFAULT_BASE_LIFE_MOOD_CONFIG,
                  bandTerm: { ...DEFAULT_BASE_LIFE_MOOD_CONFIG.bandTerm },
                },
              },
              t('admin.p211b.saved')
            )
          }
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <NumField
          testId="admin-mood-startHappiness"
          label={t('admin.p211b.mood.startHappiness')}
          hint={lang === 'vi' ? 'Điểm Hài lòng mặc định của căn cứ mới.' : 'Default starting happiness.'}
          example={ex(`${fmt(mood.startHappiness, lang)} / 100`)}
          value={mood.startHappiness}
          max={100}
          integer={false}
          onCommit={(startHappiness) => patch({ startHappiness })}
        />
        <NumField
          testId="admin-mood-driftPerDay"
          label={t('admin.p211b.mood.driftPerDay')}
          hint={lang === 'vi' ? 'Mỗi ngày Hài lòng đổi tối đa bao nhiêu điểm.' : 'Max happiness points drifted per day.'}
          example={ex(`${fmt(mood.driftPerDay * 30, lang)} / 30d`)}
          value={mood.driftPerDay}
          max={100}
          integer={false}
          step={0.1}
          onCommit={(driftPerDay) => patch({ driftPerDay })}
        />
        <NumField
          testId="admin-mood-underAttackTerm"
          label={t('admin.p211b.mood.underAttackTerm')}
          hint={lang === 'vi' ? 'Điểm cộng/trừ khi căn cứ đang bị công kích.' : 'Modifier while under attack.'}
          example={ex(`${fmt(mood.startHappiness + mood.underAttackTerm, lang)} / 100`)}
          value={mood.underAttackTerm}
          min={-100}
          max={100}
          integer={false}
          onCommit={(underAttackTerm) => patch({ underAttackTerm })}
        />
        <NumField
          testId="admin-mood-supplyPerPoint"
          label={t('admin.p211b.mood.supplyPerPoint')}
          hint={lang === 'vi' ? 'Mỗi X tiếp tế đổi 1 điểm Hài lòng.' : 'Supply units per 1 happiness point.'}
          example={ex(`100 -> +${fmt(100 / Math.max(0.01, mood.supplyPerPoint), lang)} pts`)}
          value={mood.supplyPerPoint}
          min={0.01}
          max={100}
          integer={false}
          step={0.5}
          onCommit={(supplyPerPoint) => patch({ supplyPerPoint })}
        />
        <NumField
          testId="admin-mood-taxPerPoint"
          label={t('admin.p211b.mood.taxPerPoint')}
          hint={lang === 'vi' ? 'Thuế % gây giảm 1 điểm Hài lòng.' : 'Tax % causing -1 happiness.'}
          example={ex(
            mood.taxPerPoint > 0
              ? `20% -> -${fmt(20 / mood.taxPerPoint, lang)} pts`
              : '0'
          )}
          value={mood.taxPerPoint}
          max={100}
          integer={false}
          step={0.5}
          onCommit={(taxPerPoint) => patch({ taxPerPoint })}
        />
        <NumField
          testId="admin-mood-unempStepPct"
          label={t('admin.p211b.mood.unempStepPct')}
          hint={lang === 'vi' ? 'Mỗi bước % thất nghiệp chịu phạt.' : 'Unemployment % per penalty step.'}
          example={ex(`20% = ${fmt(20 / Math.max(0.01, mood.unemploymentStepPct), lang)} steps`)}
          value={mood.unemploymentStepPct}
          min={0.01}
          max={100}
          integer={false}
          onCommit={(unemploymentStepPct) => patch({ unemploymentStepPct })}
        />
        <NumField
          testId="admin-mood-unempStepPoints"
          label={t('admin.p211b.mood.unempStepPoints')}
          hint={lang === 'vi' ? 'Số điểm trừ cho mỗi bước thất nghiệp.' : 'Happiness penalty per step.'}
          example={ex(
            `20% -> -${fmt((20 / Math.max(0.01, mood.unemploymentStepPct)) * mood.unemploymentStepPoints, lang)} pts`
          )}
          value={mood.unemploymentStepPoints}
          max={100}
          integer={false}
          onCommit={(unemploymentStepPoints) => patch({ unemploymentStepPoints })}
        />
        <NumField
          testId="admin-mood-unrestWeight"
          label={t('admin.p211b.mood.unrestWeight')}
          hint={lang === 'vi' ? 'Mức giảm Hài lòng do bất ổn xã hội.' : 'Unrest penalty weight.'}
          example={ex(`-${fmt(mood.unrestWeight, lang)} pts`)}
          value={mood.unrestWeight}
          max={100}
          integer={false}
          onCommit={(unrestWeight) => patch({ unrestWeight })}
        />
        <NumField
          testId="admin-mood-strikeBelow"
          label={t('admin.p211b.mood.strikeBelow')}
          hint={lang === 'vi' ? 'Dưới mức này dân sẽ đình công.' : 'Below this threshold residents strike.'}
          example={ex(`< ${fmt(mood.strikeBelow, lang)} -> ${fmt(mood.strikeOutputPct, lang)}%`)}
          value={mood.strikeBelow}
          max={100}
          integer={false}
          onCommit={(strikeBelow) => patch({ strikeBelow })}
        />
        <NumField
          testId="admin-mood-strikeOutputPct"
          label={t('admin.p211b.mood.strikeOutputPct')}
          hint={lang === 'vi' ? 'Sản lượng còn lại khi đình công (%).' : 'Output % while on strike.'}
          example={ex(`1.000 CR -> ${fmt((1000 * mood.strikeOutputPct) / 100, lang)} CR`)}
          value={mood.strikeOutputPct}
          integer={false}
          onCommit={(strikeOutputPct) => patch({ strikeOutputPct })}
        />
        <NumField
          testId="admin-mood-enthusiasmAbove"
          label={t('admin.p211b.mood.enthusiasmAbove')}
          hint={lang === 'vi' ? 'Trên mức này dân làm việc nhiệt huyết.' : 'Above this threshold residents get a bonus.'}
          example={ex(`> ${fmt(mood.enthusiasmAbove, lang)} -> ${fmt(mood.enthusiasmOutputPct, lang)}%`)}
          value={mood.enthusiasmAbove}
          max={100}
          integer={false}
          onCommit={(enthusiasmAbove) => patch({ enthusiasmAbove })}
        />
        <NumField
          testId="admin-mood-enthusiasmOutputPct"
          label={t('admin.p211b.mood.enthusiasmOutputPct')}
          hint={lang === 'vi' ? 'Sản lượng khi nhiệt huyết (%).' : 'Output % during enthusiasm.'}
          example={ex(`1.000 CR -> ${fmt((1000 * mood.enthusiasmOutputPct) / 100, lang)} CR`)}
          value={mood.enthusiasmOutputPct}
          integer={false}
          onCommit={(enthusiasmOutputPct) => patch({ enthusiasmOutputPct })}
        />
        <NumField
          testId="admin-mood-attractionPerPoint"
          label={t('admin.p211b.mood.attractionPerPoint')}
          hint={lang === 'vi' ? 'Sức hút di cư cộng thêm mỗi điểm Hài lòng.' : 'Migration attraction per happiness pt.'}
          example={ex(`+20 pts -> +${fmt(20 * mood.attractionPerPoint, lang)}%`)}
          value={mood.attractionPerPoint}
          max={100}
          integer={false}
          step={0.1}
          onCommit={(attractionPerPoint) => patch({ attractionPerPoint })}
        />
        <NumField
          testId="admin-mood-unhappyPushBelow"
          label={t('admin.p211b.mood.unhappyPushBelow')}
          hint={lang === 'vi' ? 'Dưới mức này dân bắt đầu muốn rời đi.' : 'Below this threshold residents push out.'}
          example={ex(`< ${fmt(mood.unhappyPushBelow, lang)}`)}
          value={mood.unhappyPushBelow}
          max={100}
          integer={false}
          onCommit={(unhappyPushBelow) => patch({ unhappyPushBelow })}
        />
        <NumField
          testId="admin-mood-unhappyPushWeight"
          label={t('admin.p211b.mood.unhappyPushWeight')}
          hint={lang === 'vi' ? 'Hệ số nhân đẩy dân khi không hài lòng.' : 'Push multiplier when unhappy.'}
          example={ex(`10 pts -> ${fmt(10 * mood.unhappyPushWeight, lang)}%`)}
          value={mood.unhappyPushWeight}
          max={100}
          integer={false}
          step={0.1}
          onCommit={(unhappyPushWeight) => patch({ unhappyPushWeight })}
        />
        <NumField
          testId="admin-mood-settleMonths"
          label={t('admin.p211b.mood.settleMonths')}
          hint={lang === 'vi' ? 'Số tháng cư trú để trở thành dân gắn bó.' : 'Months required to settle.'}
          example={ex(`${fmt(mood.settleMonths, lang)} ${lang === 'vi' ? 'tháng' : 'mo'}`)}
          value={mood.settleMonths}
          min={1}
          onCommit={(settleMonths) => patch({ settleMonths })}
        />
        <NumField
          testId="admin-mood-settledPushMult"
          label={t('admin.p211b.mood.settledPushMult')}
          hint={lang === 'vi' ? 'Hệ số đẩy đi của cư dân đã gắn bó (0–1).' : 'Push multiplier for settled residents (0–1).'}
          example={ex(`10% -> ${fmt(10 * mood.settledPushMult, lang)}%`)}
          value={mood.settledPushMult}
          max={1}
          integer={false}
          step={0.05}
          onCommit={(settledPushMult) => patch({ settledPushMult })}
        />
        <NumField
          testId="admin-mood-initialSettledPct"
          label={t('admin.p211b.mood.initialSettledPct')}
          hint={lang === 'vi' ? 'Tỷ lệ dân gắn bó ban đầu khi tạo căn cứ.' : 'Initial settled population share.'}
          example={ex(`1.000 -> ${fmt(1000 * (mood.initialSettledPct / 100), lang)}`)}
          value={mood.initialSettledPct}
          max={100}
          integer={false}
          onCommit={(initialSettledPct) => patch({ initialSettledPct })}
        />
        <NumField
          testId="admin-mood-unrestYearlyPct"
          label={t('admin.p211b.mood.unrestYearlyPct')}
          hint={lang === 'vi' ? 'Xác suất xảy ra bất ổn hàng năm (%).' : 'Annual unrest probability (%).'}
          example={ex(`~${fmt(mood.unrestYearlyPct / 12, lang)}% / ${lang === 'vi' ? 'tháng' : 'mo'}`)}
          value={mood.unrestYearlyPct}
          max={100}
          integer={false}
          onCommit={(unrestYearlyPct) => patch({ unrestYearlyPct })}
        />
      </div>

      <div className="space-y-1.5 min-w-0">
        <p className="text-[11px] font-semibold text-slate-300">
          {t('admin.p211b.mood.bandTerm')}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 min-w-0">
          {BAND_KEYS.map((b) => (
            <NumField
              key={`band-${b}`}
              testId={`admin-mood-band-${b}`}
              label={t(`admin.p211b.band.${b}` as TranslationKey)}
              hint={t('admin.p211b.mood.bandTerm')}
              example={ex(`${fmt(mood.startHappiness + mood.bandTerm[b], lang)} / 100`)}
              value={mood.bandTerm[b]}
              min={-100}
              max={100}
              integer={false}
              onCommit={(v) => patch({ bandTerm: { ...mood.bandTerm, [b]: v } })}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Di cư & tị nạn
// ---------------------------------------------------------------------------
export function BaseLifeMigrationAdminBlock({ onFlash }: ResidentsBlockProps) {
  const { lang, t, cfg, commitBaseLife } = useEditors(onFlash);
  const mig = sanitizeBaseLifeMigration2Config(cfg.migration2);
  const ex = (text: string) => t('admin.p211b.example', { text });
  const patch = (p: Partial<BaseLifeMigration2Config>) =>
    commitBaseLife({
      ...cfg,
      migration2: sanitizeBaseLifeMigration2Config({ ...mig, ...p }),
    });

  return (
    <div data-testid="admin-baselife-migration-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 min-w-[200px]">
          <SwitchRow
            testId="admin-migration-enabled"
            label={`${t('admin.p211b.enabled')} — ${t('admin.baselifeSection.migration.title')}`}
            checked={mig.enabled}
            onChange={(enabled) => patch({ enabled })}
          />
          <SwitchRow
            testId="admin-migration-policyAuto"
            label={t('admin.p211b.mig.policyAuto')}
            checked={mig.policyAuto}
            onChange={(policyAuto) => patch({ policyAuto })}
          />
        </div>
        <ResetBtn
          testId="admin-migration-reset"
          label={t('admin.p211b.reset')}
          onClick={() =>
            commitBaseLife(
              { ...cfg, migration2: { ...DEFAULT_BASE_LIFE_MIGRATION2_CONFIG } },
              t('admin.p211b.saved')
            )
          }
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <NumField
          testId="admin-mig-warStayPct"
          label={t('admin.p211b.mig.warStayPct')}
          hint={lang === 'vi' ? 'Tỷ lệ dân ở lại căn cứ khi có chiến sự.' : 'Share of residents staying during war.'}
          example={ex(`1.000 -> ${fmt(1000 * (mig.warStayPct / 100), lang)}`)}
          value={mig.warStayPct}
          max={100}
          integer={false}
          onCommit={(warStayPct) => patch({ warStayPct })}
        />
        <NumField
          testId="admin-mig-warStayHappyMax"
          label={t('admin.p211b.mig.warStayHappyMax')}
          hint={lang === 'vi' ? 'Tỷ lệ ở lại cộng thêm tối đa nhờ Hài lòng.' : 'Max stay bonus from high happiness.'}
          example={ex(`${fmt(Math.min(100, mig.warStayPct + mig.warStayHappyBonusMax), lang)}% max`)}
          value={mig.warStayHappyBonusMax}
          max={100}
          integer={false}
          onCommit={(warStayHappyBonusMax) => patch({ warStayHappyBonusMax })}
        />
        <NumField
          testId="admin-mig-unempPull"
          label={t('admin.p211b.mig.unempPull')}
          hint={lang === 'vi' ? 'Sức hút từ việc làm dư dả.' : 'Pull per open job ratio point.'}
          example={ex(`+10 pts -> +${fmt(10 * mig.unemploymentPullPerPoint, lang)}%`)}
          value={mig.unemploymentPullPerPoint}
          max={100}
          integer={false}
          step={0.1}
          onCommit={(unemploymentPullPerPoint) => patch({ unemploymentPullPerPoint })}
        />
        <NumField
          testId="admin-mig-jobsPushWeight"
          label={t('admin.p211b.mig.jobsPushWeight')}
          hint={lang === 'vi' ? 'Hệ số đẩy dân rời đi khi thiếu việc làm.' : 'Push weight when jobs are scarce.'}
          example={ex(`10% -> ${fmt(10 * mig.jobsPushWeight, lang)}%`)}
          value={mig.jobsPushWeight}
          max={100}
          integer={false}
          step={0.1}
          onCommit={(jobsPushWeight) => patch({ jobsPushWeight })}
        />
        <NumField
          testId="admin-mig-capitalBonusPct"
          label={t('admin.p211b.mig.capitalBonusPct')}
          hint={lang === 'vi' ? 'Sức hút di cư thưởng thêm cho tổng hành dinh.' : 'Attraction bonus for the capital.'}
          example={ex(`+${fmt(mig.capitalBonusPct, lang)}%`)}
          value={mig.capitalBonusPct}
          max={100}
          integer={false}
          onCommit={(capitalBonusPct) => patch({ capitalBonusPct })}
        />
        <NumField
          testId="admin-mig-daysPerHop"
          label={t('admin.p211b.mig.daysPerHop')}
          hint={lang === 'vi' ? 'Số ngày đoàn di cư cần để đi qua 1 chặng.' : 'Days needed per hop.'}
          example={ex(`3 hops = ${fmt(Math.max(mig.minTravelDays, mig.daysPerHop * 3), lang)}d`)}
          value={mig.daysPerHop}
          integer={false}
          step={0.5}
          onCommit={(daysPerHop) => patch({ daysPerHop })}
        />
        <NumField
          testId="admin-mig-minTravelDays"
          label={t('admin.p211b.mig.minTravelDays')}
          hint={lang === 'vi' ? 'Số ngày di chuyển tối thiểu cho mọi tuyến.' : 'Minimum transit duration.'}
          example={ex(`>= ${fmt(mig.minTravelDays, lang)}d`)}
          value={mig.minTravelDays}
          onCommit={(minTravelDays) => patch({ minTravelDays })}
        />
        <NumField
          testId="admin-mig-outsidePct"
          label={t('admin.p211b.mig.outsidePct')}
          hint={lang === 'vi' ? 'Tỷ lệ dân tị nạn từ ngoài phe ta mỗi tháng.' : 'Monthly outside refugee rate.'}
          example={ex(`10.000 -> ${fmt(10000 * (mig.outsideRefugeePctPerMonth / 100), lang)} / ${lang === 'vi' ? 'tháng' : 'mo'}`)}
          value={mig.outsideRefugeePctPerMonth}
          max={100}
          integer={false}
          step={0.1}
          onCommit={(outsideRefugeePctPerMonth) => patch({ outsideRefugeePctPerMonth })}
        />
        <NumField
          testId="admin-mig-outsideHops"
          label={t('admin.p211b.mig.outsideHops')}
          hint={lang === 'vi' ? 'Số chặng tối đa người tị nạn bên ngoài đi tới.' : 'Max hops outside refugees travel.'}
          example={ex(`<= ${fmt(mig.outsideRefugeeHops, lang)} hops`)}
          value={mig.outsideRefugeeHops}
          onCommit={(outsideRefugeeHops) => patch({ outsideRefugeeHops })}
        />
        <NumField
          testId="admin-mig-repPerMonth"
          label={t('admin.p211b.mig.repPerMonth')}
          hint={lang === 'vi' ? 'Điểm uy tín nhân đạo thay đổi mỗi tháng.' : 'Monthly reputation change.'}
          example={ex(`12 ${lang === 'vi' ? 'tháng' : 'mo'} = ${fmt(mig.reputationPerMonth * 12, lang)} pts`)}
          value={mig.reputationPerMonth}
          max={100}
          integer={false}
          step={0.1}
          onCommit={(reputationPerMonth) => patch({ reputationPerMonth })}
        />
        <NumField
          testId="admin-mig-repAttractPct"
          label={t('admin.p211b.mig.repAttractPct')}
          hint={lang === 'vi' ? 'Sức hút di cư trên mỗi điểm uy tín.' : 'Attraction % per reputation point.'}
          example={ex(`50 pts -> +${fmt(50 * mig.reputationAttractionPct, lang)}%`)}
          value={mig.reputationAttractionPct}
          max={100}
          integer={false}
          step={0.1}
          onCommit={(reputationAttractionPct) => patch({ reputationAttractionPct })}
        />
        <NumField
          testId="admin-mig-policyLoyaltyPts"
          label={t('admin.p211b.mig.policyLoyaltyPts')}
          hint={lang === 'vi' ? 'Điểm gắn bó từ chính sách tiếp nhận tốt.' : 'Loyalty points from welcoming policy.'}
          example={ex(`+${fmt(mig.policyLoyaltyPoints, lang)} pts`)}
          value={mig.policyLoyaltyPoints}
          max={100}
          integer={false}
          onCommit={(policyLoyaltyPoints) => patch({ policyLoyaltyPoints })}
        />
        <NumField
          testId="admin-mig-policyLoyaltyMonths"
          label={t('admin.p211b.mig.policyLoyaltyMonths')}
          hint={lang === 'vi' ? 'Thời gian hiệu lực điểm gắn bó chính sách.' : 'Duration of policy loyalty bonus.'}
          example={ex(`${fmt(mig.policyLoyaltyMonths, lang)} ${lang === 'vi' ? 'tháng' : 'mo'}`)}
          value={mig.policyLoyaltyMonths}
          onCommit={(policyLoyaltyMonths) => patch({ policyLoyaltyMonths })}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Trại tạm cư & quỹ xã hội hóa (feed tiers table: add, edit, remove)
// ---------------------------------------------------------------------------
export function BaseLifeCampAdminBlock({ onFlash }: ResidentsBlockProps) {
  const { lang, t, cfg, commitBaseLife } = useEditors(onFlash);
  const camp = sanitizeBaseLifeCampConfig(cfg.camp);
  const ex = (text: string) => t('admin.p211b.example', { text });
  const patch = (p: Partial<BaseLifeCampConfig>) =>
    commitBaseLife({ ...cfg, camp: sanitizeBaseLifeCampConfig({ ...camp, ...p }) });
  const patchSocial = (p: Partial<BaseLifeCampConfig['socialFund']>) =>
    patch({ socialFund: { ...camp.socialFund, ...p } });

  const updateTier = (idx: number, next: Partial<BaseLifeCampFeedTier>) => {
    const nextTiers = camp.feedTiers.map((row, i) =>
      i === idx ? { ...row, ...next } : row
    );
    patch({ feedTiers: nextTiers });
  };

  const addTier = () => {
    const last = camp.feedTiers[camp.feedTiers.length - 1];
    const nextUp = Math.min(100, Math.max(1, (last?.upToPct ?? 0) + 10));
    const nextPeople = Math.max(1, last?.peoplePerCr ?? 100);
    patch({ feedTiers: [...camp.feedTiers, { upToPct: nextUp, peoplePerCr: nextPeople }] });
  };

  const removeTier = (idx: number) => {
    if (camp.feedTiers.length <= 1) return;
    patch({ feedTiers: camp.feedTiers.filter((_, i) => i !== idx) });
  };

  return (
    <div data-testid="admin-baselife-camp-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 min-w-[200px]">
          <SwitchRow
            testId="admin-camp-enabled"
            label={`${t('admin.p211b.enabled')} — ${t('admin.baselifeSection.camp.title')}`}
            checked={camp.enabled}
            onChange={(enabled) => patch({ enabled })}
          />
          <SwitchRow
            testId="admin-camp-social-enabled"
            label={t('admin.p211b.camp.socialEnabled')}
            checked={camp.socialFund.enabled}
            onChange={(enabled) => patchSocial({ enabled })}
          />
          <SwitchRow
            testId="admin-camp-social-campaignEnabled"
            label={t('admin.p211b.camp.campaignEnabled')}
            checked={camp.socialFund.campaignEnabled}
            onChange={(campaignEnabled) => patchSocial({ campaignEnabled })}
          />
        </div>
        <ResetBtn
          testId="admin-camp-reset"
          label={t('admin.p211b.reset')}
          onClick={() =>
            commitBaseLife(
              {
                ...cfg,
                camp: sanitizeBaseLifeCampConfig(DEFAULT_BASE_LIFE_CAMP_CONFIG),
              },
              t('admin.p211b.saved')
            )
          }
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <TextField
          testId="admin-camp-social-nameVi"
          label={t('admin.p211b.camp.socialNameVi')}
          hint={lang === 'vi' ? 'Tên hiển thị của quỹ xã hội hóa.' : 'Display name of the social fund.'}
          value={camp.socialFund.nameVi}
          onCommit={(nameVi) => patchSocial({ nameVi })}
        />
        <NumField
          testId="admin-camp-social-monthlyPoolPct"
          label={t('admin.p211b.camp.monthlyPoolPct')}
          hint={lang === 'vi' ? 'Tỷ lệ ngân sách tháng chuyển vào quỹ.' : 'Monthly budget % routed to the fund.'}
          example={ex(`100.000 CR -> ${fmt((100000 * camp.socialFund.monthlyPoolPct) / 100, lang)} CR`)}
          value={camp.socialFund.monthlyPoolPct}
          max={100}
          integer={false}
          step={0.5}
          onCommit={(monthlyPoolPct) => patchSocial({ monthlyPoolPct })}
        />
        <NumField
          testId="admin-camp-social-bizDonationPct"
          label={t('admin.p211b.camp.bizDonationPct')}
          hint={lang === 'vi' ? 'Tỷ lệ đóng góp từ khu công/thương nghiệp.' : 'Donation % from businesses.'}
          example={ex(`100.000 CR -> ${fmt((100000 * camp.socialFund.bizDonationPct) / 100, lang)} CR`)}
          value={camp.socialFund.bizDonationPct}
          max={100}
          integer={false}
          step={0.5}
          onCommit={(bizDonationPct) => patchSocial({ bizDonationPct })}
        />
        <NumField
          testId="admin-camp-social-campShareDefaultPct"
          label={t('admin.p211b.camp.campShareDefaultPct')}
          hint={lang === 'vi' ? 'Tỷ lệ mặc định quỹ chi cho trại tạm cư.' : 'Default share spent on refugee camps.'}
          example={ex(`10.000 CR -> ${fmt((10000 * camp.socialFund.campShareDefaultPct) / 100, lang)} CR`)}
          value={camp.socialFund.campShareDefaultPct}
          max={100}
          integer={false}
          onCommit={(campShareDefaultPct) => patchSocial({ campShareDefaultPct })}
        />
        <NumField
          testId="admin-camp-social-campaignTakePct"
          label={t('admin.p211b.camp.campaignTakePct')}
          hint={
            lang === 'vi'
              ? 'Phần trăm sức đóng góp năm còn lại có thể huy động tối đa trong 1 đợt kêu gọi.'
              : 'Max % of remaining yearly donation pool raised per campaign.'
          }
          example={ex(
            `100.000 CR, 0,6 -> ${fmt(
              Math.floor((100000 * camp.socialFund.campaignTakePct) / 100 * 0.6),
              lang
            )} CR`
          )}
          value={camp.socialFund.campaignTakePct}
          max={100}
          integer={false}
          step={1}
          onCommit={(campaignTakePct) => patchSocial({ campaignTakePct })}
        />
        <NumField
          testId="admin-camp-social-campaignMonths"
          label={t('admin.p211b.camp.campaignMonths')}
          hint={
            lang === 'vi'
              ? 'Số tháng đợt kêu gọi diễn ra trước khi kết sổ vào Quỹ xã hội hóa.'
              : 'Months a donation drive runs before paying out.'
          }
          example={ex(
            lang === 'vi'
              ? `${fmt(camp.socialFund.campaignMonths, lang)} tháng -> ${fmt(camp.socialFund.campaignMonths * 30, lang)} ngày`
              : `${fmt(camp.socialFund.campaignMonths, lang)} mo -> ${fmt(camp.socialFund.campaignMonths * 30, lang)} days`
          )}
          value={camp.socialFund.campaignMonths}
          min={1}
          max={24}
          onCommit={(campaignMonths) => patchSocial({ campaignMonths })}
        />
        <NumField
          testId="admin-camp-social-cooldownMonths"
          label={t('admin.p211b.camp.cooldownMonths')}
          hint={
            lang === 'vi'
              ? 'Số tháng tối thiểu sau khi phát động mới được kêu gọi đợt tiếp theo.'
              : 'Minimum months after campaign start before starting another.'
          }
          example={ex(
            lang === 'vi'
              ? `chờ ${fmt(camp.socialFund.cooldownMonths, lang)} tháng (${fmt(camp.socialFund.cooldownMonths * 30, lang)} ngày)`
              : `wait ${fmt(camp.socialFund.cooldownMonths, lang)} mo (${fmt(camp.socialFund.cooldownMonths * 30, lang)} days)`
          )}
          value={camp.socialFund.cooldownMonths}
          min={0}
          max={60}
          onCommit={(cooldownMonths) => patchSocial({ cooldownMonths })}
        />
        <NumField
          testId="admin-camp-social-refuseBelowWillingness"
          label={t('admin.p211b.camp.refuseBelowWillingness')}
          hint={
            lang === 'vi'
              ? 'Mức sẵn lòng dưới ngưỡng này thì đợt kêu gọi thu 0 CR.'
              : 'If willingness is below this threshold, the campaign raises 0 CR.'
          }
          example={ex(
            `< ${fmt(camp.socialFund.refuseBelowWillingness, lang, 2)} (${fmt(
              camp.socialFund.refuseBelowWillingness * 100,
              lang,
              0
            )}%) -> 0 CR`
          )}
          value={camp.socialFund.refuseBelowWillingness}
          min={0}
          max={1}
          integer={false}
          step={0.05}
          onCommit={(refuseBelowWillingness) => patchSocial({ refuseBelowWillingness })}
        />
        <NumField
          testId="admin-camp-happinessPer10"
          label={t('admin.p211b.camp.happinessPer10')}
          hint={lang === 'vi' ? 'Điểm Hài lòng mỗi 10% lấp đầy trại.' : 'Happiness change per 10% camp fill.'}
          example={ex(`50% -> ${fmt(camp.happinessPer10Pct * 5, lang)} pts`)}
          value={camp.happinessPer10Pct}
          min={-100}
          max={100}
          integer={false}
          step={0.5}
          onCommit={(happinessPer10Pct) => patch({ happinessPer10Pct })}
        />
        <NumField
          testId="admin-camp-supplyDecayPer10"
          label={t('admin.p211b.camp.supplyDecayPer10')}
          hint={lang === 'vi' ? 'Hao hụt tiếp tế cộng thêm mỗi 10% lấp đầy.' : 'Extra supply decay % per 10% fill.'}
          example={ex(`50% -> +${fmt(camp.supplyDecayPer10Pct * 5, lang)}%`)}
          value={camp.supplyDecayPer10Pct}
          max={100}
          integer={false}
          step={0.5}
          onCommit={(supplyDecayPer10Pct) => patch({ supplyDecayPer10Pct })}
        />
        <NumField
          testId="admin-camp-deathRatePer10"
          label={t('admin.p211b.camp.deathRatePer10')}
          hint={lang === 'vi' ? 'Tỷ lệ tử vong mỗi 10% lấp đầy khi thiếu nuôi.' : 'Mortality % per 10% fill when underfed.'}
          example={ex(`50% -> ${fmt(camp.deathRatePer10Pct * 5, lang)}%`)}
          value={camp.deathRatePer10Pct}
          max={100}
          integer={false}
          step={0.5}
          onCommit={(deathRatePer10Pct) => patch({ deathRatePer10Pct })}
        />
        <NumField
          testId="admin-camp-autoUpFrontPct"
          label={t('admin.p211b.camp.autoUpFrontPct')}
          hint={lang === 'vi' ? 'Ngưỡng % lấp đầy tự nâng cấp trại ở tiền tuyến.' : 'Auto-upgrade threshold for frontline bases.'}
          example={ex(`>= ${fmt(camp.autoUpgradeFrontlinePct, lang)}%`)}
          value={camp.autoUpgradeFrontlinePct}
          max={100}
          integer={false}
          onCommit={(autoUpgradeFrontlinePct) => patch({ autoUpgradeFrontlinePct })}
        />
        <NumField
          testId="admin-camp-autoUpIntPct"
          label={t('admin.p211b.camp.autoUpIntPct')}
          hint={lang === 'vi' ? 'Ngưỡng % lấp đầy tự nâng cấp trại ở hậu phương.' : 'Auto-upgrade threshold for interior bases.'}
          example={ex(`>= ${fmt(camp.autoUpgradeInteriorPct, lang)}%`)}
          value={camp.autoUpgradeInteriorPct}
          max={100}
          integer={false}
          onCommit={(autoUpgradeInteriorPct) => patch({ autoUpgradeInteriorPct })}
        />
      </div>

      {/* Feed tiers table */}
      <div className="space-y-2 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-200">
              {t('admin.p211b.camp.feedTiersTitle')}
            </p>
            <AdminFieldHint text={t('admin.p211b.camp.feedTiersHint')} />
          </div>
          <button
            type="button"
            data-testid="admin-camp-feed-add"
            onClick={addTier}
            className="min-h-[44px] sm:min-h-[34px] px-3 rounded border border-emerald-700/70 bg-emerald-950/60 hover:bg-emerald-900/60 text-xs text-emerald-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('admin.p211b.addTier')}</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded border border-slate-800 bg-slate-950/60">
          <table className="w-full text-xs min-w-[320px]" data-testid="admin-camp-feed-table">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 text-left">
                <th className="p-2 font-medium">{t('admin.p211b.upToPct')}</th>
                <th className="p-2 font-medium">{t('admin.p211b.peoplePerCr')}</th>
                <th className="p-2 font-medium text-right">{t('admin.p211b.removeTier')}</th>
              </tr>
            </thead>
            <tbody>
              {camp.feedTiers.map((tier, idx) => (
                <tr
                  key={`feed-${idx}`}
                  data-testid={`admin-camp-feed-row-${idx}`}
                  className="border-b border-slate-800/60 last:border-b-0"
                >
                  <td className="p-2">
                    <input
                      type="number"
                      data-testid={`admin-camp-feed-upTo-${idx}`}
                      min={1}
                      max={100}
                      value={tier.upToPct}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        if (Number.isFinite(n)) updateTier(idx, { upToPct: n });
                      }}
                      className="w-full min-h-[44px] sm:min-h-[32px] px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      data-testid={`admin-camp-feed-people-${idx}`}
                      min={1}
                      max={AMT_MAX}
                      value={tier.peoplePerCr}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        if (Number.isFinite(n)) updateTier(idx, { peoplePerCr: n });
                      }}
                      className="w-full min-h-[44px] sm:min-h-[32px] px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                    />
                  </td>
                  <td className="p-2 text-right">
                    <button
                      type="button"
                      data-testid={`admin-camp-feed-remove-${idx}`}
                      disabled={camp.feedTiers.length <= 1}
                      onClick={() => removeTier(idx)}
                      aria-label={t('admin.p211b.removeTier')}
                      className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] rounded border border-rose-800/70 bg-rose-950/50 hover:bg-rose-900/60 disabled:opacity-40 text-rose-200 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. Di dân & đội vận tải
// ---------------------------------------------------------------------------
export function BaseLifeRelocationAdminBlock({ onFlash }: ResidentsBlockProps) {
  const { lang, t, cfg, commitBaseLife } = useEditors(onFlash);
  const rel = sanitizeBaseLifeRelocationConfig(cfg.relocation);
  const tr = sanitizeBaseLifeTransportConfig(cfg.transport);
  const ex = (text: string) => t('admin.p211b.example', { text });
  const patchRel = (p: Partial<BaseLifeRelocationConfig>) =>
    commitBaseLife({
      ...cfg,
      relocation: sanitizeBaseLifeRelocationConfig({ ...rel, ...p }),
    });
  const patchTr = (p: Partial<BaseLifeTransportConfig>) =>
    commitBaseLife({
      ...cfg,
      transport: sanitizeBaseLifeTransportConfig({ ...tr, ...p }),
    });

  const toggleLogisticsType = (bt: BaseType, checked: boolean) => {
    const next = checked
      ? Array.from(new Set([...tr.logisticsTypes, bt]))
      : tr.logisticsTypes.filter((x) => x !== bt);
    patchTr({ logisticsTypes: next });
  };

  return (
    <div data-testid="admin-baselife-relocation-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1 min-w-[200px]">
          <SwitchRow
            testId="admin-reloc-enabled"
            label={`${t('admin.p211b.enabled')} — Di dân`}
            checked={rel.enabled}
            onChange={(enabled) => patchRel({ enabled })}
          />
          <SwitchRow
            testId="admin-reloc-ministryAuto"
            label={t('admin.p211b.reloc.ministryAuto')}
            checked={rel.ministryAuto}
            onChange={(ministryAuto) => patchRel({ ministryAuto })}
          />
          <SwitchRow
            testId="admin-trans-enabled"
            label={t('admin.p211b.reloc.transportEnabled')}
            checked={tr.enabled}
            onChange={(enabled) => patchTr({ enabled })}
          />
        </div>
        <ResetBtn
          testId="admin-reloc-reset"
          label={t('admin.p211b.reset')}
          onClick={() =>
            commitBaseLife(
              {
                ...cfg,
                relocation: { ...DEFAULT_BASE_LIFE_RELOCATION_CONFIG },
                transport: sanitizeBaseLifeTransportConfig(
                  DEFAULT_BASE_LIFE_TRANSPORT_CONFIG
                ),
              },
              t('admin.p211b.saved')
            )
          }
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <NumField
          testId="admin-reloc-pctPerFleet"
          label={t('admin.p211b.reloc.pctPerFleet')}
          hint={lang === 'vi' ? 'Phần trăm dân di dời được trên mỗi đội mỗi ngày.' : 'Pop % moved per fleet per day.'}
          example={ex(`2 fleets × 5d = ${fmt(rel.pctPerFleetPerDay * 10, lang)}%`)}
          value={rel.pctPerFleetPerDay}
          max={100}
          integer={false}
          step={0.5}
          onCommit={(pctPerFleetPerDay) => patchRel({ pctPerFleetPerDay })}
        />
        <NumField
          testId="admin-reloc-days"
          label={t('admin.p211b.reloc.days')}
          hint={lang === 'vi' ? 'Số ngày mặc định của một lệnh di dân.' : 'Default relocation order duration.'}
          example={ex(`${fmt(rel.days, lang)}d`)}
          value={rel.days}
          min={1}
          onCommit={(days) => patchRel({ days })}
        />
        <NumField
          testId="admin-reloc-costPer100"
          label={t('admin.p211b.reloc.costPer100')}
          hint={lang === 'vi' ? 'Chi phí CR cho mỗi 100 người di dân.' : 'CR cost per 100 relocated people.'}
          example={ex(`1.000 = ${fmt(rel.costPer100 * 10, lang)} CR`)}
          value={rel.costPer100}
          integer={false}
          onCommit={(costPer100) => patchRel({ costPer100 })}
        />
        <NumField
          testId="admin-reloc-consentBase"
          label={t('admin.p211b.reloc.consentBase')}
          hint={lang === 'vi' ? 'Tỷ lệ đồng thuận nền khi ra lệnh di dân.' : 'Base consent rate.'}
          example={ex(`${fmt(rel.consentBase, lang)}%`)}
          value={rel.consentBase}
          max={100}
          integer={false}
          onCommit={(consentBase) => patchRel({ consentBase })}
        />
        <NumField
          testId="admin-reloc-consentLowLoyalty"
          label={t('admin.p211b.reloc.consentLowLoyalty')}
          hint={lang === 'vi' ? 'Điểm cộng khi cư dân nơi đi ít gắn bó.' : 'Bonus when origin loyalty is low.'}
          example={ex(`+${fmt(rel.consentLowLoyalty, lang)}%`)}
          value={rel.consentLowLoyalty}
          max={100}
          integer={false}
          onCommit={(consentLowLoyalty) => patchRel({ consentLowLoyalty })}
        />
        <NumField
          testId="admin-reloc-consentHappyTarget"
          label={t('admin.p211b.reloc.consentHappyTarget')}
          hint={lang === 'vi' ? 'Điểm cộng khi căn cứ đích hài lòng cao.' : 'Bonus when target happiness is high.'}
          example={ex(`+${fmt(rel.consentHappyTarget, lang)}%`)}
          value={rel.consentHappyTarget}
          max={100}
          integer={false}
          onCommit={(consentHappyTarget) => patchRel({ consentHappyTarget })}
        />
        <NumField
          testId="admin-reloc-consentPerHop"
          label={t('admin.p211b.reloc.consentPerHop')}
          hint={lang === 'vi' ? 'Trừ đồng thuận trên mỗi chặng đường xa.' : 'Consent penalty per hop.'}
          example={ex(`3 hops -> -${fmt(rel.consentPerHopMinus * 3, lang)}%`)}
          value={rel.consentPerHopMinus}
          max={100}
          integer={false}
          onCommit={(consentPerHopMinus) => patchRel({ consentPerHopMinus })}
        />
        <NumField
          testId="admin-reloc-consentMin"
          label={t('admin.p211b.reloc.consentMin')}
          hint={lang === 'vi' ? 'Sàn đồng thuận tối thiểu.' : 'Minimum consent floor.'}
          example={ex(`>= ${fmt(rel.consentMin, lang)}%`)}
          value={rel.consentMin}
          max={100}
          integer={false}
          onCommit={(consentMin) => patchRel({ consentMin })}
        />
        <NumField
          testId="admin-reloc-pirateDays"
          label={t('admin.p211b.reloc.pirateDays')}
          hint={lang === 'vi' ? 'Ngày cộng thêm mỗi chặng có cướp.' : 'Extra days per pirate leg.'}
          example={ex(`+${fmt(rel.pirateLegDays, lang)}d / leg`)}
          value={rel.pirateLegDays}
          onCommit={(pirateLegDays) => patchRel({ pirateLegDays })}
        />
        <NumField
          testId="admin-reloc-piratePctMinus"
          label={t('admin.p211b.reloc.piratePctMinus')}
          hint={lang === 'vi' ? 'Tỷ lệ hao hụt qua mỗi chặng có cướp.' : 'Loss % per pirate leg.'}
          example={ex(`1.000 -> -${fmt(1000 * (rel.pirateLegPctMinus / 100), lang)}`)}
          value={rel.pirateLegPctMinus}
          max={100}
          integer={false}
          step={0.5}
          onCommit={(pirateLegPctMinus) => patchRel({ pirateLegPctMinus })}
        />
        <NumField
          testId="admin-reloc-dangerDays"
          label={t('admin.p211b.reloc.dangerDays')}
          hint={lang === 'vi' ? 'Ngày cộng thêm mỗi chặng nguy hiểm.' : 'Extra days per danger leg.'}
          example={ex(`+${fmt(rel.dangerLegDays, lang)}d / leg`)}
          value={rel.dangerLegDays}
          onCommit={(dangerLegDays) => patchRel({ dangerLegDays })}
        />
        <NumField
          testId="admin-trans-crewPerFleet"
          label={t('admin.p211b.trans.crewPerFleet')}
          hint={lang === 'vi' ? 'Nhân lực cần cho 1 đội vận tải.' : 'Crew per transport fleet.'}
          example={ex(`10 fleets = ${fmt(tr.crewPerFleet * 10, lang)}`)}
          value={tr.crewPerFleet}
          onCommit={(crewPerFleet) => patchTr({ crewPerFleet })}
        />
        <NumField
          testId="admin-trans-fleetsPerMk"
          label={t('admin.p211b.trans.fleetsPerMk')}
          hint={lang === 'vi' ? 'Số đội vận tải mỗi cấp MK.' : 'Fleets granted per MK.'}
          example={ex(`MK3 = ${fmt(tr.fleetsPerMk * 3, lang)} fleets`)}
          value={tr.fleetsPerMk}
          onCommit={(fleetsPerMk) => patchTr({ fleetsPerMk })}
        />
        <NumField
          testId="admin-trans-capStart"
          label={t('admin.p211b.trans.capStart')}
          hint={lang === 'vi' ? 'Số đội vận tải ban đầu tại tổng hành dinh.' : 'Starting fleets at capital.'}
          example={ex(`${fmt(tr.capitalStartFleets, lang)} fleets`)}
          value={tr.capitalStartFleets}
          onCommit={(capitalStartFleets) => patchTr({ capitalStartFleets })}
        />
        <NumField
          testId="admin-trans-capPerMod"
          label={t('admin.p211b.trans.capPerMod')}
          hint={lang === 'vi' ? 'Đội cộng thêm mỗi cấp mô-đun tổng hành dinh.' : 'Fleets per capital module level.'}
          example={ex(`Lv5 = +${fmt(tr.capitalPerModuleLevel * 5, lang)}`)}
          value={tr.capitalPerModuleLevel}
          onCommit={(capitalPerModuleLevel) => patchTr({ capitalPerModuleLevel })}
        />
        <NumField
          testId="admin-trans-capPerMk"
          label={t('admin.p211b.trans.capPerMk')}
          hint={lang === 'vi' ? 'Đội cộng thêm mỗi cấp MK tổng hành dinh.' : 'Fleets per capital MK.'}
          example={ex(`MK2 = +${fmt(tr.capitalPerMk * 2, lang)}`)}
          value={tr.capitalPerMk}
          onCommit={(capitalPerMk) => patchTr({ capitalPerMk })}
        />
        <NumField
          testId="admin-trans-hubPerBac"
          label={t('admin.p211b.trans.hubPerBac')}
          hint={lang === 'vi' ? 'Đội của trạm trung chuyển theo bậc.' : 'Hub fleets per tier.'}
          example={ex(`Tier 3 = ${fmt(tr.hubPerBac * 3, lang)}`)}
          value={tr.hubPerBac}
          onCommit={(hubPerBac) => patchTr({ hubPerBac })}
        />
        <TextField
          testId="admin-trans-centerBac"
          label={t('admin.p211b.trans.centerBac')}
          hint={lang === 'vi' ? 'Danh sách bậc mở trung tâm vận tải, cách nhau dấu phẩy.' : 'Comma-separated tiers unlocking logistics centers.'}
          value={tr.logisticsCenterAtBac.join(', ')}
          onCommit={(raw) => {
            const parsed = raw
              .split(',')
              .map((x) => Math.floor(Number(x.trim())))
              .filter((x) => Number.isFinite(x) && x >= 1);
            patchTr({ logisticsCenterAtBac: parsed });
          }}
        />
      </div>

      <div className="space-y-1.5 min-w-0">
        <p className="text-[11px] font-semibold text-slate-300">
          {t('admin.p211b.trans.logisticsTypes')}
        </p>
        <div className="flex flex-wrap gap-2">
          {ALL_BASE_TYPES.map((bt) => (
            <label
              key={`lt-${bt}`}
              className="min-h-[44px] sm:min-h-[32px] px-2.5 rounded border border-slate-800 bg-slate-950/60 inline-flex items-center gap-1.5 text-[11px] text-slate-200 cursor-pointer"
            >
              <input
                type="checkbox"
                data-testid={`admin-trans-type-${bt}`}
                checked={tr.logisticsTypes.includes(bt)}
                onChange={(e) => toggleLogisticsType(bt, e.target.checked)}
                className="accent-emerald-400"
              />
              <span>{bt}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 7. Chính quyền tự xây & xin hỗ trợ (budgets & 4 priority levels)
// ---------------------------------------------------------------------------
export function BaseLifeGovAidAdminBlock({ onFlash }: ResidentsBlockProps) {
  const { lang, t, cfg, commitBaseLife } = useEditors(onFlash);
  const autoBuild = sanitizeAutoBuildConfig(cfg.autoBuild);
  const aid = sanitizeAutoBuildAidConfig(autoBuild.aid);
  const prio = aid.priority!;
  const ex = (text: string) => t('admin.p211b.example', { text });

  const patchAid = (p: Partial<typeof aid>) =>
    commitBaseLife({
      ...cfg,
      autoBuild: { ...autoBuild, aid: sanitizeAutoBuildAidConfig({ ...aid, ...p }) },
    });

  const patchPrio = (p: Partial<typeof prio>) =>
    patchAid({ priority: { ...prio, ...p } });

  return (
    <div data-testid="admin-baselife-gov-aid-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 min-w-[200px]">
          <SwitchRow
            testId="admin-govaid-enabled"
            label={`${t('admin.p211b.enabled')} — ${t('admin.baselifeSection.govAid.title')}`}
            checked={aid.enabled}
            onChange={(enabled) => patchAid({ enabled })}
          />
          <SwitchRow
            testId="admin-govaid-prio-enabled"
            label={t('admin.p211b.aid.prioEnabled')}
            checked={prio.enabled}
            onChange={(enabled) => patchPrio({ enabled })}
          />
        </div>
        <ResetBtn
          testId="admin-govaid-reset"
          label={t('admin.p211b.reset')}
          onClick={() =>
            commitBaseLife(
              {
                ...cfg,
                autoBuild: {
                  ...autoBuild,
                  aid: sanitizeAutoBuildAidConfig(
                    DEFAULT_BASE_LIFE_CONFIG.autoBuild?.aid
                  ),
                },
              },
              t('admin.p211b.saved')
            )
          }
        />
      </div>

      <p className="text-[11px] text-slate-400 leading-snug">
        {t('admin.p211b.aidBudgetNote')}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 min-w-0">
        <NumField
          testId="admin-govaid-peaceBonusPct"
          label={t('admin.p211b.aid.peaceBonusPct')}
          hint={lang === 'vi' ? 'Phần trăm cộng thêm ngân sách khi hòa bình.' : 'Bonus budget % during peacetime.'}
          example={ex(`100.000 -> ${fmt(100000 * (1 + aid.peacePolicyBonusPct / 100), lang)} CR`)}
          value={aid.peacePolicyBonusPct}
          max={100}
          integer={false}
          onCommit={(peacePolicyBonusPct) => patchAid({ peacePolicyBonusPct })}
        />
        <NumField
          testId="admin-govaid-essentialLevel"
          label={t('admin.p211b.aid.essentialLevel')}
          hint={lang === 'vi' ? 'Cấp độ công trình tối đa được hỗ trợ thiết yếu.' : 'Max level for essential aid.'}
          example={ex(`Lv ${fmt(aid.essentialLevel, lang)}`)}
          value={aid.essentialLevel}
          onCommit={(essentialLevel) => patchAid({ essentialLevel })}
        />
        <NumField
          testId="admin-govaid-emergencyLevel"
          label={t('admin.p211b.aid.emergencyLevel')}
          hint={lang === 'vi' ? 'Cấp độ công trình tối đa được hỗ trợ khẩn cấp.' : 'Max level for emergency aid.'}
          example={ex(`Lv ${fmt(aid.emergencyLevel, lang)}`)}
          value={aid.emergencyLevel}
          onCommit={(emergencyLevel) => patchAid({ emergencyLevel })}
        />
        <NumField
          testId="admin-govaid-reliefUpkeepMonths"
          label={t('admin.p211b.aid.reliefUpkeepMonths')}
          hint={lang === 'vi' ? 'Số tháng duy trì khoản cứu trợ cho căn cứ.' : 'Upkeep months covered by relief.'}
          example={ex(`${fmt(aid.reliefUpkeepMonths, lang)} ${lang === 'vi' ? 'tháng' : 'mo'}`)}
          value={aid.reliefUpkeepMonths}
          integer={false}
          onCommit={(reliefUpkeepMonths) => patchAid({ reliefUpkeepMonths })}
        />
      </div>

      {/* 4 priority levels */}
      <div className="space-y-2.5 min-w-0">
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-rose-300">{t('admin.p211b.prio1')}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <NumField
              testId="admin-govaid-p-camp"
              label={t('admin.p211b.aid.pCamp')}
              hint={lang === 'vi' ? 'Trọng số ưu tiên khi cần xây trại tạm cư.' : 'Priority score for refugee camp aid.'}
              example={ex(`${fmt(prio.camp, lang)} pts`)}
              value={prio.camp}
              integer={false}
              onCommit={(camp) => patchPrio({ camp })}
            />
            <NumField
              testId="admin-govaid-p-siegeHp"
              label={t('admin.p211b.aid.pSiegeHp')}
              hint={lang === 'vi' ? 'HP công trình phòng thủ dưới mức này xếp Khẩn cấp.' : 'Siege HP below this triggers Emergency.'}
              example={ex(`< ${fmt(prio.siegeHpPct, lang)}%`)}
              value={prio.siegeHpPct}
              max={100}
              integer={false}
              onCommit={(siegeHpPct) => patchPrio({ siegeHpPct })}
            />
            <NumField
              testId="admin-govaid-p-supplyCrit"
              label={t('admin.p211b.aid.pSupplyCrit')}
              hint={lang === 'vi' ? 'Tiếp tế dưới mức này xếp Khẩn cấp.' : 'Supply below this triggers Emergency.'}
              example={ex(`< ${fmt(prio.supplyCritical, lang)}%`)}
              value={prio.supplyCritical}
              max={100}
              integer={false}
              onCommit={(supplyCritical) => patchPrio({ supplyCritical })}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-amber-300">{t('admin.p211b.prio2')}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <NumField
              testId="admin-govaid-p-housingHigh"
              label={t('admin.p211b.aid.pHousingHigh')}
              hint={lang === 'vi' ? 'Tỷ lệ nhà ở trên mức này xếp ưu tiên Cao.' : 'Housing occupancy above this triggers High.'}
              example={ex(`> ${fmt(prio.housingHighPct, lang)}%`)}
              value={prio.housingHighPct}
              max={100}
              integer={false}
              onCommit={(housingHighPct) => patchPrio({ housingHighPct })}
            />
            <NumField
              testId="admin-govaid-p-supplyLow"
              label={t('admin.p211b.aid.pSupplyLow')}
              hint={lang === 'vi' ? 'Tiếp tế dưới mức này xếp ưu tiên Cao.' : 'Supply below this triggers High.'}
              example={ex(`< ${fmt(prio.supplyLow, lang)}%`)}
              value={prio.supplyLow}
              max={100}
              integer={false}
              onCommit={(supplyLow) => patchPrio({ supplyLow })}
            />
            <NumField
              testId="admin-govaid-p-deathMult"
              label={t('admin.p211b.aid.pDeathMult')}
              hint={lang === 'vi' ? 'Hệ số tử vong vượt mức xếp ưu tiên Cao.' : 'Death rate multiplier triggering High.'}
              example={ex(`×${fmt(prio.deathMult, lang)}`)}
              value={prio.deathMult}
              integer={false}
              step={0.1}
              onCommit={(deathMult) => patchPrio({ deathMult })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-sky-300">{t('admin.p211b.prio3')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <NumField
                testId="admin-govaid-p-happyBelow"
                label={t('admin.p211b.aid.pHappyBelow')}
                hint={lang === 'vi' ? 'Hài lòng dưới mức này xếp Cần thiết.' : 'Happiness below this triggers Essential.'}
                example={ex(`< ${fmt(prio.happinessBelow, lang)}`)}
                value={prio.happinessBelow}
                max={100}
                integer={false}
                onCommit={(happinessBelow) => patchPrio({ happinessBelow })}
              />
              <NumField
                testId="admin-govaid-p-unempPct"
                label={t('admin.p211b.aid.pUnempPct')}
                hint={lang === 'vi' ? 'Thất nghiệp trên mức này xếp Cần thiết.' : 'Unemployment above this triggers Essential.'}
                example={ex(`> ${fmt(prio.unemploymentPct, lang)}%`)}
                value={prio.unemploymentPct}
                max={100}
                integer={false}
                onCommit={(unemploymentPct) => patchPrio({ unemploymentPct })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-300">{t('admin.p211b.prio4')}</p>
            <NumField
              testId="admin-govaid-p-basicLevel"
              label={t('admin.p211b.aid.pBasicLevel')}
              hint={lang === 'vi' ? 'Cấp độ tối thiểu áp dụng cho hỗ trợ Cơ bản.' : 'Minimum target level for Basic aid.'}
              example={ex(`Lv ${fmt(prio.basicLevel, lang)}`)}
              value={prio.basicLevel}
              onCommit={(basicLevel) => patchPrio({ basicLevel })}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 8. Sản xuất GEAR & trợ giá (baseLife.production + nation.gearSubsidy)
// ---------------------------------------------------------------------------
export function BaseLifeProductionAdminBlock({ onFlash }: ResidentsBlockProps) {
  const { lang, t, cfg, nationCfg, commitBaseLife, commitNationSubsidy } =
    useEditors(onFlash);
  const prod = sanitizeBaseLifeProductionConfig(cfg.production);
  const sub = sanitizeNationGearSubsidyConfig(nationCfg.gearSubsidy);
  const ex = (text: string) => t('admin.p211b.example', { text });
  const patchProd = (p: Partial<BaseLifeProductionConfig>) =>
    commitBaseLife({
      ...cfg,
      production: sanitizeBaseLifeProductionConfig({ ...prod, ...p }),
    });

  const sampleCr =
    prod.crPerLevel * 10 + prod.crPerHp * 100 + prod.crPerShield * 50 + prod.crPerAvg * 20;

  return (
    <div data-testid="admin-baselife-production-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 min-w-[200px]">
          <SwitchRow
            testId="admin-prod-enabled"
            label={`${t('admin.p211b.enabled')} — ${t('admin.baselifeSection.production.title')}`}
            checked={prod.enabled}
            onChange={(enabled) => patchProd({ enabled })}
          />
          <SwitchRow
            testId="admin-prod-subsidy-enabled"
            label={t('admin.p211b.prod.subsidyEnabled')}
            checked={sub.enabled}
            onChange={(enabled) => commitNationSubsidy({ ...sub, enabled })}
          />
        </div>
        <ResetBtn
          testId="admin-prod-reset"
          label={t('admin.p211b.reset')}
          onClick={() => {
            commitBaseLife(
              { ...cfg, production: { ...DEFAULT_BASE_LIFE_PRODUCTION_CONFIG } },
              t('admin.p211b.saved')
            );
            commitNationSubsidy({ ...DEFAULT_NATION_GEAR_SUBSIDY_CONFIG });
          }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <NumField
          testId="admin-prod-crPerLevel"
          label={t('admin.p211b.prod.crPerLevel')}
          hint={lang === 'vi' ? 'Chi phí CR theo mỗi cấp độ GEAR.' : 'CR cost per GEAR level.'}
          example={ex(`Lv 10 = ${fmt(prod.crPerLevel * 10, lang)} CR`)}
          value={prod.crPerLevel}
          onCommit={(crPerLevel) => patchProd({ crPerLevel })}
        />
        <NumField
          testId="admin-prod-crPerHp"
          label={t('admin.p211b.prod.crPerHp')}
          hint={lang === 'vi' ? 'Chi phí CR theo mỗi điểm HP.' : 'CR cost per HP point.'}
          example={ex(`100 HP = ${fmt(prod.crPerHp * 100, lang)} CR`)}
          value={prod.crPerHp}
          integer={false}
          step={0.5}
          onCommit={(crPerHp) => patchProd({ crPerHp })}
        />
        <NumField
          testId="admin-prod-crPerShield"
          label={t('admin.p211b.prod.crPerShield')}
          hint={lang === 'vi' ? 'Chi phí CR theo mỗi điểm Khiên.' : 'CR cost per Shield point.'}
          example={ex(`50 = ${fmt(prod.crPerShield * 50, lang)} CR`)}
          value={prod.crPerShield}
          integer={false}
          step={0.5}
          onCommit={(crPerShield) => patchProd({ crPerShield })}
        />
        <NumField
          testId="admin-prod-crPerAvg"
          label={t('admin.p211b.prod.crPerAvg')}
          hint={lang === 'vi' ? 'Chi phí CR theo mỗi chỉ số trung bình.' : 'CR cost per average stat.'}
          example={ex(`20 = ${fmt(prod.crPerAvg * 20, lang)} CR`)}
          value={prod.crPerAvg}
          integer={false}
          step={0.5}
          onCommit={(crPerAvg) => patchProd({ crPerAvg })}
        />
        <NumField
          testId="admin-prod-nmPctOfCr"
          label={t('admin.p211b.prod.nmPctOfCr')}
          hint={lang === 'vi' ? 'Phần trăm chi phí NM tính theo tổng CR.' : 'NM cost as % of CR cost.'}
          example={ex(
            `${fmt(Math.max(prod.nmMin, (sampleCr * prod.nmPctOfCr) / 100), lang)} NM`
          )}
          value={prod.nmPctOfCr}
          max={100}
          integer={false}
          step={0.5}
          onCommit={(nmPctOfCr) => patchProd({ nmPctOfCr })}
        />
        <NumField
          testId="admin-prod-nmMin"
          label={t('admin.p211b.prod.nmMin')}
          hint={lang === 'vi' ? 'Lượng NM tối thiểu cho mỗi chiếc GEAR.' : 'Minimum NM required per GEAR.'}
          example={ex(`>= ${fmt(prod.nmMin, lang)} NM`)}
          value={prod.nmMin}
          onCommit={(nmMin) => patchProd({ nmMin })}
        />
        <NumField
          testId="admin-prod-saleMultPct"
          label={t('admin.p211b.prod.saleMultPct')}
          hint={lang === 'vi' ? 'Hệ số giá bán ra so với giá thành sản xuất (%).' : 'Sale price multiplier % of build cost.'}
          example={ex(
            `${fmt(sampleCr, lang)} -> ${fmt((sampleCr * prod.saleMultPct) / 100, lang)} CR`
          )}
          value={prod.saleMultPct}
          max={999}
          integer={false}
          onCommit={(saleMultPct) => patchProd({ saleMultPct })}
        />
        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 min-w-0">
          <label className="block text-[11px] font-medium text-slate-200 leading-snug">
            {t('admin.p211b.prod.surplusMode')}
          </label>
          <select
            data-testid="admin-prod-surplusMode"
            value={prod.surplusMode}
            onChange={(e) =>
              patchProd({
                surplusMode: (e.target.value === 'send'
                  ? 'send'
                  : 'sell') as BaseProductionSurplusMode,
              })
            }
            className="w-full min-h-[44px] sm:min-h-[34px] px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
          >
            <option value="sell">{t('admin.p211b.surplusSell')}</option>
            <option value="send">{t('admin.p211b.surplusSend')}</option>
          </select>
          <AdminFieldHint
            text={
              lang === 'vi'
                ? 'Cách xử lý khi căn cứ sản xuất dư GEAR.'
                : 'What bases do with surplus produced GEAR.'
            }
          />
        </div>
      </div>

      <div className="space-y-1.5 min-w-0 pt-1 border-t border-slate-800/80">
        <p className="text-[11px] font-semibold text-indigo-300">
          {t('admin.p211b.gearSubsidyTitle')}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <NumField
            testId="admin-prod-subsidyPct"
            label={t('admin.p211b.prod.subsidyPct')}
            hint={lang === 'vi' ? 'Phần trăm chi phí mua GEAR được quốc gia trợ giá.' : 'Percent of GEAR purchase subsidized by nation.'}
            example={ex(
              `${fmt(sampleCr, lang)} -> ${fmt((sampleCr * sub.pct) / 100, lang)} CR`
            )}
            value={sub.pct}
            max={100}
            integer={false}
            onCommit={(pct) => commitNationSubsidy({ ...sub, pct })}
          />
          <NumField
            testId="admin-prod-subsidyBudget"
            label={t('admin.p211b.prod.subsidyBudget')}
            hint={lang === 'vi' ? 'Ngân sách trợ giá tối đa mỗi tháng (0 = không giới hạn).' : 'Monthly subsidy budget cap (0 = unlimited).'}
            example={ex(
              sub.budgetPerMonth > 0
                ? `${fmt(sub.budgetPerMonth, lang)} CR / ${lang === 'vi' ? 'tháng' : 'mo'}`
                : lang === 'vi'
                  ? 'Không giới hạn'
                  : 'Unlimited'
            )}
            value={sub.budgetPerMonth}
            onCommit={(budgetPerMonth) =>
              commitNationSubsidy({ ...sub, budgetPerMonth })
            }
          />
        </div>
      </div>
    </div>
  );
}
