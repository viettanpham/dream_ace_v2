import { BtnIcon } from '../BtnIcon';
import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { BALANCE_CONFIG } from '../../data/balance';
import {
  previewRookieBoost,
  type RookieBoostPreviewReason,
} from '../../engine/rookieBoost';
import { getClassName, useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { isBattleActive, useGameStore } from '../../store/useGameStore';
import type { MechClassId } from '../../types/game';
import { BottomSheet } from '../BottomSheet';

export function getRookieBoostReasonText(
  reason: RookieBoostPreviewReason | undefined,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
): string {
  switch (reason) {
    case 'at_target':
      return t('rookieBoost.reason.at_target');
    case 'not_active':
      return t('rookieBoost.reason.not_active');
    case 'switch_off':
      return t('rookieBoost.reason.switch_off');
    case 'no_card':
      return t('rookieBoost.reason.no_card');
    case 'not_owned':
      return t('rookieBoost.reason.not_owned');
    default:
      return t('rookieBoost.reason.not_active');
  }
}

export interface RookieBoostDialogProps {
  open: boolean;
  gearId: MechClassId | null;
  showLaterButton?: boolean;
  onClose: () => void;
  onCancel?: () => void;
  onLater?: () => void;
  onAfterConfirmAttempt?: () => void;
  onResultStateChange?: (hasResult: boolean) => void;
}

type DialogResult =
  | {
      ok: true;
      gearId: MechClassId;
      fromLevel: number;
      toLevel: number;
      statPoints: number;
    }
  | {
      ok: false;
      reason?: RookieBoostPreviewReason;
    };

export function RookieBoostDialog({
  open,
  gearId,
  showLaterButton = false,
  onClose,
  onCancel,
  onLater,
  onAfterConfirmAttempt,
  onResultStateChange,
}: RookieBoostDialogProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const screen = useGameStore((s) => s.screen);
  const useRookieBoostCard = useGameStore((s) => s.useRookieBoostCard);
  const selectActiveGear = useGameStore((s) => s.selectActiveGear);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const setScreen = useGameStore((s) => s.setScreen);

  const [result, setResult] = useState<DialogResult | null>(null);

  useEffect(() => {
    if (!open) {
      setResult(null);
      onResultStateChange?.(false);
    }
  }, [open, gearId, onResultStateChange]);

  const preview = gearId
    ? previewRookieBoost(pilot, adminConfig, undefined, gearId)
    : null;
  const className = gearId ? getClassName(lang, gearId) : '';

  const handleClose = () => {
    setResult(null);
    onResultStateChange?.(false);
    onClose();
  };

  const handleCancel = () => {
    setResult(null);
    onResultStateChange?.(false);
    if (onCancel) {
      onCancel();
    } else {
      onClose();
    }
  };

  const handleLater = () => {
    setResult(null);
    onResultStateChange?.(false);
    if (onLater) {
      onLater();
    } else {
      onClose();
    }
  };

  const handleConfirm = () => {
    if (!gearId) return;
    const res = useRookieBoostCard(gearId);
    onAfterConfirmAttempt?.();
    if (res.ok) {
      const gained = Math.max(
        0,
        (res.toLevel - res.fromLevel) * BALANCE_CONFIG.statPointsPerLevel
      );
      setResult({
        ok: true,
        gearId,
        fromLevel: res.fromLevel,
        toLevel: res.toLevel,
        statPoints: gained,
      });
      onResultStateChange?.(true);
    } else {
      setResult({
        ok: false,
        reason: res.reason,
      });
      onResultStateChange?.(true);
    }
  };

  const handleAllocateStats = () => {
    const targetId = result?.ok ? result.gearId : gearId;
    if (targetId) {
      selectActiveGear(targetId);
    }
    if (screen !== 'HANGAR') {
      setScreen('HANGAR');
    }
    setActiveTab('gear');
    handleClose();
  };

  return (
    <BottomSheet
      open={open && gearId !== null}
      onClose={result ? handleClose : handleCancel}
      testId="rookie-boost-confirm-dialog"
      zIndexClass="z-[70]"
      title={
        <span className="inline-flex items-center gap-1.5 text-amber-200 min-w-0">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          <span className="truncate">{t('rookieBoost.cardName')}</span>
        </span>
      }
      footer={
        result ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {result.ok && (
              <button
                type="button"
                data-testid="rookie-boost-allocate-btn"
                onClick={handleAllocateStats}
                className="min-h-[44px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t('rookieBoost.btnAllocateStats')}</span>
              </button>
            )}
            <button data-tone="quiet"
              type="button"
              data-testid="rookie-boost-result-close-btn"
              onClick={handleClose}
              className="min-h-[44px] px-4 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
            ><BtnIcon n="cancel" gap />
              {t('rookieBoost.btnClose')}
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button data-tone="quiet"
              type="button"
              data-testid="rookie-boost-cancel-btn"
              onClick={handleCancel}
              className="min-h-[44px] px-3.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
            ><BtnIcon n="cancel" gap />
              {t('rookieBoost.btnCancel')}
            </button>
            {showLaterButton && (
              <button data-tone="quiet"
                type="button"
                data-testid="rookie-boost-later-btn"
                onClick={handleLater}
                className="min-h-[44px] px-3.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 text-xs font-semibold cursor-pointer"
              ><BtnIcon n="cancel" gap />
                {t('rookieBoost.btnLater')}
              </button>
            )}
            <button data-tone="ok"
              type="button"
              data-testid="rookie-boost-confirm-btn"
              onClick={handleConfirm}
              className="min-h-[44px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
            ><BtnIcon n="ok" gap />
              {t('rookieBoost.btnConfirm')}
            </button>
          </div>
        )
      }
    >
      {result ? (
        result.ok ? (
          <div
            data-testid="rookie-boost-success-box"
            className="space-y-2 rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3"
          >
            <div className="flex items-start gap-2 text-emerald-200 font-semibold text-sm">
              <CheckCircle2
                className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                {t('rookieBoost.successHeadline', {
                  gear: getClassName(lang, result.gearId),
                  from: result.fromLevel,
                  to: result.toLevel,
                })}
              </span>
            </div>
            <div
              data-testid="rookie-boost-stat-points-line"
              className="text-xs font-semibold text-amber-300 font-mono-nums pl-6"
            >
              {t('rookieBoost.successStatPoints', {
                points: result.statPoints,
              })}
            </div>
          </div>
        ) : (
          <div
            data-testid="rookie-boost-refused-line"
            className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200"
          >
            <AlertTriangle
              className="w-4 h-4 text-rose-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>
              {t('rookieBoost.refusedPrefix', {
                reason: getRookieBoostReasonText(result.reason, t),
              })}
            </span>
          </div>
        )
      ) : (
        <div className="space-y-3">
          {preview && preview.ok ? (
            <p
              data-testid="rookie-boost-confirm-text"
              className="text-sm text-slate-200 leading-relaxed break-words"
            >
              {t('rookieBoost.confirmBody', {
                gear: className,
                from: preview.fromLevel,
                to: preview.toLevel,
              })}
            </p>
          ) : (
            <div className="space-y-2">
              {preview && (
                <p
                  data-testid="rookie-boost-confirm-text"
                  className="text-sm text-slate-200 leading-relaxed break-words"
                >
                  {t('rookieBoost.confirmBody', {
                    gear: className,
                    from: preview.fromLevel,
                    to: preview.toLevel,
                  })}
                </p>
              )}
              <div
                data-testid="rookie-boost-preview-warning"
                className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-950/30 p-2.5 text-xs text-amber-200"
              >
                <AlertTriangle
                  className="w-4 h-4 text-amber-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{getRookieBoostReasonText(preview?.reason, t)}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
}

/**
 * Global non-battle watcher for `pilot.rookieBoostState.pendingUnlockPrompt` (ITEM 3).
 * Opens the shared RookieBoostDialog with the third button [Để sau].
 * Every button (HỦY, XÁC NHẬN, Để sau) calls clearRookieBoostUnlockPrompt().
 */
export function RookieBoostUnlockWatcher() {
  const screen = useGameStore((s) => s.screen);
  const battle = useGameStore((s) => s.battle);
  const pendingGearId = useGameStore(
    (s) => s.pilot.rookieBoostState?.pendingUnlockPrompt?.gearId ?? null
  );
  const clearRookieBoostUnlockPrompt = useGameStore(
    (s) => s.clearRookieBoostUnlockPrompt
  );

  const inBattle = isBattleActive({ screen, battle });
  const [latchedGearId, setLatchedGearId] = useState<MechClassId | null>(null);
  const [showingResult, setShowingResult] = useState(false);

  useEffect(() => {
    if (inBattle || screen === 'TITLE') {
      return;
    }
    if (pendingGearId) {
      setLatchedGearId(pendingGearId);
    } else if (!showingResult) {
      setLatchedGearId(null);
    }
  }, [pendingGearId, inBattle, screen, showingResult]);

  const activeGearId =
    !inBattle && screen !== 'TITLE' ? (latchedGearId ?? pendingGearId) : null;

  const dismissPrompt = () => {
    clearRookieBoostUnlockPrompt();
    setShowingResult(false);
    setLatchedGearId(null);
  };

  return (
    <RookieBoostDialog
      open={activeGearId !== null}
      gearId={activeGearId}
      showLaterButton
      onClose={dismissPrompt}
      onCancel={dismissPrompt}
      onLater={dismissPrompt}
      onAfterConfirmAttempt={clearRookieBoostUnlockPrompt}
      onResultStateChange={setShowingResult}
    />
  );
}
