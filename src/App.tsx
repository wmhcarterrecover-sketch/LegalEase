import { useEffect, useMemo, useState } from 'react';
import { Download, Plus, Printer, Trash2 } from 'lucide-react';
import DetailIntake, { type IntakeSubmission } from './components/DetailIntake';
import NextStepsView from './components/NextStepsView';
import PortfolioWorkspace from './components/PortfolioWorkspace';
import PromptGate from './components/PromptGate';
import {
  buildConsultationBriefText,
  daysSinceDate,
  downloadTextFile,
  formatElapsedLabel,
  formatReadableDate,
  generateId,
  loadPortfolios,
  savePortfolios,
} from './lib/storage';
import type {
  AppStage,
  ChecklistItem,
  EvidenceRecord,
  LegalOption,
  PortfolioRecord,
  PortfolioTab,
  TimelineEvent,
} from './types/portfolio';

export default function App() {
  const [portfolios, setPortfolios] = useState<PortfolioRecord[]>(() => loadPortfolios());
  const [activePortfolioId, setActivePortfolioId] = useState<string | null>(null);
  const [stage, setStage] = useState<AppStage>('prompt');
  const [activeTab, setActiveTab] = useState<PortfolioTab>('overview');

  const [pendingDate, setPendingDate] = useState<string>('');
  const [pendingOverYear, setPendingOverYear] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analyzeError, setAnalyzeError] = useState<string>('');

  useEffect(() => {
    savePortfolios(portfolios);
  }, [portfolios]);

  const activePortfolio = useMemo(
    () => portfolios.find((p) => p.id === activePortfolioId) ?? null,
    [portfolios, activePortfolioId],
  );

  function updateActivePortfolio(updater: (prev: PortfolioRecord) => PortfolioRecord) {
    if (!activePortfolioId) return;
    setPortfolios((prevList) =>
      prevList.map((item) => {
        if (item.id !== activePortfolioId) return item;
        const updated = updater(item);
        return {
          ...updated,
          updatedAt: new Date().toISOString(),
        };
      }),
    );
  }

  function handleProceedWithDate(isoDate: string, isOverOneYear: boolean) {
    setPendingDate(isoDate);
    setPendingOverYear(isOverOneYear);
    setAnalyzeError('');
    setStage('intake');
  }

  function handleOpenPortfolio(portfolioId: string) {
    const found = portfolios.find((p) => p.id === portfolioId);
    if (!found) return;
    setActivePortfolioId(found.id);
    setActiveTab('overview');
    setStage(found.isCompleted ? 'next-steps' : 'portfolio');
  }

  function handleStartNewIntake() {
    setActivePortfolioId(null);
    setPendingDate('');
    setPendingOverYear(false);
    setAnalyzeError('');
    setStage('prompt');
  }

  function handleDeletePortfolio(portfolioId: string) {
    setPortfolios((prev) => prev.filter((p) => p.id !== portfolioId));
    if (activePortfolioId === portfolioId) {
      setActivePortfolioId(null);
      setStage('prompt');
    }
  }

  async function handleBuildPortfolio(intake: IntakeSubmission) {
    setIsAnalyzing(true);
    setAnalyzeError('');

    try {
      const response = await fetch('/api/portfolio/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(intake),
      });

      const data = await response.json();
      if (!response.ok) {
        setAnalyzeError(data?.error || 'Could not build your legal portfolio right now.');
        return;
      }

      const now = new Date().toISOString();
      const checklist: ChecklistItem[] = Array.isArray(data.preservationChecklist)
        ? data.preservationChecklist
            .filter((t: unknown): t is string => typeof t === 'string' && t.trim().length > 0)
            .map((text: string) => ({
              id: generateId('chk'),
              text: text.trim(),
              done: false,
            }))
        : [];

      const options: LegalOption[] = Array.isArray(data.options)
        ? data.options.map((o: Partial<LegalOption>, idx: number) => ({
            id: typeof o.id === 'string' && o.id.trim() ? o.id : `opt_${idx + 1}`,
            title: typeof o.title === 'string' ? o.title : 'Legal Option',
            category: typeof o.category === 'string' ? o.category : 'Option',
            urgency: typeof o.urgency === 'string' ? o.urgency : 'Verify locally',
            summary: typeof o.summary === 'string' ? o.summary : '',
            pros: Array.isArray(o.pros) ? o.pros.filter((p): p is string => typeof p === 'string') : [],
            considerations: Array.isArray(o.considerations)
              ? o.considerations.filter((c): c is string => typeof c === 'string')
              : [],
            firstStep: typeof o.firstStep === 'string' ? o.firstStep : '',
            bookmarked: false,
          }))
        : [];

      const timeline: TimelineEvent[] = Array.isArray(data.suggestedTimelineEvents)
        ? data.suggestedTimelineEvents.map((ev: Partial<TimelineEvent>) => ({
            id: generateId('tl'),
            date: typeof ev.date === 'string' && ev.date.trim() ? ev.date : intake.interactionDate,
            label: typeof ev.label === 'string' ? ev.label : 'Interaction event',
            detail: typeof ev.detail === 'string' ? ev.detail : '',
          }))
        : [
            {
              id: generateId('tl'),
              date: intake.interactionDate,
              label: intake.interactionType,
              detail: intake.narrative.slice(0, 220),
            },
          ];

      const evidence: EvidenceRecord[] = intake.evidenceFlags.map((flag) => ({
        id: generateId('ev'),
        title: flag,
        type: flag.toLowerCase().includes('video') || flag.toLowerCase().includes('photo') || flag.toLowerCase().includes('camera')
          ? 'Photo / Video'
          : flag.toLowerCase().includes('medical')
            ? 'Medical Record'
            : flag.toLowerCase().includes('witness')
              ? 'Witness Statement'
              : flag.toLowerCase().includes('text') || flag.toLowerCase().includes('email')
                ? 'Message / Email'
                : 'Document / Citation',
        date: intake.interactionDate,
        description: 'Flagged during initial intake.',
        status: flag.toLowerCase().includes('likely') ? 'Need to request' : 'Have it',
      }));

      const newRecord: PortfolioRecord = {
        id: generateId('case'),
        createdAt: now,
        updatedAt: now,
        title:
          typeof data.title === 'string' && data.title.trim()
            ? data.title.trim()
            : `${intake.interactionType} (${intake.location})`,
        interactionDate: intake.interactionDate,
        interactionType: intake.interactionType,
        location: intake.location,
        departmentOrOfficer: intake.departmentOrOfficer,
        reportOrCitationNumber: intake.reportOrCitationNumber,
        witnessNote: intake.witnessNote,
        evidenceFlags: intake.evidenceFlags,
        narrative: intake.narrative,
        executiveSummary:
          typeof data.executiveSummary === 'string' ? data.executiveSummary : intake.narrative.slice(0, 280),
        primaryLawArea:
          typeof data.primaryLawArea === 'string' && data.primaryLawArea.trim()
            ? data.primaryLawArea.trim()
            : 'Criminal Defense & Civil Rights',
        secondaryLawAreas: Array.isArray(data.secondaryLawAreas)
          ? data.secondaryLawAreas.filter((s: unknown): s is string => typeof s === 'string')
          : [],
        jurisdictionNote: typeof data.jurisdictionNote === 'string' ? data.jurisdictionNote : '',
        options,
        deadlinesToVerify: Array.isArray(data.deadlinesToVerify) ? data.deadlinesToVerify : [],
        checklist,
        timeline,
        evidence,
        isCompleted: false,
        intent: intake.initialIntent ?? null,
        attorneyResults: null,
        agencyResults: null,
        proPerAnswers: null,
        proPerManual: null,
        caseAssessment: null,
      };

      setPortfolios((prev) => [newRecord, ...prev]);
      setActivePortfolioId(newRecord.id);
      setActiveTab('overview');
      setStage('portfolio');
    } catch {
      setAnalyzeError('Network error while building your portfolio. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleFinishPortfolio() {
    if (!activePortfolio) return;
    updateActivePortfolio((prev) => ({
      ...prev,
      isCompleted: true,
    }));
    setStage('next-steps');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleDownloadSummary() {
    if (!activePortfolio) return;
    const text = buildConsultationBriefText(activePortfolio);
    const safeSlug = activePortfolio.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 40);
    downloadTextFile(`${safeSlug || 'casefolio-brief'}.txt`, text);
  }

  if (stage === 'prompt' || (stage !== 'intake' && !activePortfolio)) {
    return (
      <PromptGate
        savedPortfolios={portfolios}
        onProceedWithDate={handleProceedWithDate}
        onOpenPortfolio={handleOpenPortfolio}
      />
    );
  }

  if (stage === 'intake') {
    return (
      <DetailIntake
        interactionDate={pendingDate}
        isOverOneYear={pendingOverYear}
        isSubmitting={isAnalyzing}
        errorMessage={analyzeError}
        onBack={() => setStage('prompt')}
        onSubmit={handleBuildPortfolio}
      />
    );
  }

  const portfolio = activePortfolio!;
  const elapsedDays = daysSinceDate(portfolio.interactionDate);
  const doneChecklist = portfolio.checklist.filter((c) => c.done).length;

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111827] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E4E6E8]">
        <div className="w-full max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setStage('prompt')}
            className="font-display text-xl font-semibold tracking-tight text-[#111827] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Casefolio
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {(
              [
                { label: 'Portfolio', target: 'overview' as const, active: stage === 'portfolio' && activeTab === 'overview' },
                { label: 'Timeline', target: 'timeline' as const, active: stage === 'portfolio' && activeTab === 'timeline' },
                { label: 'Evidence', target: 'evidence' as const, active: stage === 'portfolio' && activeTab === 'evidence' },
              ]
            ).map((navItem) => (
              <button
                key={navItem.label}
                type="button"
                onClick={() => {
                  setStage('portfolio');
                  setActiveTab(navItem.target);
                }}
                className={`h-16 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  navItem.active
                    ? 'border-[#162B4D] text-[#111827]'
                    : 'border-transparent text-[#525B66] hover:text-[#111827]'
                }`}
              >
                {navItem.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setStage('next-steps')}
              className={`h-16 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                stage === 'next-steps'
                  ? 'border-[#162B4D] text-[#111827]'
                  : 'border-transparent text-[#525B66] hover:text-[#111827]'
              }`}
            >
              Next Steps
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            {stage === 'portfolio' ? (
              <button
                type="button"
                onClick={handleFinishPortfolio}
                className="h-9 px-4 rounded-lg bg-[#162B4D] text-white text-xs font-medium hover:bg-[#1E3A66] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Finish Portfolio
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDownloadSummary}
                className="h-9 px-4 rounded-lg bg-[#162B4D] text-white text-xs font-medium hover:bg-[#1E3A66] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Brief</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Tab Navigation */}
      <div className="md:hidden bg-white border-b border-[#E4E6E8] px-4 py-2 flex items-center gap-1 overflow-x-auto no-print">
        {(
          [
            { label: 'Portfolio', onClick: () => { setStage('portfolio'); setActiveTab('overview'); }, active: stage === 'portfolio' && activeTab === 'overview' },
            { label: 'Timeline', onClick: () => { setStage('portfolio'); setActiveTab('timeline'); }, active: stage === 'portfolio' && activeTab === 'timeline' },
            { label: 'Evidence', onClick: () => { setStage('portfolio'); setActiveTab('evidence'); }, active: stage === 'portfolio' && activeTab === 'evidence' },
            { label: 'Next Steps', onClick: () => setStage('next-steps'), active: stage === 'next-steps' },
          ]
        ).map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              item.active ? 'bg-[#162B4D] text-white' : 'text-[#525B66]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Main Workspace Container */}
      <div className="flex-1 w-full max-w-[1360px] mx-auto px-6 py-8 md:py-10 flex flex-col lg:flex-row gap-8 lg:gap-10">
        {/* Contextual Dossier Sidebar */}
        <aside className="w-full lg:w-[260px] shrink-0 space-y-6">
          <div className="bg-white border border-[#E4E6E8] rounded-xl p-5 space-y-4">
            <div>
              <p className="text-xs font-semibold text-[#525B66] mb-1">Active dossier</p>
              <p className="text-sm font-semibold text-[#111827] leading-snug">{portfolio.title}</p>
            </div>

            <dl className="space-y-2.5 text-xs border-t border-[#F0F2F4] pt-4">
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B66]">Interaction</dt>
                <dd className="font-mono tabular-nums text-[#111827] text-right">
                  {formatReadableDate(portfolio.interactionDate)}
                </dd>
              </div>
              {elapsedDays !== null && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#525B66]">Elapsed</dt>
                  <dd className="tabular-nums text-[#111827] text-right">{formatElapsedLabel(elapsedDays)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B66]">Location</dt>
                <dd className="text-[#111827] text-right truncate">{portfolio.location}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B66]">Options mapped</dt>
                <dd className="font-mono tabular-nums text-[#111827]">{portfolio.options.length}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B66]">Timeline events</dt>
                <dd className="font-mono tabular-nums text-[#111827]">{portfolio.timeline.length}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B66]">Evidence items</dt>
                <dd className="font-mono tabular-nums text-[#111827]">{portfolio.evidence.length}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#525B66]">Checklist</dt>
                <dd className="font-mono tabular-nums text-[#111827]">
                  {doneChecklist}/{portfolio.checklist.length}
                </dd>
              </div>
              {portfolio.caseAssessment && (
                <>
                  <div className="flex justify-between gap-2 pt-2 border-t border-[#F0F2F4]">
                    <dt className="text-[#525B66]">Win-ability</dt>
                    <dd className="font-mono tabular-nums font-semibold text-emerald-700">
                      {portfolio.caseAssessment.winAbilityScore}/10
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#525B66]">Loss-ability</dt>
                    <dd className="font-mono tabular-nums font-semibold text-amber-700">
                      {portfolio.caseAssessment.lossAbilityScore}/10
                    </dd>
                  </div>
                </>
              )}
            </dl>

            <div className="border-t border-[#F0F2F4] pt-4 space-y-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full h-9 px-3 rounded-lg border border-[#D4D8DD] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F7F5] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print portfolio</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSummary}
                className="w-full h-9 px-3 rounded-lg border border-[#D4D8DD] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F7F5] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download summary</span>
              </button>
              <button
                type="button"
                onClick={handleStartNewIntake}
                className="w-full h-9 px-3 rounded-lg text-xs font-medium text-[#162B4D] hover:bg-[#F0F4F9] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New interaction intake</span>
              </button>
            </div>
          </div>

          {portfolios.length > 1 && (
            <div className="bg-white border border-[#E4E6E8] rounded-xl p-5 space-y-3">
              <p className="text-xs font-semibold text-[#525B66]">Saved portfolios</p>
              <div className="divide-y divide-[#F0F2F4]">
                {portfolios.map((item) => (
                  <div key={item.id} className="py-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenPortfolio(item.id)}
                      className={`text-left text-xs truncate cursor-pointer ${
                        item.id === portfolio.id
                          ? 'font-semibold text-[#162B4D]'
                          : 'text-[#525B66] hover:text-[#111827]'
                      }`}
                    >
                      {item.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePortfolio(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="text-[#8A94A0] hover:text-red-700 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-[#525B66] leading-relaxed px-1">
            Saved locally on this device. General information only — not legal advice.
          </p>
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 min-w-0">
          {stage === 'portfolio' ? (
            <PortfolioWorkspace
              portfolio={portfolio}
              activeTab={activeTab}
              onUpdate={updateActivePortfolio}
              onFinishPortfolio={handleFinishPortfolio}
            />
          ) : (
            <NextStepsView
              portfolio={portfolio}
              onUpdate={updateActivePortfolio}
              onReturnToPortfolio={() => {
                setStage('portfolio');
                setActiveTab('overview');
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
