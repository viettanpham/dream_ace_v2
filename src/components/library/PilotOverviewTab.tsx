import type { PilotPersona } from '../../data/pilotPersonas';
import type { PilotLibraryEntry } from '../../engine/pilotLibrary';
import { useI18n } from '../../i18n';

interface PersonaBarSpec {
  key: 'ATK' | 'DEF' | 'AGI' | 'ENE' | 'SHD' | 'LUK';
  statIndex: number;
  color: string;
}

// 2-column grid layout: Row 1 [ATK, ENE], Row 2 [DEF, SHD], Row 3 [AGI, LUK]
const PERSONA_BARS: readonly PersonaBarSpec[] = [
  { key: 'ATK', statIndex: 0, color: '#F2705A' },
  { key: 'ENE', statIndex: 3, color: '#FBBF24' },
  { key: 'DEF', statIndex: 1, color: '#5AA9F2' },
  { key: 'SHD', statIndex: 4, color: '#A78BFA' },
  { key: 'AGI', statIndex: 2, color: '#34D399' },
  { key: 'LUK', statIndex: 5, color: '#F472B6' },
];

export interface PilotOverviewTabProps {
  pilot: PilotLibraryEntry;
  roleLabel: string;
}

function formatTraitKindLabel(rawType: string, passiveLabel: string, activeLabel: string): string {
  return rawType.trim().toLowerCase() === 'passive' ? passiveLabel : activeLabel;
}

export function PilotOverviewTab({ pilot, roleLabel }: PilotOverviewTabProps) {
  const { t } = useI18n();
  const persona: PilotPersona | null = pilot.persona;
  const profile = pilot.profile;

  const infoRows: Array<{ label: string; value: string }> = [
    { label: t('library.info.fullName'), value: profile.fullName || pilot.fullName || '—' },
    {
      label: t('library.info.personaCode'),
      value: persona?.code || pilot.personaCode || '—',
    },
    { label: t('library.info.role'), value: profile.role || roleLabel || '—' },
    { label: t('library.info.gender'), value: profile.gender || '—' },
    { label: t('library.info.origin'), value: profile.origin || '—' },
    { label: t('library.info.personality'), value: profile.personality || '—' },
    { label: t('library.info.callsign'), value: persona?.callsign || '—' },
  ];

  return (
    <div className="space-y-5" data-testid="library-overview-tab">
      {profile.specialties.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {profile.specialties.map((spec) => (
            <span
              key={spec}
              className="px-2 py-1 rounded border border-slate-700/80 bg-slate-900/75 text-xs text-slate-200"
            >
              {spec}
            </span>
          ))}
        </div>
      )}

      {profile.shortDescription && (
        <p className="text-sm text-slate-200 leading-relaxed">{profile.shortDescription}</p>
      )}

      {profile.characterQuote && (
        <blockquote className="rounded-lg border border-slate-800/90 bg-slate-900/60 px-3.5 py-2.5 text-sm italic text-slate-300 leading-relaxed">
          “{profile.characterQuote}”
        </blockquote>
      )}

      {/* Hồ sơ persona */}
      <section className="space-y-2.5" data-testid="library-persona-section">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-bold tracking-wide text-slate-100">
            {t('library.personaHeading')}
          </h3>
          <span className="text-xs text-slate-400">{t('library.personaNote')}</span>
        </div>

        {persona ? (
          <div className="grid grid-cols-2 gap-x-5 gap-y-2.5 rounded-lg border border-slate-800/90 bg-slate-950/60 p-3">
            {PERSONA_BARS.map((bar) => {
              const rawValue = persona.stats[bar.statIndex] ?? 0;
              const clamped = Math.max(0, Math.min(10, rawValue));
              const widthPct = (clamped / 10) * 100;
              return (
                <div
                  key={bar.key}
                  data-testid={`persona-stat-${bar.key}`}
                  className="space-y-1 min-w-0"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">{bar.key}</span>
                    <span
                      className="font-mono-nums font-bold"
                      style={{ color: bar.color }}
                      data-testid={`persona-stat-value-${bar.key}`}
                    >
                      {rawValue}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-800/90 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{ width: `${widthPct}%`, backgroundColor: bar.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-400 rounded-lg border border-slate-800/80 bg-slate-950/50 px-3 py-2.5">
            {t('library.personaMissing')}
          </p>
        )}
      </section>

      {/* Thiên phú */}
      {persona && persona.traits.length > 0 && (
        <section className="space-y-2.5" data-testid="library-traits-section">
          <h3 className="font-display text-lg font-bold tracking-wide text-slate-100">
            {t('library.traitsHeading')}
          </h3>
          <div className="space-y-2">
            {persona.traits.map(([traitName, traitType, traitDesc]) => (
              <div
                key={traitName}
                className="rounded-lg border border-slate-800/90 bg-slate-900/55 p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-100">{traitName}</span>
                  <span className="px-2 py-0.5 rounded border border-slate-700 bg-slate-950/80 text-[11px] font-medium text-slate-300 shrink-0">
                    {formatTraitKindLabel(
                      traitType,
                      t('library.traitPassive'),
                      t('library.traitActive'),
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{traitDesc}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Thông tin nhân vật */}
      <section className="space-y-2.5" data-testid="library-info-section">
        <h3 className="font-display text-lg font-bold tracking-wide text-slate-100">
          {t('library.infoHeading')}
        </h3>
        <dl className="divide-y divide-slate-800/80 rounded-lg border border-slate-800/90 bg-slate-950/50">
          {infoRows.map((row) => (
            <div
              key={row.label}
              className="flex items-baseline justify-between gap-4 px-3 py-2 text-xs"
            >
              <dt className="text-slate-400 shrink-0">{row.label}</dt>
              <dd className="text-slate-100 text-right font-medium break-words min-w-0">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
