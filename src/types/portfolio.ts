export type AppStage = 'prompt' | 'intake' | 'portfolio' | 'next-steps';

export type PortfolioTab = 'overview' | 'timeline' | 'evidence';

export type UserIntent = 'fight' | 'pro-per' | 'complaint' | 'record' | 'close';

export interface ProPerQuestionnaireAnswers {
  proceduralStage: string;
  primaryGoal: string;
  upcomingDeadline: string;
  courtType: string;
  experienceLevel: string;
  weeklyHours: string;
  evidenceReadiness: string;
  biggestQuestion: string;
}

export interface ProPerChapter {
  id: string;
  number: string;
  title: string;
  timeframe: string;
  objective: string;
  steps: string[];
  documentsToPrepare: string[];
  pitfallsToAvoid: string[];
}

export interface ProPerFormItem {
  name: string;
  purpose: string;
  whereToFind: string;
}

export interface ProPerManual {
  manualTitle: string;
  complexityAssessment: string;
  jurisdictionGuidance: string;
  immediatePriority: string;
  chapters: ProPerChapter[];
  formsAndRequestsToLookup: ProPerFormItem[];
  courtroomPrinciples: string[];
  counselTriggers: string[];
  completedStepIds: string[];
  generatedAt: string;
}

export interface CaseHotPoint {
  title: string;
  detail: string;
}

export interface CaseColdPoint {
  title: string;
  detail: string;
  mitigation: string;
}

export interface CaseAssessment {
  winAbilityScore: number;
  winAbilityReason: string;
  lossAbilityScore: number;
  lossAbilityReason: string;
  verdictSummary: string;
  recommendedTrack: string;
  hotPoints: CaseHotPoint[];
  coldParts: CaseColdPoint[];
  evaluatedIntent: string;
  generatedAt: string;
}

export interface LegalOption {
  id: string;
  title: string;
  category: string;
  urgency: string;
  summary: string;
  pros: string[];
  considerations: string[];
  firstStep: string;
  bookmarked?: boolean;
}

export interface DeadlineItem {
  label: string;
  typicalWindow: string;
  whyItMatters: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TimelineEvent {
  id: string;
  date: string;
  label: string;
  detail: string;
  party?: string;
}

export interface EvidenceRecord {
  id: string;
  title: string;
  type: 'Photo / Video' | 'Document / Citation' | 'Audio / Recording' | 'Message / Email' | 'Medical Record' | 'Witness Statement' | 'Other';
  date: string;
  description: string;
  status: 'Have it' | 'Need to request' | 'Pending';
}

export interface ProviderResult {
  name: string;
  attorneyOrDivision?: string;
  specialty: string;
  location: string;
  phone?: string;
  website?: string;
  feeOrAccessNote?: string;
  whyRelevant: string;
}

export interface GroundedSource {
  url: string;
  title?: string;
}

export interface DirectoryResponse {
  mode: 'attorneys' | 'agencies';
  location: string;
  lawArea: string;
  summaryNote: string;
  items: ProviderResult[];
  questionsToAsk: string[];
  sources: GroundedSource[];
  rawFallbackText?: string;
  fetchedAt: string;
}

export interface PortfolioRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
  interactionDate: string;
  interactionType: string;
  location: string;
  departmentOrOfficer: string;
  reportOrCitationNumber: string;
  witnessNote: string;
  evidenceFlags: string[];
  narrative: string;
  executiveSummary: string;
  primaryLawArea: string;
  secondaryLawAreas: string[];
  jurisdictionNote: string;
  options: LegalOption[];
  deadlinesToVerify: DeadlineItem[];
  checklist: ChecklistItem[];
  timeline: TimelineEvent[];
  evidence: EvidenceRecord[];
  isCompleted: boolean;
  intent: UserIntent | null;
  attorneyResults: DirectoryResponse | null;
  agencyResults: DirectoryResponse | null;
  proPerAnswers: ProPerQuestionnaireAnswers | null;
  proPerManual: ProPerManual | null;
  caseAssessment: CaseAssessment | null;
}

export const INTERACTION_TYPES = [
  'Traffic stop or citation',
  'Arrest or detention',
  'Search of person, vehicle, or home',
  'Questioning or interrogation',
  'Use of force or misconduct',
  'Noise, welfare, or property call',
  'Warrant, summons, or subpoena',
  'Restraining order or civil dispute',
  'Other interaction with law enforcement',
] as const;

export const EVIDENCE_FLAGS = [
  'Citation or written report',
  'Phone video or photos',
  'Body camera likely present',
  'Dash camera likely present',
  'Witnesses present',
  'Medical or injury records',
  'Texts, emails, or voicemails',
  'Property damage receipt',
] as const;

export const ATTORNEY_FILTERS = [
  'All specialists',
  'Free initial consultation',
  'Contingency fee',
  'Civil rights focus',
  'Legal aid or pro bono',
] as const;
