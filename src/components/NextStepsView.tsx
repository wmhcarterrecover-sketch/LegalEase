import { useEffect, useState } from 'react';
import {
  Archive,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  FileSearch,
  Loader2,
  Phone,
  Printer,
  Scale,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { buildConsultationBriefText, formatReadableDate } from '../lib/storage';
import CaseAssessmentPanel from './CaseAssessmentPanel';
import ProPerGuide from './ProPerGuide';
import {
  ATTORNEY_FILTERS,
  type CaseAssessment,
  type DirectoryResponse,
  type PortfolioRecord,
  type UserIntent,
} from '../types/portfolio';

interface NextStepsViewProps {
  portfolio: PortfolioRecord;
  onUpdate: (updater: (prev: PortfolioRecord) => PortfolioRecord) => void;
  onReturnToPortfolio: () => void;
}

const INTENT_CHOICES: Array<{
  id: UserIntent;
  title: string;
  description: string;
  icon: typeof Scale;
}> = [
  {
    id: 'fight',
    title: 'I intend to fight it with a specialist',
    description:
      'Contest a charge or citation, challenge a search or arrest, or pursue a legal claim. Get a curated list of local attorneys specializing in this type of law.',
    icon: Scale,
  },
  {
    id: 'pro-per',
    title: 'Not sure — guide me pro per',
    description:
      'Unsure about hiring a specialist? Complete a short questionnaire to generate a step-by-step Legal Ownership Manual for representing yourself.',
    icon: BookOpen,
  },
  {
    id: 'complaint',
    title: 'File a complaint or request records',
    description:
      'Submit an internal affairs or civilian oversight complaint, request footage/reports, or pursue formal mediation.',
    icon: FileSearch,
  },
  {
    id: 'record',
    title: 'Keep it on record and monitor',
    description:
      'Preserve this completed portfolio safely on your device in case further contact or escalation happens.',
    icon: ShieldCheck,
  },
  {
    id: 'close',
    title: 'Take no further action',
    description:
      'Archive this completed portfolio for personal closure and future reference.',
    icon: Archive,
  },
];

export default function NextStepsView({
  portfolio,
  onUpdate,
  onReturnToPortfolio,
}: NextStepsViewProps) {
  const [searchLocation, setSearchLocation] = useState<string>(portfolio.location);
  const [searchSpecialty, setSearchSpecialty] = useState<string>(portfolio.primaryLawArea);
  const [activeFilter, setActiveFilter] = useState<string>(ATTORNEY_FILTERS[0]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string>('');
  const [isAssessing, setIsAssessing] = useState<boolean>(false);
  const [assessError, setAssessError] = useState<string>('');
  const [copiedBrief, setCopiedBrief] = useState<boolean>(false);

  async function runCaseAssessment(targetIntent?: UserIntent | 'undecided' | null) {
    const intentToUse = targetIntent ?? portfolio.intent ?? 'undecided';
    setIsAssessing(true);
    setAssessError('');

    try {
      const response = await fetch('/api/portfolio/assess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intent: intentToUse,
          portfolio: {
            title: portfolio.title,
            interactionDate: portfolio.interactionDate,
            interactionType: portfolio.interactionType,
            location: portfolio.location,
            primaryLawArea: portfolio.primaryLawArea,
            executiveSummary: portfolio.executiveSummary,
            narrative: portfolio.narrative,
            departmentOrOfficer: portfolio.departmentOrOfficer,
            reportOrCitationNumber: portfolio.reportOrCitationNumber,
            evidenceCount: portfolio.evidence.length,
            evidenceSummary: portfolio.evidence.map((e) => `${e.title} (${e.status})`),
            timelineCount: portfolio.timeline.length,
          },
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setAssessError(data?.error || 'Could not evaluate case strength right now.');
        return;
      }

      const assessment: CaseAssessment = {
        ...data,
        evaluatedIntent: intentToUse,
        generatedAt: new Date().toISOString(),
      };

      onUpdate((prev) => ({
        ...prev,
        caseAssessment: assessment,
      }));
    } catch {
      setAssessError('Network error while scoring your case. Please try again.');
    } finally {
      setIsAssessing(false);
    }
  }

  async function runDirectorySearch(
    mode: 'attorneys' | 'agencies',
    overrides?: { location?: string; specialty?: string; filter?: string },
  ) {
    const loc = (overrides?.location ?? searchLocation).trim();
    const spec = (overrides?.specialty ?? searchSpecialty).trim();
    const filter = overrides?.filter ?? activeFilter;

    if (!loc || !spec) {
      setSearchError('Enter both a location and the type of law to search.');
      return;
    }

    setIsLoading(true);
    setSearchError('');

    try {
      const response = await fetch('/api/attorneys/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          location: loc,
          lawArea: spec,
          summary: `${portfolio.interactionType}. ${portfolio.executiveSummary}`,
          filterPreference:
            mode === 'attorneys' && filter !== 'All specialists' ? filter : '',
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setSearchError(data?.error || 'Could not retrieve directory results right now.');
        return;
      }

      const payload: DirectoryResponse = {
        ...data,
        fetchedAt: new Date().toISOString(),
      };

      onUpdate((prev) => ({
        ...prev,
        isCompleted: true,
        attorneyResults: mode === 'attorneys' ? payload : prev.attorneyResults,
        agencyResults: mode === 'agencies' ? payload : prev.agencyResults,
      }));
    } catch {
      setSearchError('Network error while searching. Please check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  }

  function handleSelectIntent(nextIntent: UserIntent) {
    onUpdate((prev) => ({
      ...prev,
      isCompleted: true,
      intent: nextIntent,
    }));

    setSearchError('');

    if (!portfolio.caseAssessment || portfolio.caseAssessment.evaluatedIntent !== nextIntent) {
      void runCaseAssessment(nextIntent);
    }

    if (nextIntent === 'fight' && !portfolio.attorneyResults) {
      void runDirectorySearch('attorneys', {
        location: searchLocation,
        specialty: searchSpecialty,
        filter: activeFilter,
      });
    } else if (nextIntent === 'complaint' && !portfolio.agencyResults) {
      void runDirectorySearch('agencies', {
        location: searchLocation,
        specialty: searchSpecialty,
      });
    }
  }

  useEffect(() => {
    if (!portfolio.caseAssessment && !isAssessing) {
      void runCaseAssessment(portfolio.intent ?? 'undecided');
    }
    if (portfolio.intent === 'fight' && !portfolio.attorneyResults && !isLoading) {
      void runDirectorySearch('attorneys', {
        location: portfolio.location,
        specialty: portfolio.primaryLawArea,
        filter: activeFilter,
      });
    } else if (portfolio.intent === 'complaint' && !portfolio.agencyResults && !isLoading) {
      void runDirectorySearch('agencies', {
        location: portfolio.location,
        specialty: portfolio.primaryLawArea,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portfolio.id]);

  async function handleCopyBrief() {
    const text = buildConsultationBriefText(portfolio);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedBrief(true);
      window.setTimeout(() => setCopiedBrief(false), 2400);
    } catch {
      setCopiedBrief(false);
    }
  }

  const activeResults =
    portfolio.intent === 'fight'
      ? portfolio.attorneyResults
      : portfolio.intent === 'complaint'
        ? portfolio.agencyResults
        : null;

  return (
    <div className="space-y-10">
      {/* The Decision Question */}
      <section className="space-y-6">
        <div className="space-y-2">
          <p className="text-xs text-[#525B66] flex flex-wrap items-center gap-2">
            <span>Portfolio complete</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{formatReadableDate(portfolio.interactionDate)}</span>
            <span aria-hidden="true">·</span>
            <span>{portfolio.location}</span>
          </p>
          <h1
            className="font-display text-[clamp(2rem,3.4vw,2.85rem)] leading-[1.1] tracking-[-0.02em] font-semibold text-[#111827]"
            style={{ textWrap: 'balance' }}
          >
            What were you intending to do about this interaction?
          </h1>
          <p className="text-sm md:text-base text-[#525B66] max-w-2xl leading-relaxed">
            Your documented portfolio is ready. Choose your intended path below — if you plan to fight it, we will search for attorneys in <span className="text-[#111827] font-medium">{portfolio.location}</span> who specialize in <span className="text-[#111827] font-medium">{portfolio.primaryLawArea}</span>.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {INTENT_CHOICES.map((choice) => {
            const Icon = choice.icon;
            const selected = portfolio.intent === choice.id;
            return (
              <button
                key={choice.id}
                type="button"
                onClick={() => handleSelectIntent(choice.id)}
                className={`text-left p-5 md:p-6 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                  selected
                    ? 'bg-[#162B4D] text-white border-[#162B4D]'
                    : 'bg-white text-[#111827] border-[#E4E6E8] hover:border-[#162B4D]/50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 shrink-0 ${selected ? 'text-slate-200' : 'text-[#162B4D]'}`} />
                  <span className="text-base font-semibold">{choice.title}</span>
                </div>
                <p className={`text-sm leading-relaxed ${selected ? 'text-slate-200' : 'text-[#525B66]'}`}>
                  {choice.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Win-Ability / Loss-Ability (1-10) + Hot Points & Cold Parts */}
      <CaseAssessmentPanel
        assessment={portfolio.caseAssessment}
        isLoading={isAssessing}
        errorMessage={assessError}
        intentLabel={
          INTENT_CHOICES.find((c) => c.id === portfolio.intent)?.title || 'Reviewing options'
        }
        onRefresh={() => void runCaseAssessment(portfolio.intent ?? 'undecided')}
      />

      {/* Specialized Attorney Search (Fight) OR Agencies Search (Complaint) */}
      {(portfolio.intent === 'fight' || portfolio.intent === 'complaint') && (
        <section className="space-y-6 pt-2 border-t border-[#E4E6E8]">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-6">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-semibold text-[#111827]">
                {portfolio.intent === 'fight'
                  ? 'Specialized Attorneys Near You'
                  : 'Oversight Offices & Records Portals'}
              </h2>
              <p className="text-sm text-[#525B66]">
                {portfolio.intent === 'fight'
                  ? 'Live web-grounded results for licensed firms focusing on your type of matter. Verify bar standing directly before hiring.'
                  : 'Public agencies, complaint boards, and records offices relevant to your location.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyBrief}
                className="h-9 px-3.5 rounded-lg border border-[#D4D8DD] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F7F5] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {copiedBrief ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedBrief ? 'Copied brief' : 'Copy brief for intake'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="h-9 px-3.5 rounded-lg border border-[#D4D8DD] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F7F5] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print brief</span>
              </button>
            </div>
          </div>

          {/* Search Refinement Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runDirectorySearch(portfolio.intent === 'complaint' ? 'agencies' : 'attorneys');
            }}
            className="bg-white border border-[#E4E6E8] rounded-xl p-5 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
              <div className="md:col-span-5 space-y-1">
                <label htmlFor="dir-location" className="text-xs font-medium text-[#525B66]">
                  City, state, or ZIP code
                </label>
                <input
                  id="dir-location"
                  type="text"
                  value={searchLocation}
                  onChange={(e) => setSearchLocation(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4D8DD] text-sm"
                />
              </div>
              <div className="md:col-span-5 space-y-1">
                <label htmlFor="dir-specialty" className="text-xs font-medium text-[#525B66]">
                  Type of law / specialty
                </label>
                <input
                  id="dir-specialty"
                  type="text"
                  value={searchSpecialty}
                  onChange={(e) => setSearchSpecialty(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4D8DD] text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-10 px-4 rounded-lg bg-[#162B4D] text-white text-sm font-medium hover:bg-[#1E3A66] disabled:opacity-70 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                  <span>Search</span>
                </button>
              </div>
            </div>

            {portfolio.intent === 'fight' && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {ATTORNEY_FILTERS.map((filter) => {
                  const selected = activeFilter === filter;
                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => {
                        setActiveFilter(filter);
                        void runDirectorySearch('attorneys', { filter });
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selected
                          ? 'bg-[#162B4D] text-white border-[#162B4D]'
                          : 'bg-[#F7F7F5] text-[#525B66] border-[#E4E6E8] hover:text-[#111827]'
                      }`}
                    >
                      {filter}
                    </button>
                  );
                })}
              </div>
            )}
          </form>

          {searchError && (
            <div role="alert" className="p-4 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800">
              {searchError}
            </div>
          )}

          {isLoading && (
            <div className="bg-white border border-[#E4E6E8] rounded-xl p-8 flex items-center gap-3 text-sm text-[#525B66]">
              <Loader2 className="w-4 h-4 animate-spin text-[#162B4D] shrink-0" />
              <span>
                Searching verified {portfolio.intent === 'fight' ? 'attorneys' : 'offices'} in {searchLocation} specializing in {searchSpecialty}...
              </span>
            </div>
          )}

          {!isLoading && activeResults && (
            <div className="space-y-6">
              {activeResults.summaryNote && (
                <p className="text-sm text-[#374151] leading-relaxed max-w-3xl">
                  {activeResults.summaryNote}
                </p>
              )}

              {activeResults.items.length > 0 ? (
                <div className="bg-white border border-[#E4E6E8] rounded-xl divide-y divide-[#E4E6E8]">
                  {activeResults.items.map((item, idx) => (
                    <article key={`${item.name}-${idx}`} className="p-6 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <h3 className="text-lg font-semibold text-[#111827]">{item.name}</h3>
                          <p className="text-xs text-[#525B66] flex flex-wrap items-center gap-2">
                            {item.attorneyOrDivision && (
                              <>
                                <span className="text-[#111827] font-medium">{item.attorneyOrDivision}</span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span>{item.specialty}</span>
                            {item.location && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.location}</span>
                              </>
                            )}
                          </p>
                        </div>

                        {item.feeOrAccessNote && (
                          <span className="text-xs font-medium text-[#162B4D] shrink-0">
                            {item.feeOrAccessNote}
                          </span>
                        )}
                      </div>

                      {item.whyRelevant && (
                        <p className="text-sm text-[#374151] leading-relaxed">{item.whyRelevant}</p>
                      )}

                      {(item.phone || item.website) && (
                        <div className="pt-2 flex flex-wrap items-center gap-5 text-sm">
                          {item.phone && (
                            <a
                              href={`tel:${item.phone.replace(/[^\d+]/g, '')}`}
                              className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-[#111827] hover:text-[#162B4D]"
                            >
                              <Phone className="w-3.5 h-3.5 text-[#525B66]" />
                              <span>{item.phone}</span>
                            </a>
                          )}
                          {item.website && (
                            <a
                              href={item.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#162B4D] hover:underline"
                            >
                              <span>Visit website</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                activeResults.rawFallbackText && (
                  <div className="bg-white border border-[#E4E6E8] rounded-xl p-6 text-sm text-[#374151] whitespace-pre-wrap leading-relaxed">
                    {activeResults.rawFallbackText}
                  </div>
                )
              )}

              {activeResults.questionsToAsk.length > 0 && (
                <div className="bg-white border border-[#E4E6E8] rounded-xl p-6 space-y-3">
                  <h3 className="text-sm font-semibold text-[#111827]">
                    Questions to ask on your first call
                  </h3>
                  <ul className="space-y-2 text-sm text-[#374151]">
                    {activeResults.questionsToAsk.map((q, i) => (
                      <li key={i} className="leading-relaxed">
                        <span className="font-mono text-xs text-[#525B66] mr-2 tabular-nums">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        {q}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {activeResults.sources.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold text-[#525B66]">Verified web sources</p>
                  <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
                    {activeResults.sources.slice(0, 8).map((source) => (
                      <li key={source.url}>
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#162B4D] hover:underline"
                        >
                          <span className="truncate max-w-[260px]">{source.title || source.url}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {portfolio.intent === 'fight' && (
                <div className="no-print bg-[#F0F4F9] border border-[#D4D8DD] rounded-xl p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-[#111827]">
                      Not sure if you want to hire a specialist?
                    </h3>
                    <p className="text-sm text-[#525B66]">
                      Answer a brief questionnaire and we will build a step-by-step Legal Ownership Manual for fighting your case pro per.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectIntent('pro-per')}
                    className="h-10 px-4 rounded-lg bg-[#162B4D] text-white text-sm font-medium hover:bg-[#1E3A66] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Start pro per questionnaire</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Pro Per Questionnaire & Legal Ownership Manual */}
      {portfolio.intent === 'pro-per' && (
        <ProPerGuide
          portfolio={portfolio}
          onUpdate={onUpdate}
          onSwitchToAttorneys={() => handleSelectIntent('fight')}
        />
      )}

      {/* Quiet Record / Archive Confirmation */}
      {(portfolio.intent === 'record' || portfolio.intent === 'close') && (
        <section className="bg-white border border-[#E4E6E8] rounded-xl p-6 md:p-8 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#111827]">
            {portfolio.intent === 'record'
              ? 'Your portfolio is preserved on this device'
              : 'Portfolio archived for your records'}
          </h2>
          <p className="text-sm text-[#525B66] leading-relaxed max-w-2xl">
            {portfolio.intent === 'record'
              ? 'Everything you documented remains saved locally in your browser. If the situation changes later, reopen this dossier and switch to “I intend to fight it” to search specialized attorneys in your area.'
              : 'You have documented the full interaction and closed it out without further action. You can still print or copy a summary for safekeeping.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={handleCopyBrief}
              className="h-10 px-4 rounded-lg bg-[#162B4D] text-white text-sm font-medium hover:bg-[#1E3A66] transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              {copiedBrief ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedBrief ? 'Copied summary' : 'Copy portfolio summary'}</span>
            </button>
            <button
              type="button"
              onClick={onReturnToPortfolio}
              className="h-10 px-4 rounded-lg border border-[#D4D8DD] text-sm font-medium text-[#111827] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
            >
              Return to portfolio
            </button>
          </div>
        </section>
      )}

      <p className="text-xs text-[#525B66] leading-relaxed max-w-3xl">
        Disclaimer: Casefolio provides general legal information and public directory lookups, not legal advice. Attorney listings are gathered from public web sources and do not constitute an endorsement — confirm licensing, specialization, fee agreements, and filing deadlines directly with counsel.
      </p>
    </div>
  );
}
