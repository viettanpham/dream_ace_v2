import type { ReactNode, RefObject } from 'react';
import type { EnrageState } from '../engine/enrage';
import type { BattleSupplyRowsSummary } from '../engine/supplies';
import type { TranslationKey } from '../i18n/en';
import type {
  AdminConfig,
  AutoRepeatLimit,
  AutoRepeatRunToast,
  AutoRepeatSession,
  BattleSpeed,
  BattleState,
  CombatUnit,
  Language,
  PilotAccount,
} from '../types/game';
import type { CombatLogChannel, CombatLogOrder } from '../utils/combatLogFormat';
import {
  AutoRepeatBatchSummaryModal,
  AutoRepeatToast,
} from './AutoRepeatDialogs';
import { BattleMoreActionsMenu } from './BattleMoreActionsMenu';
import { BattleResultDialog } from './BattleResultDialog';
import { CombatLogPopupSheet, PhoneUnitDetailSheet } from './BattleSheets';
import { BattleStatsModal } from './BattleStatsModal';
import { ChiVienArrivalBanner } from './ChiVienArrivalBanner';
import { ErrorBoundary } from './ErrorBoundary';
import { FieldSuppliesSheet } from './FieldSuppliesSheet';
import { FluxTransferPicker } from './FluxTransferPicker';
import { PhoneSkillsSheet } from './PhoneSkillsSheet';
import { PrestageDialog } from './PrestageDialog';
import {
  hasUsableVoucherForSummary,
  VoucherRedeemDialog,
} from './VoucherRedeemDialog';

type TranslateFn = (
  key: TranslationKey,
  params?: Record<string, string | number>
) => string;

export interface BattleOverlaysProps {
  battle: BattleState;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  lang: Language;
  t: TranslateFn;
  isPhonePortrait: boolean;
  sectorLabel: string;
  playerUnit: CombatUnit | null | undefined;
  playerUnitForTargets: CombatUnit | null | undefined;
  playerSkillIds: string[];
  hasSingleAllySkill: boolean;
  canPlayerManualAct: boolean;
  validBasicTargetIds: Set<string>;
  battleSpeed: BattleSpeed;
  speechBubblesEnabled: boolean;
  skipAnimations: boolean;
  autoBattleEnabled: boolean;
  moreActionsOpen: boolean;
  retreatConfirmOpen: boolean;
  skillsSheetOpen: boolean;
  fluxPickerOpen: boolean;
  fluxSkillBtnRef: RefObject<HTMLButtonElement | null>;
  autoRepeatToast: AutoRepeatRunToast | null;
  showRepeatBatchSummary: boolean;
  autoRepeatSession: AutoRepeatSession | null;
  autoRepeatDefeatStreakLimit: number;
  effectiveAutoRepeatLimit: AutoRepeatLimit;
  battleSupplyView: BattleSupplyRowsSummary;
  autoVoucherEnabled: boolean;
  voucherSkipped: boolean;
  phoneSheetUnit: CombatUnit | null;
  phoneUnitSheetId: string | null;
  logSheetOpen: boolean;
  logChannel: CombatLogChannel;
  logOrder: CombatLogOrder;
  logExpandAll: boolean;
  logExpandNonce: number;
  logExpandButtons: ReactNode;
  suppliesSheetOpen: boolean;
  statsModalOpen: boolean;
  enrageState: EnrageState;
  onCloseMoreActions: () => void;
  onSetBattleSpeed: (speed: BattleSpeed) => void;
  onOpenTactics: () => void;
  onToggleSpeechBubbles: () => void;
  onToggleSkipAnimations: () => void;
  onOpenStats: () => void;
  onCloseStats: () => void;
  onSetRetreatConfirmOpen: (open: boolean) => void;
  onRetreatBattle: () => void;
  onToggleAdminPanel: () => void;
  onCloseSkillsSheet: () => void;
  onManualSkillTrigger: (skillId: string) => void;
  onCloseFluxPicker: () => void;
  onConfirmFluxTransfer: (transferCount: number) => void;
  onClearAutoRepeatToast: () => void;
  onReturnToHangar: () => void;
  onClearAutoRepeatSummary: () => void;
  onStartAutoRepeat: (
    limit?: AutoRepeatLimit,
    sectorId?: string,
    opts?: { kind?: BattleState['kind']; sourceId?: string | null }
  ) => void;
  onReloadBattle: (sectorId: string) => void;
  onConfirmPrestage: () => void;
  onCancelPrestage: () => void;
  onRedeemVouchers: (selection: {
    credit: Record<string, number>;
    exp: Record<string, number>;
  }) => void;
  onSkipVoucher: () => void;
  onOpenCombatLogPopup: () => void;
  onNextSortie: () => void;
  onClosePhoneUnitSheet: () => void;
  onSelectTarget: (unitId: string) => void;
  onSelectAllyTarget: (unitId: string) => void;
  onCloseLogSheet: () => void;
  onChannelChange: (channel: CombatLogChannel) => void;
  onOrderChange: (order: CombatLogOrder) => void;
  onCloseSuppliesSheet: () => void;
  onUseSupply: (supplyId: string) => void;
}

