import { Flame, Loader2, RefreshCw, Snowflake } from 'lucide-react';
import type { CaseAssessment } from '../types/portfolio';

interface CaseAssessmentPanelProps {
  assessment: CaseAssessment | null;
  isLoading: boolean;
  errorMessage: string;
  intentLabel: string;
  onRefresh: () => void;
}

function describeScoreBand(score: number, kind: 'win' | 'loss'): string {
  if (kind === 'win') {
    if (score >= 8) return 'Strong leverage';
    if (score >= 6) return 'Favorable factors';
    if (score >= 4) return 'Mixed footing';
    return 'Uphill posture';
  }
  if (score >= 8) return 'High exposure';
  if (score >= 6) return 'Notable risk';
  if (score >= 4) return 'Moderate risk';
  return 'Lower exposure';
}

export default function CaseAssessmentPanel({
  assessment,
  isLoading,
  errorMessage,
  intentLabel,
  onRefresh,
}: CaseAssessmentPanelProps) {
  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-[#525B66]">
            Case readiness &amp; risk snapshot
            {intentLabel ? ` · Based on: ${intentLabel}` : ''}
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#111827]">
            Win-Ability, Loss-Ability &amp; Key Points
          </h2>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="no-print h-9 px-3.5 rounded-lg border border-[#D4D8DD] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F7F5] disabled:opacity-60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          <span>{assessment ? 'Re-assess case' : 'Run assessment'}</span>
        </button>
      </div>

      {errorMessage && (
        <div role="alert" className="p-4 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800">
          {errorMessage}
        </div>
      )}

      {isLoading && !assessment && (
        <div className="bg-white border border-[#E4E6E8] rounded-xl p-8 flex items-center gap-3 text-sm text-[#525B66]">
          <Loader2 className="w-4 h-4 animate-spin text-[#162B4D] shrink-0" />
          <span>Evaluating your portfolio, evidence balance, hot points, and cold parts...</span>
        </div>
      )}

      {!isLoading && !assessment && !errorMessage && (
        <div className="bg-white border border-[#E4E6E8] rounded-xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-[#525B66] max-w-xl">
            Run an objective 1–10 assessment of your case&apos;s win-ability and loss-ability along with its strongest hot points and weakest cold parts.
          </p>
          <button
            type="button"
            onClick={onRefresh}
            className="h-10 px-5 rounded-lg bg-[#162B4D] text-white text-sm font-medium hover:bg-[#1E3A66] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Score My Case
          </button>
        </div>
      )}

      {assessment && (
        <div className={`space-y-5 transition-opacity ${isLoading ? 'opacity-60' : 'opacity-100'}`}>
          {/* Dual 1-10 Score Meters */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E4E6E8] rounded-xl p-6 space-y-4">
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#525B66]">Win-Ability Score</p>
                  <p className="text-xs text-emerald-700 font-medium mt-0.5">
                    {describeScoreBand(assessment.winAbilityScore, 'win')}
                  </p>
                </div>
                <p className="font-mono tabular-nums text-3xl font-semibold text-[#111827]">
                  {assessment.winAbilityScore}
                  <span className="text-base font-normal text-[#8A94A0]">/10</span>
                </p>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#EAECEF] overflow-hidden" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-emerald-700 transition-all duration-300"
                  style={{ width: `${assessment.winAbilityScore * 10}%` }}
                />
              </div>
              <p className="text-sm text-[#374151] leading-relaxed">{assessment.winAbilityReason}</p>
            </div>

            <div className="bg-white border border-[#E4E6E8] rounded-xl p-6 space-y-4">
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#525B66]">Loss-Ability Score</p>
                  <p className="text-xs text-amber-700 font-medium mt-0.5">
                    {describeScoreBand(assessment.lossAbilityScore, 'loss')}
                  </p>
                </div>
                <p className="font-mono tabular-nums text-3xl font-semibold text-[#111827]">
                  {assessment.lossAbilityScore}
                  <span className="text-base font-normal text-[#8A94A0]">/10</span>
                </p>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#EAECEF] overflow-hidden" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-amber-600 transition-all duration-300"
                  style={{ width: `${assessment.lossAbilityScore * 10}%` }}
                />
              </div>
              <p className="text-sm text-[#374151] leading-relaxed">{assessment.lossAbilityReason}</p>
            </div>
          </div>

          {/* Verdict Synthesis */}
          <div className="bg-white border border-[#E4E6E8] rounded-xl p-5 md:p-6 flex flex-col sm:flex-row sm:items-baseline justify-between gap-3">
            <p className="text-sm text-[#111827] leading-relaxed max-w-3xl">
              {assessment.verdictSummary}
            </p>
            {assessment.recommendedTrack && (
              <span className="text-xs font-semibold text-[#162B4D] whitespace-nowrap shrink-0">
                Suggested track: {assessment.recommendedTrack}
              </span>
            )}
          </div>

          {/* Hot Points vs Cold Parts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E4E6E8] rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E4E6E8] flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-700 shrink-0" />
                <h3 className="text-sm font-semibold text-[#111827]">
                  Hot Points (Leverage &amp; Strengths)
                </h3>
              </div>
              <div className="divide-y divide-[#F0F2F4]">
                {assessment.hotPoints.map((point, idx) => (
                  <div key={idx} className="p-5 space-y-1">
                    <p className="text-sm font-semibold text-[#111827]">
                      <span className="font-mono text-xs text-[#525B66] mr-2 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {point.title}
                    </p>
                    <p className="text-sm text-[#374151] leading-relaxed">{point.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#E4E6E8] rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E4E6E8] flex items-center gap-2">
                <Snowflake className="w-4 h-4 text-[#162B4D] shrink-0" />
                <h3 className="text-sm font-semibold text-[#111827]">
                  Cold Parts (Weaknesses &amp; Risk Exposure)
                </h3>
              </div>
              <div className="divide-y divide-[#F0F2F4]">
                {assessment.coldParts.map((point, idx) => (
                  <div key={idx} className="p-5 space-y-1.5">
                    <p className="text-sm font-semibold text-[#111827]">
                      <span className="font-mono text-xs text-[#525B66] mr-2 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {point.title}
                    </p>
                    <p className="text-sm text-[#374151] leading-relaxed">{point.detail}</p>
                    {point.mitigation && (
                      <p className="text-xs text-[#525B66] leading-relaxed pt-0.5">
                        <span className="font-semibold text-[#162B4D]">How to address:</span> {point.mitigation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <p className="text-xs text-[#525B66]">
            Scores reflect factual readiness and risk balance based only on what you entered — not a guarantee or prediction of court outcomes. Confirm legal merits with a licensed attorney in your jurisdiction.
          </p>
        </div>
      )}
    </section>
  );
}
