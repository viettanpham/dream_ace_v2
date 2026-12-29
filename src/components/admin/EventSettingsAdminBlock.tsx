import { Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import {
  DEFAULT_EVENT_SCALES,
  DEFAULT_EVENT_SYSTEM_CONFIG,
} from '../../data/events';
import {
  sanitizeEventScales,
  sanitizeEventSystemConfig,
} from '../../engine/events';
import { useI18n } from '../../i18n';
import type {
  AdminConfig,
  EventScaleDef,
  EventSystemConfig,
  Language,
} from '../../types/game';

export interface EventSettingsAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  onFlash?: (msg: string) => void;
}

function fmtNum(n: number, lang: Language): string {
  return Math.round(n).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN');
}

interface NumberFieldSpec {
  key: keyof Omit<EventSystemConfig, 'enabled'>;
  labelVi: string;
  labelEn: string;
  step?: number;
  example: (cfg: EventSystemConfig, lang: Language) => string;
}

const NUMBER_FIELDS: readonly NumberFieldSpec[] = [
  {
    key: 'baseEventChancePct',
    labelVi: 'Tỉ lệ sự kiện căn cứ / tháng (%)',
    labelEn: 'Monthly base event chance (%)',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: across 20 bases, ~${((20 * c.baseEventChancePct) / 100).toFixed(1)} bases roll an event each month.`
        : `Ví dụ: 20 căn cứ sẽ có khoảng ${((20 * c.baseEventChancePct) / 100).toFixed(1)} căn cứ gặp sự kiện mỗi tháng.`,
  },
  {
    key: 'baseEventCardDeadlineDays',
    labelVi: 'Hạn trả lời thẻ sự kiện căn cứ (ngày)',
    labelEn: 'Base event card deadline (days)',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: card created day 10 expires day ${10 + c.baseEventCardDeadlineDays} if unanswered.`
        : `Ví dụ: thẻ mở ngày 10 sẽ tự giải quyết vào ngày ${10 + c.baseEventCardDeadlineDays} nếu không chọn.`,
  },
  {
    key: 'baseAutoFundMonthsUpkeep',
    labelVi: 'Số tháng bảo trì giữ lại khi chính quyền tự chi',
    labelEn: 'Months of upkeep kept before auto-paying',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: upkeep 50,000 CR/month -> base keeps at least ${fmtNum(50_000 * c.baseAutoFundMonthsUpkeep, lang)} CR after paying.`
        : `Ví dụ: bảo trì 50.000 CR/tháng -> quỹ phải còn ít nhất ${fmtNum(50_000 * c.baseAutoFundMonthsUpkeep, lang)} CR sau khi trả.`,
  },
  {
    key: 'councilIntervalMonths',
    labelVi: 'Chu kỳ Hội đồng đề xuất sự kiện quốc gia (tháng)',
    labelEn: 'Council nation event proposal interval (months)',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: 12 months/year -> ~${c.councilIntervalMonths > 0 ? Math.floor(12 / c.councilIntervalMonths) : 0} proposals per year.`
        : `Ví dụ: 1 năm 12 tháng -> Hội đồng đề xuất khoảng ${c.councilIntervalMonths > 0 ? Math.floor(12 / c.councilIntervalMonths) : 0} lần/năm.`,
  },
  {
    key: 'councilScandalEndFundPct',
    labelVi: '% quỹ quốc gia để dập Bê bối tài chính',
    labelEn: '% of nation fund to end Financial Scandal',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: nation fund 10,000,000 CR -> pay ${fmtNum((10_000_000 * c.councilScandalEndFundPct) / 100, lang)} CR to end early.`
        : `Ví dụ: quỹ quốc gia 10.000.000 CR -> chi ${fmtNum((10_000_000 * c.councilScandalEndFundPct) / 100, lang)} CR để dập sớm.`,
  },
  {
    key: 'aiMaxScaleFundPct',
    labelVi: '% quỹ tối đa AI chi để chọn quy mô lớn',
    labelEn: 'Max % of paying fund AI spends on bigger scale',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: fund 5,000,000 CR -> AI picks biggest scale with fee <= ${fmtNum((5_000_000 * c.aiMaxScaleFundPct) / 100, lang)} CR.`
        : `Ví dụ: quỹ 5.000.000 CR -> AI chọn quy mô lớn nhất có phí <= ${fmtNum((5_000_000 * c.aiMaxScaleFundPct) / 100, lang)} CR.`,
  },
  {
    key: 'frontlineLossThreshold',
    labelVi: 'Số căn cứ mất trong tháng để mở Ủng hộ tiền tuyến',
    labelEn: 'Bases lost in a month to trigger Frontline Support',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: losing ${c.frontlineLossThreshold} bases in 1 month auto-triggers Frontline Support Drive.`
        : `Ví dụ: mất ${c.frontlineLossThreshold} căn cứ trong 1 tháng sẽ tự mở Phong trào ủng hộ tiền tuyến.`,
  },
  {
    key: 'quocKhanhMonth',
    labelVi: 'Tháng tổ chức Lễ quốc khánh (1-12)',
    labelEn: 'National Day month (1-12)',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: runs throughout month ${Math.max(1, Math.min(12, Math.round(c.quocKhanhMonth)))} every year.`
        : `Ví dụ: diễn ra trọn tháng ${Math.max(1, Math.min(12, Math.round(c.quocKhanhMonth)))} hằng năm.`,
  },
  {
    key: 'festivalPeoplePerCr',
    labelVi: 'Dân số trên 1 CR phí Tổ chức lễ hội',
    labelEn: 'Population per 1 CR for Host Festival fee',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: 500,000 people -> Normal fee ${fmtNum(Math.ceil(500_000 / Math.max(1, c.festivalPeoplePerCr)), lang)} CR.`
        : `Ví dụ: 500.000 dân -> phí Bình thường ${fmtNum(Math.ceil(500_000 / Math.max(1, c.festivalPeoplePerCr)), lang)} CR.`,
  },
  {
    key: 'medicinePeoplePerCr',
    labelVi: 'Dân số trên 1 CR phí Mua thuốc (Dịch bệnh)',
    labelEn: 'Population per 1 CR for Epidemic medicine',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: 100,000 people -> medicine costs ${fmtNum(Math.ceil(100_000 / Math.max(1, c.medicinePeoplePerCr)), lang)} CR.`
        : `Ví dụ: 100.000 dân -> mua thuốc tốn ${fmtNum(Math.ceil(100_000 / Math.max(1, c.medicinePeoplePerCr)), lang)} CR.`,
  },
  {
    key: 'spyExchangeCr',
    labelVi: 'Tiền thưởng Trao đổi gián điệp (CR)',
    labelEn: 'Spy Exchange payout (CR)',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: choosing Exchange adds +${fmtNum(c.spyExchangeCr, lang)} CR to base fund.`
        : `Ví dụ: chọn Trao đổi cộng +${fmtNum(c.spyExchangeCr, lang)} CR vào quỹ căn cứ.`,
  },
  {
    key: 'spyInterrogateIntelLevel',
    labelVi: 'Cấp tình báo khi Thẩm vấn gián điệp',
    labelEn: 'Intel level granted by Spy Interrogation',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: grants Intel Lv.${c.spyInterrogateIntelLevel} on nearest enemy base for ${c.spyInterrogateDays} days.`
        : `Ví dụ: mở tình báo cấp ${c.spyInterrogateIntelLevel} lên căn cứ địch gần nhất trong ${c.spyInterrogateDays} ngày.`,
  },
  {
    key: 'spyInterrogateDays',
    labelVi: 'Số ngày tình báo khi Thẩm vấn gián điệp',
    labelEn: 'Spy Interrogation intel duration (days)',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: interrogating on day 20 lasts until day ${20 + c.spyInterrogateDays}.`
        : `Ví dụ: thẩm vấn ngày 20 sẽ duy trì tình báo đến ngày ${20 + c.spyInterrogateDays}.`,
  },
  {
    key: 'securityMonthBaseFee',
    labelVi: 'Phí nền Tháng trị an (CR)',
    labelEn: 'Security Month base fee (CR)',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: with 2 stationed groups + 1 elite fleet -> base total ${fmtNum(c.securityMonthBaseFee + 2 * c.securityMonthStationedFee + c.securityMonthEliteFee, lang)} CR.`
        : `Ví dụ: gia hạn 2 nhóm đồn trú + 1 hạm đội tinh nhuệ -> phí gốc ${fmtNum(c.securityMonthBaseFee + 2 * c.securityMonthStationedFee + c.securityMonthEliteFee, lang)} CR.`,
  },
  {
    key: 'securityMonthStationedFee',
    labelVi: 'Phí gia hạn mỗi nhóm đồn trú (CR)',
    labelEn: 'Fee per extended stationed group (CR)',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: 3 stationed groups add +${fmtNum(3 * c.securityMonthStationedFee, lang)} CR before scale.`
        : `Ví dụ: 3 nhóm đồn trú cộng thêm +${fmtNum(3 * c.securityMonthStationedFee, lang)} CR trước khi nhân quy mô.`,
  },
  {
    key: 'securityMonthEliteFee',
    labelVi: 'Phí gia hạn mỗi hạm đội tinh nhuệ VSS (CR)',
    labelEn: 'Fee per extended elite VSS fleet (CR)',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: 2 elite fleets add +${fmtNum(2 * c.securityMonthEliteFee, lang)} CR before scale.`
        : `Ví dụ: 2 hạm đội tinh nhuệ cộng thêm +${fmtNum(2 * c.securityMonthEliteFee, lang)} CR trước khi nhân quy mô.`,
  },
  {
    key: 'securityMonthExtendDays',
    labelVi: 'Số ngày gia hạn đồn trú Tháng trị an (không nhân quy mô)',
    labelEn: 'Stationed extension days (not scaled)',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: ticked fleets stay +${c.securityMonthExtendDays} extra days at Normal/Big/Huge.`
        : `Ví dụ: các đội được tích được gia hạn thêm +${c.securityMonthExtendDays} ngày ở mọi quy mô.`,
  },
  {
    key: 'shoppingMonthFundMinNormal',
    labelVi: 'Ngưỡng Quỹ tổ chức sự kiện — Tháng mua sắm (Bình thường)',
    labelEn: 'Event fund minimum — Shopping Month (Normal)',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: needs >= ${fmtNum(c.shoppingMonthFundMinNormal, lang)} CR in Event Fund to open Normal.`
        : `Ví dụ: cần >= ${fmtNum(c.shoppingMonthFundMinNormal, lang)} CR trong Quỹ tổ chức sự kiện để mở mức Bình thường.`,
  },
  {
    key: 'shoppingMonthFundMinBig',
    labelVi: 'Ngưỡng Quỹ tổ chức sự kiện — Tháng mua sắm (Lớn)',
    labelEn: 'Event fund minimum — Shopping Month (Big)',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: needs >= ${fmtNum(c.shoppingMonthFundMinBig, lang)} CR in Event Fund to open Big.`
        : `Ví dụ: cần >= ${fmtNum(c.shoppingMonthFundMinBig, lang)} CR trong Quỹ tổ chức sự kiện để mở mức Lớn.`,
  },
  {
    key: 'shoppingMonthFundMinHuge',
    labelVi: 'Ngưỡng Quỹ tổ chức sự kiện — Tháng mua sắm (Siêu lớn)',
    labelEn: 'Event fund minimum — Shopping Month (Huge)',
    example: (c, lang) =>
      lang === 'en'
        ? `Example: needs >= ${fmtNum(c.shoppingMonthFundMinHuge, lang)} CR in Event Fund to open Huge.`
        : `Ví dụ: cần >= ${fmtNum(c.shoppingMonthFundMinHuge, lang)} CR trong Quỹ tổ chức sự kiện để mở mức Siêu lớn.`,
  },
];

export function EventSettingsAdminBlock({
  adminConfig,
  adminUpdateConfig,
  onFlash,
}: EventSettingsAdminBlockProps) {
  const { lang } = useI18n();
  const sysCfg = useMemo(
    () => sanitizeEventSystemConfig(adminConfig.eventSystem),
    [adminConfig.eventSystem]
  );
  const scales = useMemo(
    () => sanitizeEventScales(adminConfig.eventScales),
    [adminConfig.eventScales]
  );

  const patchSys = (patch: Partial<EventSystemConfig>) => {
    adminUpdateConfig({
      eventSystem: { ...sysCfg, ...patch },
    });
  };

  const updateScale = (idx: number, patch: Partial<EventScaleDef>) => {
    const next = scales.map((sc, i) => (i === idx ? { ...sc, ...patch } : sc));
    adminUpdateConfig({ eventScales: next });
  };

  const addScale = () => {
    const idx = scales.length + 1;
    const id = `scale_${idx}`;
    const next: EventScaleDef[] = [
      ...scales,
      {
        id,
        nameVi: `Quy mô ${idx}`,
        nameEn: `Scale ${idx}`,
        effectMult: idx,
        feeMult: idx * 4,
      },
    ];
    adminUpdateConfig({ eventScales: next });
    onFlash?.(lang === 'en' ? 'Added scale' : 'Đã thêm quy mô sự kiện');
  };

  const deleteScale = (idx: number) => {
    if (scales.length <= 1) return;
    const next = scales.filter((_, i) => i !== idx);
    adminUpdateConfig({ eventScales: next });
    onFlash?.(lang === 'en' ? 'Removed scale' : 'Đã xóa quy mô sự kiện');
  };

  return (
    <div
      data-testid="admin-event3-settings-block"
      className="space-y-4 min-w-0"
    >
      {/* Master switch + reset */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/70 p-3">
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-100 cursor-pointer min-h-[36px]">
          <input
            type="checkbox"
            data-testid="admin-event3-enabled-toggle"
            checked={sysCfg.enabled}
            onChange={(e) => patchSys({ enabled: e.target.checked })}
            className="w-4 h-4 accent-amber-400"
          />
          <span>
            {lang === 'en'
              ? 'Enable 3-Layer Events System (World / Nation / Base)'
              : 'Bật hệ thống sự kiện 3 tầng (Thế giới / Quốc gia / Căn cứ)'}
          </span>
        </label>
        <button
          type="button"
          data-testid="admin-event3-reset-settings-btn"
          onClick={() => {
            adminUpdateConfig({
              eventSystem: { ...DEFAULT_EVENT_SYSTEM_CONFIG },
              eventScales: DEFAULT_EVENT_SCALES.map((s) => ({ ...s })),
            });
            onFlash?.(
              lang === 'en'
                ? 'Reset event settings to defaults'
                : 'Đã khôi phục thiết lập sự kiện mặc định'
            );
          }}
          className="min-h-[36px] px-3 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
        >
          {lang === 'en' ? 'Reset defaults' : 'Mặc định'}
        </button>
      </div>

      {/* System numeric fields with live example per number */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 min-w-0">
        {NUMBER_FIELDS.map((field) => {
          const val = sysCfg[field.key];
          return (
            <div
              key={field.key}
              data-testid={`admin-event3-field-${field.key}`}
              className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-1.5 min-w-0"
            >
              <label className="block text-xs font-semibold text-slate-200 break-words">
                {lang === 'en' ? field.labelEn : field.labelVi}
              </label>
              <input
                type="number"
                data-testid={`admin-event3-input-${field.key}`}
                value={val}
                step={field.step ?? 1}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  if (Number.isFinite(num)) {
                    patchSys({ [field.key]: num });
                  }
                }}
                className="w-full min-h-[38px] px-2.5 rounded border border-slate-700 bg-slate-950 text-xs font-mono-nums text-slate-100"
              />
              <p
                data-testid={`admin-event3-example-${field.key}`}
                className="text-[11px] text-amber-200/85 break-words"
              >
                {field.example(sysCfg, lang)}
              </p>
            </div>
          );
        })}
      </div>

      {/* Event Scales list */}
      <div
        data-testid="admin-event3-scales-block"
        className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 space-y-2.5 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
              {lang === 'en'
                ? 'Paid Event Scales (Effect × Fee)'
                : 'Quy mô sự kiện trả phí (Hiệu ứng × Chi phí)'}
            </h4>
            <p className="text-[11px] text-slate-400">
              {lang === 'en'
                ? 'Duration and +30 extension days never scale.'
                : 'Thời hạn và +30 ngày gia hạn không nhân theo quy mô.'}
            </p>
          </div>
          <button
            type="button"
            data-testid="admin-event3-add-scale-btn"
            onClick={addScale}
            className="min-h-[38px] px-3 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'Add scale' : 'Thêm quy mô'}</span>
          </button>
        </div>

        <div className="space-y-2 min-w-0">
          {scales.map((sc, idx) => (
            <div
              key={`${sc.id}-${idx}`}
              data-testid={`admin-event3-scale-row-${sc.id}`}
              className="rounded border border-slate-800 bg-slate-950/70 p-2.5 space-y-2 min-w-0"
            >
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-end min-w-0">
                <label className="text-[11px] text-slate-300 space-y-1">
                  <span>ID</span>
                  <input
                    type="text"
                    value={sc.id}
                    onChange={(e) => updateScale(idx, { id: e.target.value })}
                    className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                </label>
                <label className="text-[11px] text-slate-300 space-y-1">
                  <span>{lang === 'en' ? 'Name (VI)' : 'Tên (VI)'}</span>
                  <input
                    type="text"
                    value={sc.nameVi}
                    onChange={(e) => updateScale(idx, { nameVi: e.target.value })}
                    className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
                  />
                </label>
                <label className="text-[11px] text-slate-300 space-y-1">
                  <span>{lang === 'en' ? 'Name (EN)' : 'Tên (EN)'}</span>
                  <input
                    type="text"
                    value={sc.nameEn}
                    onChange={(e) => updateScale(idx, { nameEn: e.target.value })}
                    className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
                  />
                </label>
                <label className="text-[11px] text-slate-300 space-y-1">
                  <span>{lang === 'en' ? 'Effect ×' : 'Hiệu ứng ×'}</span>
                  <input
                    type="number"
                    data-testid={`admin-event3-scale-effect-${sc.id}`}
                    value={sc.effectMult}
                    step={0.5}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isFinite(n)) updateScale(idx, { effectMult: n });
                    }}
                    className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                </label>
                <div className="flex items-end gap-1.5">
                  <label className="flex-1 text-[11px] text-slate-300 space-y-1">
                    <span>{lang === 'en' ? 'Fee ×' : 'Chi phí ×'}</span>
                    <input
                      type="number"
                      data-testid={`admin-event3-scale-fee-${sc.id}`}
                      value={sc.feeMult}
                      step={0.5}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        if (Number.isFinite(n)) updateScale(idx, { feeMult: n });
                      }}
                      className="w-full min-h-[36px] px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={scales.length <= 1}
                    onClick={() => deleteScale(idx)}
                    aria-label={lang === 'en' ? 'Delete scale' : 'Xóa quy mô'}
                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p
                data-testid={`admin-event3-scale-example-${sc.id}`}
                className="text-[11px] text-amber-200/85"
              >
                {lang === 'en'
                  ? `Example: base fee 100,000 CR -> ${fmtNum(100_000 * sc.feeMult, lang)} CR; base effect +10% -> +${(10 * sc.effectMult).toFixed(0)}%.`
                  : `Ví dụ: phí gốc 100.000 CR -> ${fmtNum(100_000 * sc.feeMult, lang)} CR; hiệu ứng gốc +10% -> +${(10 * sc.effectMult).toFixed(0)}%.`}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
