import { useState } from 'react';
import { ArrowRight, Calendar, FolderOpen, RotateCcw } from 'lucide-react';
import {
  daysSinceDate,
  formatElapsedLabel,
  formatReadableDate,
  getTodayIso,
  subtractDaysIso,
} from '../lib/storage';
import type { PortfolioRecord } from '../types/portfolio';

interface PromptGateProps {
  savedPortfolios: PortfolioRecord[];
  onProceedWithDate: (isoDate: string, isOverOneYear: boolean) => void;
  onOpenPortfolio: (portfolioId: string) => void;
}

const QUICK_OPTIONS = [
  { label: 'Today', daysAgo: 0 },
  { label: 'This week', daysAgo: 4 },
  { label: 'Past 30 days', daysAgo: 21 },
  { label: 'Within 6 months', daysAgo: 120 },
  { label: 'Over a year ago', daysAgo: 450 },
] as const;

export default function PromptGate({
  savedPortfolios,
  onProceedWithDate,
  onOpenPortfolio,
}: PromptGateProps) {
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [activeQuickLabel, setActiveQuickLabel] = useState<string>('');
  const [showOverYearNotice, setShowOverYearNotice] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string>('');

  const todayIso = getTodayIso();
  const elapsedDays = daysSinceDate(selectedDate);
  const isOverOneYear = elapsedDays !== null && elapsedDays > 365;

  function handleQuickSelect(label: string, daysAgo: number) {
    const computed = subtractDaysIso(daysAgo);
    setSelectedDate(computed);
    setActiveQuickLabel(label);
    setValidationError('');
    setShowOverYearNotice(false);
  }

  function handleDateChange(value: string) {
    setSelectedDate(value);
    setActiveQuickLabel('');
    setValidationError('');
    setShowOverYearNotice(false);
  }

  function handleContinue() {
    if (!selectedDate) {
      setValidationError('Select a date or choose a timeframe to get started.');
      return;
    }

    const days = daysSinceDate(selectedDate);
    if (days === null) {
      setValidationError('Enter a valid date.');
      return;
    }

    if (days > 365) {
      setShowOverYearNotice(true);
      return;
    }

    onProceedWithDate(selectedDate, false);
  }

  return (
    <div className="min-h-screen bg-[#10203A] text-white flex flex-col">
      <header className="w-full max-w-[1360px] mx-auto px-6 md:px-10 py-6 flex items-center justify-between gap-8">
        <span className="font-display text-xl font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
          Casefolio
        </span>

        {savedPortfolios.length > 0 && (
          <button
            type="button"
            onClick={() => onOpenPortfolio(savedPortfolios[0].id)}
            className="inline-flex items-center gap-2 text-sm text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderOpen className="w-4 h-4" />
            <span>Open saved ({savedPortfolios.length})</span>
          </button>
        )}
      </header>

      <main className="flex-1 w-full max-w-[920px] mx-auto px-6 md:px-10 py-10 md:py-20 flex flex-col justify-center">
        <div className="space-y-8">
          <div className="space-y-4">
            <p className="text-sm text-slate-300 tracking-[0.02em]">
              Private intake · Stored only on this device
            </p>
            <h1
              className="font-display text-[clamp(2.5rem,5.4vw,4.5rem)] leading-[1.06] tracking-[-0.025em] font-semibold text-white max-w-3xl"
              style={{ textWrap: 'balance' }}
            >
              When was the last time you spoke with the law?
            </h1>
            <p className="text-base md:text-lg text-slate-300 max-w-2xl leading-relaxed">
              If it happened within the past year, we will walk through exactly what took place, map out every legal option available to you, and connect you with specialized attorneys in your area if you choose to fight it.
            </p>
          </div>

          {!showOverYearNotice ? (
            <div className="bg-white text-[#111827] rounded-xl p-6 md:p-8 shadow-sm max-w-2xl space-y-6">
              <div className="space-y-3">
                <p className="text-sm font-medium text-[#111827]">Choose a rough timeframe</p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_OPTIONS.map((option) => {
                    const isActive = activeQuickLabel === option.label;
                    return (
                      <button
                        key={option.label}
                        type="button"
                        onClick={() => handleQuickSelect(option.label, option.daysAgo)}
                        className={`px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isActive
                            ? 'bg-[#162B4D] text-white border-[#162B4D]'
                            : 'bg-[#F7F7F5] text-[#111827] border-[#E4E6E8] hover:border-[#162B4D]/50'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-[#E4E6E8] pt-5 flex flex-col sm:flex-row sm:items-end gap-4">
                <div className="flex-1 space-y-1.5">
                  <label htmlFor="interaction-date" className="block text-sm font-medium text-[#111827]">
                    Or select the exact date
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-[#525B66] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="interaction-date"
                      type="date"
                      max={todayIso}
                      value={selectedDate}
                      onChange={(e) => handleDateChange(e.target.value)}
                      className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-[#D4D8DD] bg-white text-sm text-[#111827] font-mono tabular-nums"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleContinue}
                  className="h-11 px-6 rounded-lg bg-[#162B4D] text-white text-sm font-medium hover:bg-[#1E3A66] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {selectedDate && elapsedDays !== null && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#525B66]">
                  <span className="font-mono tabular-nums text-[#111827]">
                    {formatReadableDate(selectedDate)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatElapsedLabel(elapsedDays)}</span>
                  <span aria-hidden="true">·</span>
                  <span className={isOverOneYear ? 'text-amber-700 font-medium' : 'text-emerald-700 font-medium'}>
                    {isOverOneYear ? 'More than 12 months ago' : 'Within the past 12 months'}
                  </span>
                </div>
              )}

              {validationError && (
                <p className="text-sm text-red-700" role="alert">
                  {validationError}
                </p>
              )}
            </div>
          ) : (
            <div className="bg-white text-[#111827] rounded-xl p-6 md:p-8 shadow-sm max-w-2xl space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-medium text-amber-700">
                  {formatReadableDate(selectedDate)} · {formatElapsedLabel(elapsedDays)}
                </p>
                <h2 className="font-display text-2xl font-semibold text-[#111827]">
                  That was more than a year ago
                </h2>
                <p className="text-sm text-[#525B66] leading-relaxed">
                  Our primary intake prioritizes interactions within the past 12 months, since body-camera footage, administrative complaint windows, and notice deadlines are often shortest in the first year. Statutes of limitations vary widely by state, however, so you may still have active options.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onProceedWithDate(selectedDate, true)}
                  className="h-11 px-5 rounded-lg bg-[#162B4D] text-white text-sm font-medium hover:bg-[#1E3A66] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Document it anyway</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowOverYearNotice(false)}
                  className="h-11 px-4 rounded-lg border border-[#D4D8DD] bg-white text-[#111827] text-sm font-medium hover:bg-[#F7F7F5] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Change date</span>
                </button>
              </div>
            </div>
          )}

          {savedPortfolios.length > 0 && (
            <div className="pt-4 border-t border-white/15 max-w-2xl">
              <p className="text-xs text-slate-300 mb-3">Saved on this device</p>
              <div className="divide-y divide-white/10">
                {savedPortfolios.slice(0, 3).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenPortfolio(item.id)}
                    className="w-full py-3 flex items-center justify-between gap-4 text-left hover:text-white text-slate-200 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{item.title}</p>
                      <p className="text-xs text-slate-400 truncate mt-0.5">
                        {formatReadableDate(item.interactionDate)} · {item.location} · {item.primaryLawArea}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 shrink-0 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="w-full max-w-[1360px] mx-auto px-6 md:px-10 py-6 border-t border-white/10">
        <p className="text-xs text-slate-400 max-w-2xl">
          General legal information and personal record organization only — not legal advice or an attorney-client relationship.
        </p>
      </footer>
    </div>
  );
}
