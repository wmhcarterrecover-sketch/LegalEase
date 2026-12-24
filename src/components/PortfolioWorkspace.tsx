import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckSquare,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import { formatReadableDate, generateId } from '../lib/storage';
import type { EvidenceRecord, PortfolioRecord, PortfolioTab, TimelineEvent } from '../types/portfolio';

interface PortfolioWorkspaceProps {
  portfolio: PortfolioRecord;
  activeTab: PortfolioTab;
  onUpdate: (updater: (prev: PortfolioRecord) => PortfolioRecord) => void;
  onFinishPortfolio: () => void;
}

const EVIDENCE_TYPES: EvidenceRecord['type'][] = [
  'Photo / Video',
  'Document / Citation',
  'Audio / Recording',
  'Message / Email',
  'Medical Record',
  'Witness Statement',
  'Other',
];

const EVIDENCE_STATUSES: EvidenceRecord['status'][] = ['Have it', 'Need to request', 'Pending'];

export default function PortfolioWorkspace({
  portfolio,
  activeTab,
  onUpdate,
  onFinishPortfolio,
}: PortfolioWorkspaceProps) {
  const [optionCategoryFilter, setOptionCategoryFilter] = useState<string>('All');
  const [isEditingAccount, setIsEditingAccount] = useState<boolean>(false);
  const [draftNarrative, setDraftNarrative] = useState<string>(portfolio.narrative);

  // Timeline form state
  const [tlDate, setTlDate] = useState<string>(portfolio.interactionDate);
  const [tlLabel, setTlLabel] = useState<string>('');
  const [tlDetail, setTlDetail] = useState<string>('');
  const [tlParty, setTlParty] = useState<string>('');

  // Evidence form state
  const [evTitle, setEvTitle] = useState<string>('');
  const [evType, setEvType] = useState<EvidenceRecord['type']>('Photo / Video');
  const [evDate, setEvDate] = useState<string>(portfolio.interactionDate);
  const [evStatus, setEvStatus] = useState<EvidenceRecord['status']>('Have it');
  const [evDescription, setEvDescription] = useState<string>('');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(portfolio.options.map((o) => o.category).filter(Boolean)));
    return ['All', ...unique];
  }, [portfolio.options]);

  const filteredOptions = useMemo(() => {
    if (optionCategoryFilter === 'All') return portfolio.options;
    return portfolio.options.filter((o) => o.category === optionCategoryFilter);
  }, [portfolio.options, optionCategoryFilter]);

  function toggleOptionBookmark(optionId: string) {
    onUpdate((prev) => ({
      ...prev,
      options: prev.options.map((o) => (o.id === optionId ? { ...o, bookmarked: !o.bookmarked } : o)),
    }));
  }

  function toggleChecklistItem(itemId: string) {
    onUpdate((prev) => ({
      ...prev,
      checklist: prev.checklist.map((item) =>
        item.id === itemId ? { ...item, done: !item.done } : item,
      ),
    }));
  }

  function saveNarrativeEdit() {
    onUpdate((prev) => ({
      ...prev,
      narrative: draftNarrative.trim() || prev.narrative,
    }));
    setIsEditingAccount(false);
  }

  function handleAddTimeline(e: React.FormEvent) {
    e.preventDefault();
    if (!tlLabel.trim()) return;
    const nextEvent: TimelineEvent = {
      id: generateId('tl'),
      date: tlDate,
      label: tlLabel.trim(),
      detail: tlDetail.trim(),
      party: tlParty.trim() || undefined,
    };
    onUpdate((prev) => ({
      ...prev,
      timeline: [...prev.timeline, nextEvent].sort((a, b) => (a.date || '').localeCompare(b.date || '')),
    }));
    setTlLabel('');
    setTlDetail('');
    setTlParty('');
  }

  function handleDeleteTimeline(id: string) {
    onUpdate((prev) => ({
      ...prev,
      timeline: prev.timeline.filter((item) => item.id !== id),
    }));
  }

  function handleAddEvidence(e: React.FormEvent) {
    e.preventDefault();
    if (!evTitle.trim()) return;
    const nextRecord: EvidenceRecord = {
      id: generateId('ev'),
      title: evTitle.trim(),
      type: evType,
      date: evDate,
      description: evDescription.trim(),
      status: evStatus,
    };
    onUpdate((prev) => ({
      ...prev,
      evidence: [nextRecord, ...prev.evidence],
    }));
    setEvTitle('');
    setEvDescription('');
  }

  function handleDeleteEvidence(id: string) {
    onUpdate((prev) => ({
      ...prev,
      evidence: prev.evidence.filter((item) => item.id !== id),
    }));
  }

  function cycleEvidenceStatus(id: string) {
    onUpdate((prev) => ({
      ...prev,
      evidence: prev.evidence.map((item) => {
        if (item.id !== id) return item;
        const idx = EVIDENCE_STATUSES.indexOf(item.status);
        return { ...item, status: EVIDENCE_STATUSES[(idx + 1) % EVIDENCE_STATUSES.length] };
      }),
    }));
  }

  const completedChecklist = portfolio.checklist.filter((c) => c.done).length;
  const shortlistedCount = portfolio.options.filter((o) => o.bookmarked).length;

  return (
    <div className="space-y-10 print-container">
      {/* Portfolio Masthead */}
      <section className="space-y-3 border-b border-[#E4E6E8] pb-7">
        <p className="text-xs text-[#525B66] flex flex-wrap items-center gap-2">
          <span className="font-mono tabular-nums">{formatReadableDate(portfolio.interactionDate)}</span>
          <span aria-hidden="true">·</span>
          <span>{portfolio.location}</span>
          <span aria-hidden="true">·</span>
          <span>{portfolio.interactionType}</span>
          {portfolio.reportOrCitationNumber && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Ref {portfolio.reportOrCitationNumber}</span>
            </>
          )}
        </p>
        <h1
          className="font-display text-[clamp(1.9rem,3vw,2.6rem)] leading-[1.12] tracking-[-0.02em] font-semibold text-[#111827]"
          style={{ textWrap: 'balance' }}
        >
          {portfolio.title}
        </h1>
        <p className="text-[15px] text-[#374151] leading-relaxed max-w-3xl">
          {portfolio.executiveSummary}
        </p>
        <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#525B66]">
          <span className="font-semibold text-[#162B4D]">Primary specialty: {portfolio.primaryLawArea}</span>
          {portfolio.secondaryLawAreas.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>Also touches: {portfolio.secondaryLawAreas.join(', ')}</span>
            </>
          )}
        </div>
      </section>

      {activeTab === 'overview' && (
        <div className="space-y-12">
          {/* Jurisdiction Note */}
          {portfolio.jurisdictionNote && (
            <section className="bg-white border border-[#E4E6E8] rounded-xl p-5 md:p-6">
              <p className="text-xs font-semibold text-[#162B4D] mb-1">Jurisdiction note · {portfolio.location}</p>
              <p className="text-sm text-[#374151] leading-relaxed">{portfolio.jurisdictionNote}</p>
            </section>
          )}

          {/* All Legal Options */}
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-semibold text-[#111827]">
                  All Your Legal Options
                </h2>
                <p className="text-sm text-[#525B66] tabular-nums">
                  {portfolio.options.length} paths documented
                  {shortlistedCount > 0 ? ` · ${shortlistedCount} shortlisted for consultation` : ''}
                </p>
              </div>

              {categories.length > 2 && (
                <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAECEF] rounded-lg no-print">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setOptionCategoryFilter(cat)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        optionCategoryFilter === cat
                          ? 'bg-white text-[#111827] shadow-sm'
                          : 'text-[#525B66] hover:text-[#111827]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="divide-y divide-[#E4E6E8] bg-white border border-[#E4E6E8] rounded-xl">
              {filteredOptions.map((option, idx) => (
                <article key={option.id} className="p-6 md:p-7 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs text-[#525B66] flex flex-wrap items-center gap-2">
                        <span className="font-mono tabular-nums">{String(idx + 1).padStart(2, '0')}</span>
                        <span aria-hidden="true">·</span>
                        <span>{option.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>Timing: {option.urgency}</span>
                      </p>
                      <h3 className="text-lg font-semibold text-[#111827]">{option.title}</h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleOptionBookmark(option.id)}
                      className={`no-print inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        option.bookmarked
                          ? 'bg-[#162B4D] text-white border-[#162B4D]'
                          : 'bg-white text-[#525B66] border-[#D4D8DD] hover:text-[#111827] hover:border-[#162B4D]/50'
                      }`}
                    >
                      {option.bookmarked ? (
                        <>
                          <BookmarkCheck className="w-3.5 h-3.5" />
                          <span>Shortlisted</span>
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-3.5 h-3.5" />
                          <span>Shortlist</span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-sm text-[#374151] leading-relaxed">{option.summary}</p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#111827]">Potential advantages</p>
                      <ul className="space-y-1 text-sm text-[#374151]">
                        {option.pros.map((pro, i) => (
                          <li key={i} className="leading-relaxed">
                            — {pro}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#111827]">Key considerations</p>
                      <ul className="space-y-1 text-sm text-[#525B66]">
                        {option.considerations.map((con, i) => (
                          <li key={i} className="leading-relaxed">
                            — {con}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#F0F2F4] flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-2 text-sm">
                    <span className="font-semibold text-[#162B4D] whitespace-nowrap">First step:</span>
                    <span className="text-[#111827]">{option.firstStep}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Deadlines to Verify */}
          {portfolio.deadlinesToVerify.length > 0 && (
            <section className="space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-semibold text-[#111827]">
                  Deadlines to Verify Locally
                </h2>
                <p className="text-sm text-[#525B66]">
                  Confirm exact statutory filing dates with a local attorney or court clerk in {portfolio.location}.
                </p>
              </div>
              <div className="bg-white border border-[#E4E6E8] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E4E6E8] text-xs font-semibold text-[#525B66]">
                        <th className="py-3 px-5">Deadline</th>
                        <th className="py-3 px-5 whitespace-nowrap">Typical window</th>
                        <th className="py-3 px-5">Why it matters</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F2F4] text-sm">
                      {portfolio.deadlinesToVerify.map((d, i) => (
                        <tr key={i} className="align-top">
                          <td className="py-3.5 px-5 font-medium text-[#111827] min-w-[180px]">{d.label}</td>
                          <td className="py-3.5 px-5 font-mono text-xs tabular-nums text-[#162B4D] whitespace-nowrap">
                            {d.typicalWindow}
                          </td>
                          <td className="py-3.5 px-5 text-[#525B66] leading-relaxed">{d.whyItMatters}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {/* Preservation Checklist */}
          <section className="space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-semibold text-[#111827]">
                  Evidence Preservation Checklist
                </h2>
                <p className="text-sm text-[#525B66] tabular-nums">
                  {completedChecklist} of {portfolio.checklist.length} completed
                </p>
              </div>
            </div>

            <div className="bg-white border border-[#E4E6E8] rounded-xl divide-y divide-[#F0F2F4]">
              {portfolio.checklist.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleChecklistItem(item.id)}
                  className="w-full px-5 py-3.5 flex items-start gap-3.5 text-left hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                >
                  {item.done ? (
                    <CheckSquare className="w-4 h-4 text-[#162B4D] mt-0.5 shrink-0" />
                  ) : (
                    <Square className="w-4 h-4 text-[#8A94A0] mt-0.5 shrink-0" />
                  )}
                  <span
                    className={`text-sm leading-relaxed ${
                      item.done ? 'line-through text-[#8A94A0]' : 'text-[#111827]'
                    }`}
                  >
                    {item.text}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Recorded Account */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-2xl font-semibold text-[#111827]">
                Your Recorded Account
              </h2>
              {!isEditingAccount && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftNarrative(portfolio.narrative);
                    setIsEditingAccount(true);
                  }}
                  className="no-print text-sm font-medium text-[#162B4D] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Edit account
                </button>
              )}
            </div>

            <div className="bg-white border border-[#E4E6E8] rounded-xl p-6 space-y-4">
              {isEditingAccount ? (
                <>
                  <textarea
                    rows={7}
                    value={draftNarrative}
                    onChange={(e) => setDraftNarrative(e.target.value)}
                    className="w-full p-3.5 rounded-lg border border-[#D4D8DD] text-sm text-[#111827] leading-relaxed"
                  />
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={saveNarrativeEdit}
                      className="px-4 py-2 rounded-lg bg-[#162B4D] text-white text-sm font-medium hover:bg-[#1E3A66] transition-colors cursor-pointer"
                    >
                      Save changes
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingAccount(false)}
                      className="px-4 py-2 rounded-lg border border-[#D4D8DD] text-sm font-medium text-[#525B66] hover:text-[#111827] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-[#374151] whitespace-pre-wrap leading-relaxed">
                    {portfolio.narrative}
                  </p>
                  {(portfolio.departmentOrOfficer || portfolio.witnessNote) && (
                    <div className="pt-4 border-t border-[#F0F2F4] grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      {portfolio.departmentOrOfficer && (
                        <div>
                          <p className="text-xs text-[#525B66] mb-0.5">Agency / Officer noted</p>
                          <p className="text-[#111827]">{portfolio.departmentOrOfficer}</p>
                        </div>
                      )}
                      {portfolio.witnessNote && (
                        <div>
                          <p className="text-xs text-[#525B66] mb-0.5">Witnesses / Cameras noted</p>
                          <p className="text-[#111827]">{portfolio.witnessNote}</p>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'timeline' && (
        <section className="space-y-8">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#111827]">
              Chronological Timeline
            </h2>
            <p className="text-sm text-[#525B66]">
              Add follow-up calls, court dates, record requests, or related interactions in date order.
            </p>
          </div>

          <form onSubmit={handleAddTimeline} className="no-print bg-white border border-[#E4E6E8] rounded-xl p-6 space-y-4">
            <p className="text-sm font-semibold text-[#111827]">Add timeline event</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label htmlFor="tl-date" className="text-xs font-medium text-[#525B66]">Date</label>
                <input
                  id="tl-date"
                  type="date"
                  value={tlDate}
                  onChange={(e) => setTlDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4D8DD] text-sm font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="tl-label" className="text-xs font-medium text-[#525B66]">Event title *</label>
                <input
                  id="tl-label"
                  type="text"
                  placeholder="e.g., Initial traffic stop"
                  value={tlLabel}
                  onChange={(e) => setTlLabel(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4D8DD] text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="tl-party" className="text-xs font-medium text-[#525B66]">Person or agency</label>
                <input
                  id="tl-party"
                  type="text"
                  placeholder="Optional"
                  value={tlParty}
                  onChange={(e) => setTlParty(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4D8DD] text-sm"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="tl-detail" className="text-xs font-medium text-[#525B66]">Details</label>
              <textarea
                id="tl-detail"
                rows={2}
                placeholder="What happened, what was said, or what changed..."
                value={tlDetail}
                onChange={(e) => setTlDetail(e.target.value)}
                className="w-full p-3 rounded-lg border border-[#D4D8DD] text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#162B4D] text-white text-sm font-medium hover:bg-[#1E3A66] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Event</span>
            </button>
          </form>

          {portfolio.timeline.length === 0 ? (
            <div className="bg-white border border-[#E4E6E8] rounded-xl p-10 text-center">
              <p className="text-sm text-[#525B66]">No timeline events logged yet. Add the first moment above.</p>
            </div>
          ) : (
            <div className="bg-white border border-[#E4E6E8] rounded-xl divide-y divide-[#F0F2F4]">
              {portfolio.timeline.map((event) => (
                <div key={event.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs text-[#525B66] font-mono tabular-nums">
                      {event.date ? formatReadableDate(event.date) : 'Date pending'}
                      {event.party ? ` · ${event.party}` : ''}
                    </p>
                    <p className="text-sm font-semibold text-[#111827]">{event.label}</p>
                    {event.detail && (
                      <p className="text-sm text-[#374151] leading-relaxed">{event.detail}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteTimeline(event.id)}
                    aria-label={`Remove ${event.label}`}
                    className="no-print p-2 text-[#8A94A0] hover:text-red-700 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'evidence' && (
        <section className="space-y-8">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#111827]">
              Evidence Inventory
            </h2>
            <p className="text-sm text-[#525B66]">
              Track what you already possess and what you still need to request before speaking with counsel.
            </p>
          </div>

          <form onSubmit={handleAddEvidence} className="no-print bg-white border border-[#E4E6E8] rounded-xl p-6 space-y-4">
            <p className="text-sm font-semibold text-[#111827]">Log evidence item</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1 lg:col-span-2">
                <label htmlFor="ev-title" className="text-xs font-medium text-[#525B66]">Item title *</label>
                <input
                  id="ev-title"
                  type="text"
                  placeholder="e.g., Officer body-camera footage request"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4D8DD] text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ev-type" className="text-xs font-medium text-[#525B66]">Format</label>
                <select
                  id="ev-type"
                  value={evType}
                  onChange={(e) => setEvType(e.target.value as EvidenceRecord['type'])}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4D8DD] text-sm bg-white"
                >
                  {EVIDENCE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ev-status" className="text-xs font-medium text-[#525B66]">Status</label>
                <select
                  id="ev-status"
                  value={evStatus}
                  onChange={(e) => setEvStatus(e.target.value as EvidenceRecord['status'])}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4D8DD] text-sm bg-white"
                >
                  {EVIDENCE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label htmlFor="ev-date" className="text-xs font-medium text-[#525B66]">Date recorded</label>
                <input
                  id="ev-date"
                  type="date"
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4D8DD] text-sm font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label htmlFor="ev-desc" className="text-xs font-medium text-[#525B66]">Where stored / notes</label>
                <input
                  id="ev-desc"
                  type="text"
                  placeholder="e.g., Saved on phone + cloud backup"
                  value={evDescription}
                  onChange={(e) => setEvDescription(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4D8DD] text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#162B4D] text-white text-sm font-medium hover:bg-[#1E3A66] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Log Item</span>
            </button>
          </form>

          {portfolio.evidence.length === 0 ? (
            <div className="bg-white border border-[#E4E6E8] rounded-xl p-10 text-center">
              <p className="text-sm text-[#525B66]">No evidence items logged yet. Record paperwork, photos, or footage you need to request.</p>
            </div>
          ) : (
            <div className="bg-white border border-[#E4E6E8] rounded-xl divide-y divide-[#F0F2F4]">
              {portfolio.evidence.map((item) => (
                <div key={item.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs text-[#525B66] flex flex-wrap items-center gap-2">
                      <span>{item.type}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{item.date || 'Undated'}</span>
                    </p>
                    <p className="text-sm font-semibold text-[#111827]">{item.title}</p>
                    {item.description && <p className="text-sm text-[#374151]">{item.description}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0 no-print">
                    <button
                      type="button"
                      onClick={() => cycleEvidenceStatus(item.id)}
                      className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#D4D8DD] bg-[#F7F7F5] text-[#111827] hover:border-[#162B4D]/50 whitespace-nowrap cursor-pointer"
                      title="Click to update status"
                    >
                      {item.status}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteEvidence(item.id)}
                      aria-label={`Remove ${item.title}`}
                      className="p-2 text-[#8A94A0] hover:text-red-700 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Explicit Handoff to the Decision Gate */}
      <section className="no-print bg-[#10203A] text-white rounded-xl p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-xl">
          <h2 className="font-display text-2xl font-semibold text-white">
            Finished reviewing your portfolio?
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Next, tell us what you intend to do about this interaction. If you intend to fight it, we will search for specialized attorneys in {portfolio.location}.
          </p>
        </div>
        <button
          type="button"
          onClick={onFinishPortfolio}
          className="h-11 px-6 rounded-lg bg-white text-[#10203A] text-sm font-semibold hover:bg-slate-100 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Finish Portfolio</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
}