export function BattleOverlays({
  battle,
  pilot,
  adminConfig,
  lang,
  t,
  isPhonePortrait,
  sectorLabel,
  playerUnit,
  playerUnitForTargets,
  playerSkillIds,
  hasSingleAllySkill,
  canPlayerManualAct,
  validBasicTargetIds,
  battleSpeed,
  speechBubblesEnabled,
  skipAnimations,
  autoBattleEnabled,
  moreActionsOpen,
  retreatConfirmOpen,
  skillsSheetOpen,
  fluxPickerOpen,
  fluxSkillBtnRef,
  autoRepeatToast,
  showRepeatBatchSummary,
  autoRepeatSession,
  autoRepeatDefeatStreakLimit,
  effectiveAutoRepeatLimit,
  battleSupplyView,
  autoVoucherEnabled,
  voucherSkipped,
  phoneSheetUnit,
  phoneUnitSheetId,
  logSheetOpen,
  logChannel,
  logOrder,
  logExpandAll,
  logExpandNonce,
  logExpandButtons,
  suppliesSheetOpen,
  statsModalOpen,
  enrageState,
  onCloseMoreActions,
  onSetBattleSpeed,
  onOpenTactics,
  onToggleSpeechBubbles,
  onToggleSkipAnimations,
  onOpenStats,
  onCloseStats,
  onSetRetreatConfirmOpen,
  onRetreatBattle,
  onToggleAdminPanel,
  onCloseSkillsSheet,
  onManualSkillTrigger,
  onCloseFluxPicker,
  onConfirmFluxTransfer,
  onClearAutoRepeatToast,
  onReturnToHangar,
  onClearAutoRepeatSummary,
  onStartAutoRepeat,
  onReloadBattle,
  onConfirmPrestage,
  onCancelPrestage,
  onRedeemVouchers,
  onSkipVoucher,
  onOpenCombatLogPopup,
  onNextSortie,
  onClosePhoneUnitSheet,
  onSelectTarget,
  onSelectAllyTarget,
  onCloseLogSheet,
  onChannelChange,
  onOrderChange,
  onCloseSuppliesSheet,
  onUseSupply,
}: BattleOverlaysProps) {
  return (
    <>
      {/* ==================== SHARED MORE ACTIONS ("...") MENU ==================== */}
      <BattleMoreActionsMenu
        menu={{
          open: moreActionsOpen,
          sectorLabel,
          squadSize: battle.squadSize,
          hasSummary: Boolean(battle.summary),
          battleSpeed,
          speechBubblesEnabled,
          skipAnimations,
          retreatConfirmOpen,
          t,
          onClose: onCloseMoreActions,
          onSetBattleSpeed,
          onOpenTactics,
          onToggleSpeechBubbles,
          onToggleSkipAnimations,
          onOpenStats,
          onSetRetreatConfirmOpen,
          onRetreatBattle,
          onToggleAdminPanel,
        }}
      />

      {/* ==================== PHONE SKILLS BOTTOM SHEET ==================== */}
      <PhoneSkillsSheet
        open={skillsSheetOpen}
        playerUnit={playerUnit}
        playerSkillIds={playerSkillIds}
        canPlayerManualAct={canPlayerManualAct}
        adminConfig={adminConfig}
        turnLockedSkillIds={battle.turnLockedSkillIds}
        lang={lang}
        t={t}
        onClose={onCloseSkillsSheet}
        onUseSkill={(skillId) => onManualSkillTrigger(skillId)}
      />

      {/* ==================== FLUX TRANSFER COUNT PICKER ==================== */}
      {playerUnit && (
        <FluxTransferPicker
          open={
            fluxPickerOpen &&
            canPlayerManualAct &&
            !autoBattleEnabled &&
            !battle.summary
          }
          units={battle.units}
          actorId={playerUnit.id}
          fluxConfig={adminConfig.fluxTransfer}
          skillMaxLevel={adminConfig.skillMaxLevel}
          isPhone={isPhonePortrait}
          anchorRef={fluxSkillBtnRef}
          t={t}
          onCancel={onCloseFluxPicker}
          onConfirm={onConfirmFluxTransfer}
        />
      )}

      {/* ==================== AUTO-REPEAT PER-BATTLE TOAST ==================== */}
      {autoRepeatToast && !showRepeatBatchSummary && (
        <AutoRepeatToast
          toast={autoRepeatToast}
          lang={lang}
          t={t}
          onClearToast={onClearAutoRepeatToast}
        />
      )}

      {/* ==================== AUTO-REPEAT BATCH SUMMARY MODAL ==================== */}
      <ErrorBoundary
        variant="panel"
        title={t('auto.repeatSummaryTitle')}
        resetKey={showRepeatBatchSummary}
        onClose={onClearAutoRepeatSummary}
        onReloadBattle={() => onReloadBattle(battle.sectorId)}
      >
        {showRepeatBatchSummary && autoRepeatSession && (
          <AutoRepeatBatchSummaryModal
            session={autoRepeatSession}
            deployedGearId={battle.deployedGearId}
            autoRepeatDefeatStreakLimit={autoRepeatDefeatStreakLimit}
            autoRepeatLimit={effectiveAutoRepeatLimit}
            sectorId={battle.sectorId}
            lang={lang}
            t={t}
            onOpenReport={onOpenStats}
            onReturnHangar={onReturnToHangar}
            onClearSummary={onClearAutoRepeatSummary}
            onStartAutoRepeat={onStartAutoRepeat}
          />
        )}
      </ErrorBoundary>

      {/* ==================== PRE-STAGE DIALOG ==================== */}
      {battle.prestage?.active && !battle.summary && (
        <PrestageDialog
          battle={battle}
          supplyRows={battleSupplyView.rows}
          adminConfig={adminConfig}
          autoLoopActive={Boolean(autoRepeatSession?.active)}
          lang={lang}
          t={t}
          onConfirm={onConfirmPrestage}
          onCancel={onCancelPrestage}
        />
      )}

      {/* ==================== VICTORY / DEFEAT / RETREAT RESULTS MODAL ==================== */}
      <ErrorBoundary
        variant="panel"
        title={t('summary.victory')}
        resetKey={Boolean(battle.summary)}
        onClose={onReturnToHangar}
        onReloadBattle={() => onReloadBattle(battle.sectorId)}
      >
        {battle.summary &&
          !autoRepeatSession?.active &&
          !showRepeatBatchSummary &&
          (!autoVoucherEnabled &&
          !voucherSkipped &&
          hasUsableVoucherForSummary(
            battle.summary,
            pilot.vouchers,
            adminConfig
          ) ? (
            <VoucherRedeemDialog
              summary={battle.summary}
              ownedVouchers={pilot.vouchers}
              currentCredits={pilot.credits}
              adminConfig={adminConfig}
              lang={lang}
              t={t}
              onConfirm={(sel) => onRedeemVouchers(sel)}
              onSkip={onSkipVoucher}
            />
          ) : (
            <BattleResultDialog
              summary={battle.summary}
              squadSize={battle.squadSize}
              lang={lang}
              t={t}
              onOpenReport={onOpenStats}
              onOpenLog={onOpenCombatLogPopup}
              onReturnHangar={onReturnToHangar}
              onNextSortie={onNextSortie}
            />
          ))}
      </ErrorBoundary>

      {/* ==================== PHONE UNIT DETAIL SHEET (full name & stats) ==================== */}
      <ErrorBoundary
        variant="panel"
        title={phoneSheetUnit?.name ?? 'Unit Telemetry'}
        resetKey={phoneUnitSheetId ?? 'none'}
        onClose={onClosePhoneUnitSheet}
        onReloadBattle={() => onReloadBattle(battle.sectorId)}
      >
        <PhoneUnitDetailSheet
          unit={phoneSheetUnit}
          refLevel={
            playerUnitForTargets?.level ??
            pilot.gears[battle.deployedGearId]?.level ??
            1
          }
          selectedTargetId={battle.selectedTargetId}
          selectedAllyTargetId={battle.selectedAllyTargetId}
          hasSingleAllySkill={hasSingleAllySkill}
          canPlayerManualAct={canPlayerManualAct}
          validBasicTargetIds={validBasicTargetIds}
          onClose={onClosePhoneUnitSheet}
          onLockEnemy={onSelectTarget}
          onLockAlly={onSelectAllyTarget}
        />
      </ErrorBoundary>

      {/* ==================== COMBAT LOG POPUP SHEET (NON-PAUSING) ==================== */}
      <ErrorBoundary
        variant="panel"
        title={t('battle.combatLog')}
        resetKey={logSheetOpen}
        onClose={onCloseLogSheet}
        onReloadBattle={() => onReloadBattle(battle.sectorId)}
      >
        {logSheetOpen && (
          <CombatLogPopupSheet
            open={logSheetOpen}
            entries={battle.log}
            units={battle.units}
            channel={logChannel}
            order={logOrder}
            expandAll={logExpandAll}
            expandNonce={logExpandNonce}
            expandButtons={logExpandButtons}
            t={t}
            onClose={onCloseLogSheet}
            onChannelChange={onChannelChange}
            onOrderChange={onOrderChange}
          />
        )}
      </ErrorBoundary>

      {/* ==================== FIELD SUPPLIES & TACTICS BOTTOM SHEET ==================== */}
      <FieldSuppliesSheet
        open={suppliesSheetOpen}
        t={t}
        onClose={onCloseSuppliesSheet}
        onOpenTactics={onOpenTactics}
        onReloadBattle={() => onReloadBattle(battle.sectorId)}
        rows={battleSupplyView.rows}
        usedThisTurn={battleSupplyView.usedThisTurn}
        usesPerTurn={battleSupplyView.usesPerTurn}
        hasLoadout={battleSupplyView.hasLoadout}
        iconCatalogMods={adminConfig.iconCatalogMods}
        onUseSupply={onUseSupply}
      />

      {/* ==================== LIVE PROGRESS / END-OF-BATTLE REPORT MODAL ==================== */}
      <ErrorBoundary
        variant="panel"
        title={battle.summary ? t('stats.reportTitle') : t('stats.progressTitle')}
        resetKey={statsModalOpen}
        onClose={onCloseStats}
        onReloadBattle={() => onReloadBattle(battle.sectorId)}
      >
        <BattleStatsModal
          open={statsModalOpen}
          onClose={onCloseStats}
          battle={battle}
          enrageState={enrageState}
          onOpenLog={onOpenCombatLogPopup}
        />
      </ErrorBoundary>

      {/* ==================== MID-BATTLE REINFORCEMENT BANNER (zero layout height) ==================== */}
      <ChiVienArrivalBanner
        banner={battle.chiVienBanner}
        pilot={pilot}
        adminConfig={adminConfig}
      />
    </>
  );
}
