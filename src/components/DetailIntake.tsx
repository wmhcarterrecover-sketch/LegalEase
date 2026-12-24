import { useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import { daysSinceDate, formatElapsedLabel, formatReadableDate } from '../lib/storage';
import { EVIDENCE_FLAGS, INTERACTION_TYPES, type UserIntent } from '../types/portfolio';

export interface IntakeSubmission {
  interactionDate: string;
  interactionType: string;
  location: string;
  narrative: string;
  departmentOrOfficer: string;
  reportOrCitationNumber: string;
  evidenceFlags: string[];
  witnessNote: string;
  initialIntent: UserIntent | null;
}

interface DetailIntakeProps {
  interactionDate: string;
  isOverOneYear: boolean;
  isSubmitting: boolean;
  errorMessage: string;
  onBack: () => void;
  onSubmit: (data: IntakeSubmission) => void;
}

export default function DetailIntake({
  interactionDate,
  isOverOneYear,
  isSubmitting,
  errorMessage,
  onBack,
  onSubmit,
}: DetailIntakeProps) {
  const [interactionType, setInteractionType] = useState<string>(INTERACTION_TYPES[0]);
  const [location, setLocation] = useState<string>('');
  const [narrative, setNarrative] = useState<string>('');
  const [departmentOrOfficer, setDepartmentOrOfficer] = useState<string>('');
  const [reportOrCitationNumber, setReportOrCitationNumber] = useState<string>('');
  const [evidenceFlags, setEvidenceFlags] = useState<string[]>([]);
  const [witnessNote, setWitnessNote] = useState<string>('');
  const [initialIntent, setInitialIntent] = useState<UserIntent | null>(null);
  const [localError, setLocalError] = useState<string>('');

  const elapsed = daysSinceDate(interactionDate);

  function toggleEvidence(flag: string) {
    setEvidenceFlags((prev) =>
      prev.includes(flag) ? prev.filter((item) => item !== flag) : [...prev, flag],
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!location.trim()) {
      setLocalError('Enter the city and state where this occurred so options and attorneys match your area.');
      return;
    }
    if (narrative.trim().length < 20) {
      setLocalError('Share a bit more detail about what happened (at least a couple of sentences).');
      return;
    }
    setLocalError('');
    onSubmit({
      interactionDate,
      interactionType,
      location: location.trim(),
      narrative: narrative.trim(),
      departmentOrOfficer: departmentOrOfficer.trim(),
      reportOrCitationNumber: reportOrCitationNumber.trim(),
      evidenceFlags,
      witnessNote: witnessNote.trim(),
      initialIntent,
    });
  }

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111827] flex flex-col">
      <header className="bg-white border-b border-[#E4E6E8]">
        <div className="w-full max-w-[1080px] mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-xl font-semibold tracking-tight text-[#111827] whitespace-nowrap shrink-0">
            Casefolio
          </span>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm text-[#525B66] hover:text-[#111827] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Change date</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[920px] mx-auto px-6 md:px-10 py-10 md:py-14">
        <div className="space-y-2 mb-8">
          <p className="text-xs text-[#525B66] flex flex-wrap items-center gap-2">
            <span className="font-mono tabular-nums text-[#111827]">{formatReadableDate(interactionDate)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatElapsedLabel(elapsed)}</span>
            <span aria-hidden="true">·</span>
            <span className={isOverOneYear ? 'text-amber-700 font-medium' : 'text-emerald-700 font-medium'}>
              {isOverOneYear ? 'Over 12 months ago' : 'Within the past year'}
            </span>
          </p>
          <h1
            className="font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.1] tracking-[-0.02em] font-semibold text-[#111827]"
            style={{ textWrap: 'balance' }}
          >
            Tell us exactly what happened, in detail.
          </h1>
          <p className="text-sm md:text-base text-[#525B66] max-w-2xl leading-relaxed">
            Stick strictly to what you saw, heard, and were told. From your account, we will build a structured legal portfolio outlining every realistic option, key deadlines to verify, and a checklist to protect your record.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white border border-[#E4E6E8] rounded-xl p-6 md:p-8 space-y-8">
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-[#111827]">
              1. Type of interaction
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {INTERACTION_TYPES.map((type) => {
                const selected = interactionType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setInteractionType(type)}
                    className={`px-3.5 py-2.5 text-left text-sm rounded-lg border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#162B4D] text-white border-[#162B4D] font-medium'
                        : 'bg-[#F7F7F5] text-[#111827] border-[#E4E6E8] hover:border-[#162B4D]/40'
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#E4E6E8] pt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label htmlFor="intake-location" className="block text-sm font-semibold text-[#111827]">
                2. City and state <span className="text-red-700">*</span>
              </label>
              <input
                id="intake-location"
                type="text"
                placeholder="e.g., Austin, TX or Chicago, IL"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#D4D8DD] bg-white text-sm text-[#111827] placeholder:text-[#8A94A0]"
              />
              <p className="text-xs text-[#525B66]">
                Used to frame local context and search specialized attorneys in your area.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="intake-agency" className="block text-sm font-semibold text-[#111827]">
                Agency, officer name, or badge <span className="font-normal text-[#525B66]">(optional)</span>
              </label>
              <input
                id="intake-agency"
                type="text"
                placeholder="e.g., Metro PD, Officer Vance #412"
                value={departmentOrOfficer}
                onChange={(e) => setDepartmentOrOfficer(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#D4D8DD] bg-white text-sm text-[#111827] placeholder:text-[#8A94A0]"
              />
            </div>
          </div>

          <div className="border-t border-[#E4E6E8] pt-6 space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label htmlFor="intake-narrative" className="block text-sm font-semibold text-[#111827]">
                3. Exact sequence of events <span className="text-red-700">*</span>
              </label>
              <span className="text-xs font-mono tabular-nums text-[#525B66]">
                {narrative.trim().length} characters
              </span>
            </div>
            <p className="text-xs text-[#525B66] leading-relaxed">
              Include where you were, who approached first, what reason they gave, whether you were searched or questioned, exact quotes you remember, any force or threats, and how it ended.
            </p>
            <textarea
              id="intake-narrative"
              rows={8}
              placeholder="Start from just before the interaction began and walk through what happened step by step..."
              value={narrative}
              onChange={(e) => setNarrative(e.target.value)}
              className="w-full p-4 rounded-lg border border-[#D4D8DD] bg-white text-sm text-[#111827] leading-relaxed placeholder:text-[#8A94A0]"
            />
          </div>

          <div className="border-t border-[#E4E6E8] pt-6 space-y-4">
            <p className="text-sm font-semibold text-[#111827]">
              4. Evidence or records that may exist <span className="font-normal text-[#525B66]">(select any)</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {EVIDENCE_FLAGS.map((flag) => {
                const checked = evidenceFlags.includes(flag);
                return (
                  <label
                    key={flag}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg border text-sm cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[#F0F4F9] border-[#162B4D]/40 text-[#111827] font-medium'
                        : 'bg-white border-[#E4E6E8] text-[#525B66] hover:border-[#D4D8DD]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleEvidence(flag)}
                      className="w-4 h-4 accent-[#162B4D]"
                    />
                    <span>{flag}</span>
                  </label>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
              <div className="space-y-1.5">
                <label htmlFor="intake-report" className="block text-sm font-medium text-[#111827]">
                  Report, ticket, or case number <span className="font-normal text-[#525B66]">(optional)</span>
                </label>
                <input
                  id="intake-report"
                  type="text"
                  placeholder="e.g., Citation #26-04192"
                  value={reportOrCitationNumber}
                  onChange={(e) => setReportOrCitationNumber(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#D4D8DD] bg-white text-sm font-mono text-[#111827] placeholder:text-[#8A94A0] placeholder:font-sans"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="intake-witness" className="block text-sm font-medium text-[#111827]">
                  Witnesses or nearby cameras <span className="font-normal text-[#525B66]">(optional)</span>
                </label>
                <input
                  id="intake-witness"
                  type="text"
                  placeholder="e.g., Friend in passenger seat, corner store camera"
                  value={witnessNote}
                  onChange={(e) => setWitnessNote(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#D4D8DD] bg-white text-sm text-[#111827] placeholder:text-[#8A94A0]"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[#E4E6E8] pt-6 space-y-3">
            <p className="text-sm font-semibold text-[#111827]">
              5. Right now, are you intending to fight this? <span className="font-normal text-[#525B66]">(optional)</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  { id: 'fight' as const, label: 'Yes — I intend to fight it with a specialist' },
                  { id: 'pro-per' as const, label: 'Unsure — may handle it pro per' },
                  { id: 'complaint' as const, label: 'File a complaint or request records' },
                  { id: 'record' as const, label: 'Just documenting it for now' },
                ]
              ).map((option) => {
                const selected = initialIntent === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setInitialIntent(selected ? null : option.id)}
                    className={`px-3.5 py-2.5 text-left text-sm rounded-lg border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#162B4D] text-white border-[#162B4D] font-medium'
                        : 'bg-[#F7F7F5] text-[#111827] border-[#E4E6E8] hover:border-[#162B4D]/40'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {(localError || errorMessage) && (
            <div
              role="alert"
              className="p-4 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800"
            >
              {localError || errorMessage}
            </div>
          )}

          <div className="border-t border-[#E4E6E8] pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-[#525B66] max-w-md">
              Your account is saved locally in your browser. It is sent only to generate your structured options summary.
            </p>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-11 px-6 rounded-lg bg-[#162B4D] text-white text-sm font-medium hover:bg-[#1E3A66] disabled:opacity-70 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Building portfolio...</span>
                </>
              ) : (
                <>
                  <span>Build My Legal Portfolio</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
