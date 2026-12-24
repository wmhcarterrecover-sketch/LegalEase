import { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckSquare,
  Copy,
  Loader2,
  Printer,
  RotateCcw,
  Square,
} from 'lucide-react';
import type {
  PortfolioRecord,
  ProPerManual,
  ProPerQuestionnaireAnswers,
} from '../types/portfolio';

interface ProPerGuideProps {
  portfolio: PortfolioRecord;
  onUpdate: (updater: (prev: PortfolioRecord) => PortfolioRecord) => void;
  onSwitchToAttorneys: () => void;
}

const PROCEDURAL_STAGES = [
  'No citation, charge, or court case filed yet',
  'Citation or ticket issued — not yet heard',
  'Active criminal or civil case pending',
  'Pre-suit claim or administrative complaint stage',
  'Post-hearing, judgment, or appeal window',
] as const;

const PRIMARY_GOALS = [
  'Challenge legality and seek dismissal',
  'Reduce charges, penalties, or points',
  'Pursue civil remedies or accountability',
  'Obtain records and preserve my rights while deciding',
  'Protect my record (sealing / expungement)',
] as const;

const COURT_TYPES = [
  'Not sure yet',
  'Municipal or traffic court',
  'State trial / superior / county court',
  'Small claims court',
  'Federal court',
  'Administrative agency or oversight board',
] as const;

const EXPERIENCE_LEVELS = [
  'First time handling a legal matter',
  'Somewhat familiar with court procedures',
  'Comfortable researching rules and drafting filings',
] as const;

const WEEKLY_HOURS = [
  '1–3 hours per week',
  '4–8 hours per week',
  '8+ hours per week',
] as const;

function buildManualCopyText(portfolio: PortfolioRecord, manual: ProPerManual): string {
  const lines: string[] = [
    manual.manualTitle.toUpperCase(),
    `Matter: ${portfolio.title} (${portfolio.location} · ${portfolio.primaryLawArea})`,
    '',
    'IMMEDIATE 48-72 HOUR PRIORITY',
    manual.immediatePriority,
    '',
    'COMPLEXITY ASSESSMENT',
    manual.complexityAssessment,
    '',
    'JURISDICTION GUIDANCE',
    manual.jurisdictionGuidance,
  ];

  for (const ch of manual.chapters) {
    lines.push(
      '',
      `CHAPTER ${ch.number}: ${ch.title} (${ch.timeframe})`,
      `Objective: ${ch.objective}`,
      'Action Steps:',
      ...ch.steps.map((s) => `  - ${s}`),
      'Documents to Prepare:',
      ...ch.documentsToPrepare.map((d) => `  - ${d}`),
      'Pitfalls to Avoid:',
      ...ch.pitfallsToAvoid.map((p) => `  - ${p}`),
    );
  }

  if (manual.formsAndRequestsToLookup.length > 0) {
    lines.push(
      '',
      'FORMS & REQUESTS TO LOOK UP',
      ...manual.formsAndRequestsToLookup.map((f) => `- ${f.name}: ${f.purpose} (Find at: ${f.whereToFind})`),
    );
  }

  lines.push(
    '',
    'COURTROOM & PRO PER PRINCIPLES',
    ...manual.courtroomPrinciples.map((r, i) => `${i + 1}. ${r}`),
    '',
    'WHEN TO RE-EVALUATE HIRING A SPECIALIST',
    ...manual.counselTriggers.map((t) => `- ${t}`),
    '',
    'Note: General legal information only, not legal advice.',
  );

  return lines.join('\n');
}

