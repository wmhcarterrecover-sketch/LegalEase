import type { PortfolioRecord } from '../types/portfolio';

const STORAGE_KEY = 'casefolio_portfolios_v1';

export function loadPortfolios(): PortfolioRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePortfolios(records: PortfolioRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function subtractDaysIso(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysSinceDate(dateStr: string): number | null {
  if (!dateStr) return null;
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = today.getTime() - parsed.getTime();
  return Math.max(0, Math.round(diffMs / 86_400_000));
}

export function formatReadableDate(dateStr: string): string {
  if (!dateStr) return 'Date not specified';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatElapsedLabel(days: number | null): string {
  if (days === null) return '';
  if (days === 0) return 'Today';
  if (days === 1) return '1 day ago';
  if (days < 30) return `${days} days ago`;
  if (days < 60) return 'About 1 month ago';
  if (days < 365) return `About ${Math.round(days / 30)} months ago`;
  if (days < 548) return 'About 1 year ago';
  return `About ${Math.floor(days / 365)} years ago`;
}

export function buildConsultationBriefText(record: PortfolioRecord): string {
  const lines: string[] = [
    `CASEFOLIO CONSULTATION BRIEF`,
    `Title: ${record.title}`,
    `Date of Interaction: ${formatReadableDate(record.interactionDate)}`,
    `Location: ${record.location}`,
    `Category: ${record.interactionType}`,
    `Primary Area of Law: ${record.primaryLawArea}`,
  ];

  if (record.departmentOrOfficer) {
    lines.push(`Department / Officer: ${record.departmentOrOfficer}`);
  }
  if (record.reportOrCitationNumber) {
    lines.push(`Report / Citation #: ${record.reportOrCitationNumber}`);
  }

  lines.push('', 'EXECUTIVE SUMMARY', record.executiveSummary || record.narrative);

  if (record.narrative && record.executiveSummary) {
    lines.push('', 'DETAILED ACCOUNT', record.narrative);
  }

  const bookmarked = record.options.filter((o) => o.bookmarked);
  const optionsToShow = bookmarked.length > 0 ? bookmarked : record.options;
  if (optionsToShow.length > 0) {
    lines.push(
      '',
      bookmarked.length > 0 ? 'OPTIONS I AM CONSIDERING' : 'DOCUMENTED OPTIONS',
      ...optionsToShow.map((o, i) => `${i + 1}. ${o.title} (${o.category} · ${o.urgency}) — ${o.firstStep}`),
    );
  }

  if (record.timeline.length > 0) {
    lines.push(
      '',
      'TIMELINE',
      ...record.timeline.map((t) => `- ${t.date || 'Undated'}: ${t.label} — ${t.detail}`),
    );
  }

  if (record.evidence.length > 0) {
    lines.push(
      '',
      'EVIDENCE INVENTORY',
      ...record.evidence.map((e) => `- ${e.title} (${e.type} · ${e.status}): ${e.description}`),
    );
  }

  lines.push(
    '',
    'Note: Prepared personally via Casefolio for attorney intake review. General information only; not legal advice.',
  );

  return lines.join('\n');
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
