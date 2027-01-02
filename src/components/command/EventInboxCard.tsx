import { AlertTriangle, Clock } from 'lucide-react';
import {
  EVENT3_BAT_GIAN_DIEP_ID,
  EVENT3_DICH_BENH_ID,
  EVENT3_DINH_CONG_ID,
  EVENT3_SU_CO_CONG_TRINH_ID,
} from '../../data/events';
import { getMapNodeById } from '../../data/maps';
import { getEventsCatalog } from '../../engine/event3';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { useState } from 'react';
import type {
  Language,
  ManagerActionPayer,
  NationInboxChoice,
  NationInboxItem,
} from '../../types/game';

interface EventInboxCardProps {
  item: NationInboxItem;
  remainingDays: number;
  isInteractive: boolean;
  cardReason?: string;
  onResolve: (id: string, choice: NationInboxChoice, payer?: ManagerActionPayer) => void;
}

function formatCr(n: number, lang: Language): string {
  return Math.round(n).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN');
}

export function EventInboxCard({
  item,
  remainingDays,
  isInteractive,
  cardReason,
  onResolve,
}: EventInboxCardProps) {
  const { t, lang } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const pilot = useGameStore((s) => s.pilot);
  const catalog = getEventsCatalog(adminConfig);

  const rowId = String(item.payload?.rowId ?? '');
  const row = catalog.find((e) => e.id === rowId);
  const sectorId = String(item.payload?.sectorId ?? item.sectorId ?? '');
  const baseName = sectorId ? getMapNodeById(sectorId)?.name ?? sectorId : '';
  const costCr = Number(item.payload?.costCr ?? item.amount ?? 0);
  const isBaseEvent = item.kind === 'base_event';
  // Only these letters have an answer that costs CR
  const payable = isBaseEvent
    ? rowId === EVENT3_DICH_BENH_ID || rowId === EVENT3_SU_CO_CONG_TRINH_ID
    : true;
  const payers = [
    ...(isBaseEvent
      ? [{ id: 'base' as const, balance: pilot.baseStates?.[sectorId]?.life?.fund ?? 0 }]
      : []),
    { id: 'nation' as const, balance: pilot.nationFund ?? 0 },
    { id: 'commander' as const, balance: pilot.credits ?? 0 },
  ];
  const need = isBaseEvent ? costCr : Number(item.payload?.feeCr ?? costCr);
  const [picked, setPicked] = useState<'base' | ManagerActionPayer | null>(null);
  // Starts with the first source that has enough, but never with the commander's own money
  const payer =
    picked ?? payers.find((p) => p.id !== 'commander' && p.balance >= need)?.id ?? payers[0].id;
  const subtype = String(item.payload?.subtype ?? '');

  const title =
    item.kind === 'nation_event'
      ? subtype === 'end_scandal'
        ? lang === 'en'
          ? 'Council Proposal: End Financial Scandal'
          : 'Đề xuất Hội đồng: Dập tắt Bê bối tài chính'
        : `${lang === 'en' ? 'Council Proposal' : 'Đề xuất Hội đồng'}: ${
            row ? (lang === 'en' ? row.nameEn : row.nameVi) : rowId
          }`
      : `${row ? (lang === 'en' ? row.nameEn : row.nameVi) : rowId}${
          baseName ? ` — ${baseName}` : ''
        }`;

  const desc = row
    ? ((lang === 'en' ? row.descriptionEn : row.descriptionVi) ?? '')
        .replace(/<căn cứ>/g, baseName || (lang === 'en' ? 'this base' : 'căn cứ'))
        .replace(/<quốc gia>/g, lang === 'en' ? 'our nation' : 'quốc gia')
    : '';

  const options: {
    choice: NationInboxChoice;
    label: string;
    detail: string;
    tone: 'primary' | 'secondary' | 'danger';
  }[] = [];

  if (item.kind === 'base_event') {
    if (rowId === EVENT3_DICH_BENH_ID) {
      options.push(
        {
          choice: 'approve',
          label: lang === 'en' ? 'Buy Medicine' : 'Mua thuốc',
          detail:
            lang === 'en'
              ? `${formatCr(costCr, lang)} CR · ends epidemic immediately`
              : `${formatCr(costCr, lang)} CR · dập dịch ngay`,
          tone: 'primary',
        },
        {
          choice: 'partial',
          label: lang === 'en' ? 'Quarantine' : 'Cách ly',
          detail:
            lang === 'en'
              ? 'Free · Attraction -50% for 1 month'
              : 'Miễn phí · Hấp dẫn -50% trong 1 tháng',
          tone: 'secondary',
        },
        {
          choice: 'reject',
          label: lang === 'en' ? 'Ignore' : 'Bỏ mặc',
          detail:
            lang === 'en'
              ? 'Free · Death rate +30% for 1 month'
              : 'Miễn phí · Tỷ lệ tử vong +30% trong 1 tháng',
          tone: 'danger',
        }
      );
    } else if (rowId === EVENT3_SU_CO_CONG_TRINH_ID) {
      options.push(
        {
          choice: 'approve',
          label: lang === 'en' ? 'Rush Repair' : 'Sửa gấp',
          detail:
            lang === 'en'
              ? `${formatCr(costCr, lang)} CR · no downtime`
              : `${formatCr(costCr, lang)} CR · hoạt động bình thường`,
          tone: 'primary',
        },
        {
          choice: 'reject',
          label: lang === 'en' ? 'Self Repair' : 'Để tự sửa',
          detail:
            lang === 'en'
              ? 'Free · Building paused for 10 days'
              : 'Miễn phí · Tạm dừng công trình 10 ngày',
          tone: 'secondary',
        }
      );
    } else if (rowId === EVENT3_DINH_CONG_ID) {
      options.push(
        {
          choice: 'approve',
          label: lang === 'en' ? 'Raise Welfare' : 'Tăng phúc lợi',
          detail:
            lang === 'en'
              ? 'Welfare 200% for 3 months · ends strike'
              : 'Phúc lợi 200% trong 3 tháng · chấm dứt đình công',
          tone: 'primary',
        },
        {
          choice: 'reject',
          label: lang === 'en' ? 'Refuse' : 'Từ chối',
          detail:
            lang === 'en'
              ? 'Free · Building output -30% (15 days), Loyalty -5'
              : 'Miễn phí · Sản lượng công trình -30% (15 ngày), Trung thành -5',
          tone: 'danger',
        }
      );
    } else if (rowId === EVENT3_BAT_GIAN_DIEP_ID) {
      options.push(
        {
          choice: 'approve',
          label: lang === 'en' ? 'Interrogate' : 'Thẩm vấn',
          detail:
            lang === 'en'
              ? 'Free · Level 3 intel on nearest enemy base for 1 month'
              : 'Miễn phí · Tình báo cấp 3 căn cứ địch gần nhất trong 1 tháng',
          tone: 'primary',
        },
        {
          choice: 'reject',
          label: lang === 'en' ? 'Exchange' : 'Trao đổi',
          detail:
            lang === 'en'
              ? '+20,000 CR to base fund'
              : '+20.000 CR cho quỹ căn cứ',
          tone: 'secondary',
        }
      );
    }
  } else {
    options.push(
      {
        choice: 'approve',
        label: lang === 'en' ? 'Approve' : 'Duyệt',
        detail:
          subtype === 'end_scandal'
            ? lang === 'en'
              ? `${formatCr(costCr, lang)} CR · ends scandal`
              : `${formatCr(costCr, lang)} CR · chấm dứt bê bối`
            : lang === 'en'
              ? `${formatCr(Number(item.payload?.feeCr ?? item.amount ?? 0), lang)} CR`
              : `${formatCr(Number(item.payload?.feeCr ?? item.amount ?? 0), lang)} CR`,
        tone: 'primary',
      },
      {
        choice: 'reject',
        label: lang === 'en' ? 'Reject' : 'Từ chối',
        detail: lang === 'en' ? 'No cost' : 'Không tốn chi phí',
        tone: 'secondary',
      }
    );
  }

  return (
    <div
      data-testid={`event3-inbox-card-${item.id}`}
      className="rounded-xl border border-amber-500/35 bg-slate-900/80 p-3.5 space-y-2.5 min-w-0"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
          <h4 className="text-xs sm:text-sm font-bold text-slate-100 break-words">
            {title}
          </h4>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-amber-200 whitespace-nowrap shrink-0">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('event3.inbox.daysLeft', { days: Math.max(0, Math.ceil(remainingDays)) })}</span>
        </span>
      </div>

      {desc && <p className="text-xs text-slate-400 break-words">{desc}</p>}

      {payable && isInteractive && (
        <label className="flex flex-wrap items-center gap-2 text-xs text-slate-300 min-w-0">
          {t('command.inbox.payer.label')}
          <select
            data-testid={`event3-inbox-payer-${item.id}`}
            value={payer}
            onChange={(e) => setPicked(e.target.value as 'base' | ManagerActionPayer)}
            className="min-h-[44px] md:min-h-[34px] max-w-full px-2.5 rounded border border-slate-700 bg-slate-950 text-xs text-slate-100"
          >
            {payers.map((p) => (
              <option key={p.id} value={p.id}>
                {t(p.id === 'base' ? 'event3.inbox.payerBase' : `command.inbox.payer.${p.id}`)}:{' '}
                {formatCr(p.balance, lang)} CR
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
        {options.map((opt) => (
          <button
            key={opt.choice}
            type="button"
            disabled={!isInteractive}
            data-testid={`event3-inbox-opt-${item.id}-${opt.choice}`}
            onClick={() =>
              onResolve(
                item.id,
                opt.choice,
                payable && opt.choice === 'approve' && payer !== 'base' ? payer : undefined
              )
            }
            className={`min-h-[44px] px-3 py-2 rounded-lg border text-left transition-colors min-w-0 ${
              !isInteractive
                ? 'border-slate-800 bg-slate-900/40 text-slate-500 cursor-not-allowed'
                : opt.tone === 'primary'
                  ? 'border-cyan-500/50 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-100 cursor-pointer'
                  : opt.tone === 'danger'
                    ? 'border-rose-500/50 bg-rose-500/15 hover:bg-rose-500/25 text-rose-100 cursor-pointer'
                    : 'border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-100 cursor-pointer'
            }`}
          >
            <div className="text-xs font-bold break-words">{opt.label}</div>
            <div className="text-[11px] text-slate-300 font-mono tabular-nums break-words">
              {opt.detail}
            </div>
          </button>
        ))}
      </div>

      {cardReason && (
        <div className="text-xs text-rose-300 break-words">{cardReason}</div>
      )}

      <div
        data-testid={`event3-inbox-auto-note-${item.id}`}
        className="text-[11px] text-slate-400 border-t border-slate-800/80 pt-1.5"
      >
        {t('event3.inbox.autoNote')}
      </div>
    </div>
  );
}