export default function ProPerGuide({
  portfolio,
  onUpdate,
  onSwitchToAttorneys,
}: ProPerGuideProps) {
  const existing = portfolio.proPerAnswers;
  const [proceduralStage, setProceduralStage] = useState<string>(
    existing?.proceduralStage || PROCEDURAL_STAGES[0],
  );
  const [primaryGoal, setPrimaryGoal] = useState<string>(
    existing?.primaryGoal || PRIMARY_GOALS[0],
  );
  const [courtType, setCourtType] = useState<string>(existing?.courtType || COURT_TYPES[0]);
  const [upcomingDeadline, setUpcomingDeadline] = useState<string>(
    existing?.upcomingDeadline || '',
  );
  const [experienceLevel, setExperienceLevel] = useState<string>(
    existing?.experienceLevel || EXPERIENCE_LEVELS[0],
  );
  const [weeklyHours, setWeeklyHours] = useState<string>(
    existing?.weeklyHours || WEEKLY_HOURS[0],
  );
  const [evidenceReadiness, setEvidenceReadiness] = useState<string>(
    existing?.evidenceReadiness || '',
  );
  const [biggestQuestion, setBiggestQuestion] = useState<string>(
    existing?.biggestQuestion || '',
  );

  const [isEditingQuestionnaire, setIsEditingQuestionnaire] = useState<boolean>(
    !portfolio.proPerManual,
  );
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [copiedManual, setCopiedManual] = useState<boolean>(false);

  async function handleGenerateManual(e: React.FormEvent) {
    e.preventDefault();
    setIsGenerating(true);
    setErrorMessage('');

    const answers: ProPerQuestionnaireAnswers = {
      proceduralStage,
      primaryGoal,
      courtType,
      upcomingDeadline,
      experienceLevel,
      weeklyHours,
      evidenceReadiness: evidenceReadiness.trim(),
      biggestQuestion: biggestQuestion.trim(),
    };

    try {
      const response = await fetch('/api/proper/manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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
          },
          answers,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data?.error || 'Could not generate the Legal Ownership Manual.');
        return;
      }

      const manual: ProPerManual = {
        ...data,
        completedStepIds: [],
        generatedAt: new Date().toISOString(),
      };

      onUpdate((prev) => ({
        ...prev,
        proPerAnswers: answers,
        proPerManual: manual,
      }));
      setIsEditingQuestionnaire(false);
    } catch {
      setErrorMessage('Network error while generating your manual. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  }

  function toggleManualStep(stepKey: string) {
    onUpdate((prev) => {
      if (!prev.proPerManual) return prev;
      const current = prev.proPerManual.completedStepIds || [];
      const exists = current.includes(stepKey);
      return {
        ...prev,
        proPerManual: {
          ...prev.proPerManual,
          completedStepIds: exists
            ? current.filter((id) => id !== stepKey)
            : [...current, stepKey],
        },
      };
    });
  }

  async function handleCopyManual() {
    if (!portfolio.proPerManual) return;
    try {
      await navigator.clipboard.writeText(buildManualCopyText(portfolio, portfolio.proPerManual));
      setCopiedManual(true);
      window.setTimeout(() => setCopiedManual(false), 2400);
    } catch {
      setCopiedManual(false);
    }
  }

  const manual = portfolio.proPerManual;

  if (isEditingQuestionnaire || !manual) {
    return (
      <section className="space-y-6 pt-6 border-t border-[#E4E6E8]">
        <div className="space-y-2">
          <p className="text-xs text-[#525B66]">
            Self-representation intake · Pro per / Pro se
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#111827]">
            Pro Per Readiness Questionnaire
          </h2>
          <p className="text-sm text-[#525B66] max-w-2xl leading-relaxed">
            Not sure you want to hire a specialist yet? Answer these quick details so we can assemble a step-by-step Legal Ownership Manual tailored to your stage, deadline, and jurisdiction in <span className="font-medium text-[#111827]">{portfolio.location}</span>.
          </p>
        </div>

        <form
          onSubmit={handleGenerateManual}
          className="bg-white border border-[#E4E6E8] rounded-xl p-6 md:p-8 space-y-6"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label htmlFor="pp-stage" className="block text-sm font-semibold text-[#111827]">
                Where is your case right now?
              </label>
              <select
                id="pp-stage"
                value={proceduralStage}
                onChange={(e) => setProceduralStage(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#D4D8DD] bg-white text-sm text-[#111827]"
              >
                {PROCEDURAL_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pp-goal" className="block text-sm font-semibold text-[#111827]">
                What outcome matters most?
              </label>
              <select
                id="pp-goal"
                value={primaryGoal}
                onChange={(e) => setPrimaryGoal(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#D4D8DD] bg-white text-sm text-[#111827]"
              >
                {PRIMARY_GOALS.map((goal) => (
                  <option key={goal} value={goal}>
                    {goal}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pp-court" className="block text-sm font-semibold text-[#111827]">
                Court or forum (if known)
              </label>
              <select
                id="pp-court"
                value={courtType}
                onChange={(e) => setCourtType(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#D4D8DD] bg-white text-sm text-[#111827]"
              >
                {COURT_TYPES.map((court) => (
                  <option key={court} value={court}>
                    {court}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pp-deadline" className="block text-sm font-semibold text-[#111827]">
                Next court date or deadline <span className="font-normal text-[#525B66]">(optional)</span>
              </label>
              <input
                id="pp-deadline"
                type="date"
                value={upcomingDeadline}
                onChange={(e) => setUpcomingDeadline(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#D4D8DD] bg-white text-sm font-mono tabular-nums text-[#111827]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pp-exp" className="block text-sm font-semibold text-[#111827]">
                Comfort with legal procedures
              </label>
              <select
                id="pp-exp"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#D4D8DD] bg-white text-sm text-[#111827]"
              >
                {EXPERIENCE_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pp-time" className="block text-sm font-semibold text-[#111827]">
                Time you can dedicate each week
              </label>
              <select
                id="pp-time"
                value={weeklyHours}
                onChange={(e) => setWeeklyHours(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#D4D8DD] bg-white text-sm text-[#111827]"
              >
                {WEEKLY_HOURS.map((hrs) => (
                  <option key={hrs} value={hrs}>
                    {hrs}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pp-evidence" className="block text-sm font-semibold text-[#111827]">
              Paperwork and evidence you already have in hand
            </label>
            <input
              id="pp-evidence"
              type="text"
              placeholder="e.g., Copy of ticket, 2 phone videos, waiting on police report"
              value={evidenceReadiness}
              onChange={(e) => setEvidenceReadiness(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#D4D8DD] bg-white text-sm text-[#111827] placeholder:text-[#8A94A0]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pp-question" className="block text-sm font-semibold text-[#111827]">
              Biggest question or concern about handling this yourself <span className="font-normal text-[#525B66]">(optional)</span>
            </label>
            <textarea
              id="pp-question"
              rows={3}
              placeholder="e.g., How do I request body-cam footage before my court date, or what do I say at arraignment?"
              value={biggestQuestion}
              onChange={(e) => setBiggestQuestion(e.target.value)}
              className="w-full p-3.5 rounded-lg border border-[#D4D8DD] bg-white text-sm text-[#111827] placeholder:text-[#8A94A0]"
            />
          </div>

          {errorMessage && (
            <div role="alert" className="p-4 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800">
              {errorMessage}
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#E4E6E8]">
            {manual ? (
              <button
                type="button"
                onClick={() => setIsEditingQuestionnaire(false)}
                className="text-sm text-[#525B66] hover:text-[#111827] cursor-pointer"
              >
                Cancel and view current manual
              </button>
            ) : (
              <button
                type="button"
                onClick={onSwitchToAttorneys}
                className="text-sm text-[#162B4D] hover:underline cursor-pointer"
              >
                Prefer to see local specialists instead?
              </button>
            )}

            <button
              type="submit"
              disabled={isGenerating}
              className="h-11 px-6 rounded-lg bg-[#162B4D] text-white text-sm font-medium hover:bg-[#1E3A66] disabled:opacity-70 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Building manual...</span>
                </>
              ) : (
                <>
                  <span>Build My Legal Ownership Manual</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    );
  }

  const totalSteps = manual.chapters.reduce((sum, ch) => sum + ch.steps.length, 0);
  const doneSteps = (manual.completedStepIds || []).length;

  return (
    <section className="space-y-8 pt-6 border-t border-[#E4E6E8] print-container">
      {/* Manual Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs text-[#525B66] flex flex-wrap items-center gap-2">
            <span>Legal Ownership Manual (Pro Per)</span>
            <span aria-hidden="true">·</span>
            <span>{portfolio.location}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {doneSteps} of {totalSteps} steps completed
            </span>
          </p>
          <h2
            className="font-display text-2xl md:text-3xl font-semibold text-[#111827]"
            style={{ textWrap: 'balance' }}
          >
            {manual.manualTitle}
          </h2>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsEditingQuestionnaire(true)}
            className="h-9 px-3 rounded-lg border border-[#D4D8DD] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F7F5] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Update answers</span>
          </button>
          <button
            type="button"
            onClick={handleCopyManual}
            className="h-9 px-3 rounded-lg border border-[#D4D8DD] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F7F5] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {copiedManual ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedManual ? 'Copied manual' : 'Copy manual'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-3 rounded-lg border border-[#D4D8DD] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F7F5] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Priority & Complexity Overview */}
      <div className="bg-[#10203A] text-white rounded-xl p-6 space-y-2">
        <p className="text-xs font-medium text-slate-300">Immediate priority (next 48–72 hours)</p>
        <p className="text-base leading-relaxed text-white">{manual.immediatePriority}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-white border border-[#E4E6E8] rounded-xl p-6">
        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-[#111827]">Honest complexity assessment</h3>
          <p className="text-sm text-[#374151] leading-relaxed">{manual.complexityAssessment}</p>
        </div>
        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-[#111827]">Where to check local rules</h3>
          <p className="text-sm text-[#374151] leading-relaxed">{manual.jurisdictionGuidance}</p>
        </div>
      </div>

      {/* Step-by-Step Ownership Manual Chapters */}
      <div className="bg-white border border-[#E4E6E8] rounded-xl divide-y divide-[#E4E6E8]">
        {manual.chapters.map((chapter) => (
          <article key={chapter.id} className="p-6 md:p-7 space-y-5">
            <div className="space-y-1">
              <p className="text-xs text-[#525B66] flex flex-wrap items-center gap-2">
                <span className="font-mono tabular-nums">Chapter {chapter.number}</span>
                <span aria-hidden="true">·</span>
                <span>{chapter.timeframe}</span>
              </p>
              <h3 className="text-xl font-semibold text-[#111827]">{chapter.title}</h3>
              <p className="text-sm text-[#525B66] leading-relaxed">{chapter.objective}</p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#111827]">Action steps</p>
              <div className="divide-y divide-[#F0F2F4] border border-[#E4E6E8] rounded-lg">
                {chapter.steps.map((stepText, idx) => {
                  const key = `${chapter.id}_${idx}`;
                  const checked = (manual.completedStepIds || []).includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleManualStep(key)}
                      className="w-full px-4 py-3 flex items-start gap-3 text-left hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-[#162B4D] mt-0.5 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-[#8A94A0] mt-0.5 shrink-0" />
                      )}
                      <span
                        className={`text-sm leading-relaxed ${
                          checked ? 'line-through text-[#8A94A0]' : 'text-[#111827]'
                        }`}
                      >
                        {stepText}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#111827]">Documents to prepare</p>
                <ul className="space-y-1 text-sm text-[#374151]">
                  {chapter.documentsToPrepare.map((doc, i) => (
                    <li key={i} className="leading-relaxed">
                      — {doc}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#111827]">Common pitfalls to avoid</p>
                <ul className="space-y-1 text-sm text-[#525B66]">
                  {chapter.pitfallsToAvoid.map((pitfall, i) => (
                    <li key={i} className="leading-relaxed">
                      — {pitfall}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Forms and Requests Table */}
      {manual.formsAndRequestsToLookup.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-display text-xl font-semibold text-[#111827]">
            Forms &amp; Requests to Ask For
          </h3>
          <div className="bg-white border border-[#E4E6E8] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E6E8] text-xs font-semibold text-[#525B66]">
                    <th className="py-3 px-5">Filing or request</th>
                    <th className="py-3 px-5">Purpose</th>
                    <th className="py-3 px-5">Where to obtain</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F2F4] text-sm">
                  {manual.formsAndRequestsToLookup.map((item, i) => (
                    <tr key={i} className="align-top">
                      <td className="py-3.5 px-5 font-medium text-[#111827] min-w-[180px]">{item.name}</td>
                      <td className="py-3.5 px-5 text-[#374151] leading-relaxed">{item.purpose}</td>
                      <td className="py-3.5 px-5 text-[#525B66] leading-relaxed">{item.whereToFind}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Courtroom Principles + When to Call a Specialist */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E4E6E8] rounded-xl p-6 space-y-3">
          <h3 className="text-sm font-semibold text-[#111827]">Courtroom &amp; filing fundamentals</h3>
          <ul className="space-y-2 text-sm text-[#374151]">
            {manual.courtroomPrinciples.map((principle, i) => (
              <li key={i} className="leading-relaxed">
                <span className="font-mono text-xs text-[#525B66] mr-2 tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </span>
                {principle}
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-[#E4E6E8] rounded-xl p-6 space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#111827]">When to bring in a specialist</h3>
            <ul className="space-y-2 text-sm text-[#525B66]">
              {manual.counselTriggers.map((trigger, i) => (
                <li key={i} className="leading-relaxed">
                  — {trigger}
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-[#F0F2F4] no-print">
            <button
              type="button"
              onClick={onSwitchToAttorneys}
              className="text-sm font-medium text-[#162B4D] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>View specialized attorneys in {portfolio.location}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
