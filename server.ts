import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

type ResourceMode = 'attorneys' | 'agencies';

interface SearchRequestBody {
  location?: string;
  lawArea?: string;
  summary?: string;
  filterPreference?: string;
  mode?: ResourceMode;
}

interface ProviderResult {
  name: string;
  attorneyOrDivision?: string;
  specialty: string;
  location: string;
  phone?: string;
  website?: string;
  feeOrAccessNote?: string;
  whyRelevant: string;
}

interface GroundedSource {
  url: string;
  title?: string;
}

interface ParsedSearchPayload {
  summaryNote: string;
  items: ProviderResult[];
  questionsToAsk: string[];
  rawFallbackText?: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractCitations(steps: unknown): GroundedSource[] {
  const seen = new Set<string>();
  const sources: GroundedSource[] = [];

  if (!Array.isArray(steps)) {
    return sources;
  }

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const typedStep = step as { type?: string; content?: unknown[] };
    if (typedStep.type !== 'model_output' || !Array.isArray(typedStep.content)) continue;

    for (const block of typedStep.content) {
      if (!block || typeof block !== 'object') continue;
      const typedBlock = block as { type?: string; annotations?: unknown[] };
      if (typedBlock.type !== 'text' || !Array.isArray(typedBlock.annotations)) continue;

      for (const ann of typedBlock.annotations) {
        if (!ann || typeof ann !== 'object') continue;
        const typedAnn = ann as { type?: string; url?: string; title?: string };
        if (typedAnn.type === 'url_citation' && typedAnn.url && !seen.has(typedAnn.url)) {
          seen.add(typedAnn.url);
          sources.push({
            url: typedAnn.url,
            title: typedAnn.title,
          });
        }
      }
    }
  }

  return sources;
}

function extractJsonBlock(rawText: string): ParsedSearchPayload | null {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }

  try {
    const parsed = JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Partial<ParsedSearchPayload>;
    if (!parsed || !Array.isArray(parsed.items)) {
      return null;
    }

    const cleanedItems: ProviderResult[] = parsed.items
      .filter((item): item is ProviderResult => Boolean(item && typeof item.name === 'string' && item.name.trim()))
      .slice(0, 6)
      .map((item) => ({
        name: item.name.trim(),
        attorneyOrDivision: typeof item.attorneyOrDivision === 'string' ? item.attorneyOrDivision.trim() : undefined,
        specialty: typeof item.specialty === 'string' ? item.specialty.trim() : '',
        location: typeof item.location === 'string' ? item.location.trim() : '',
        phone: typeof item.phone === 'string' ? item.phone.trim() : undefined,
        website:
          typeof item.website === 'string' && /^https?:\/\//i.test(item.website.trim())
            ? item.website.trim()
            : undefined,
        feeOrAccessNote: typeof item.feeOrAccessNote === 'string' ? item.feeOrAccessNote.trim() : undefined,
        whyRelevant: typeof item.whyRelevant === 'string' ? item.whyRelevant.trim() : '',
      }));

    return {
      summaryNote: typeof parsed.summaryNote === 'string' ? parsed.summaryNote.trim() : '',
      items: cleanedItems,
      questionsToAsk: Array.isArray(parsed.questionsToAsk)
        ? parsed.questionsToAsk.filter((q): q is string => typeof q === 'string' && q.trim().length > 0).slice(0, 5)
        : [],
    };
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/attorneys/search', async (req, res) => {
    const body = (req.body || {}) as SearchRequestBody;
    const location = typeof body.location === 'string' ? body.location.trim().slice(0, 140) : '';
    const lawArea = typeof body.lawArea === 'string' ? body.lawArea.trim().slice(0, 140) : '';
    const summary = typeof body.summary === 'string' ? body.summary.trim().slice(0, 1800) : '';
    const filterPreference =
      typeof body.filterPreference === 'string' ? body.filterPreference.trim().slice(0, 120) : '';
    const mode: ResourceMode = body.mode === 'agencies' ? 'agencies' : 'attorneys';

    if (!location) {
      res.status(400).json({ error: 'Please enter a city, state, or ZIP code so we can search your area.' });
      return;
    }

    if (!lawArea) {
      res.status(400).json({ error: 'Please choose or enter the type of law relevant to this interaction.' });
      return;
    }

    try {
      const ai = getGeminiClient();

      const targetLabel =
        mode === 'agencies'
          ? 'official government agencies, oversight boards, or community mediation centers'
          : 'real practicing attorneys and law firms';

      const preferenceLine = filterPreference ? `Preference filter: ${filterPreference}.` : '';
      const summaryLine = summary ? `Brief context from the user's portfolio: ${summary}` : '';

      const prompt = [
        `Search for 4 to 5 ${targetLabel} in or near "${location}" that specialize in "${lawArea}".`,
        preferenceLine,
        summaryLine,
        'Only include real, verifiable organizations or firms you find via Google Search. Never invent phone numbers, URLs, or street addresses. Omit website or phone if not confirmed by search results.',
        'Respond ONLY with valid JSON using this exact structure:',
        '{',
        '  "summaryNote": "1-2 concise sentences framing what kind of specialist/office handles this matter in this jurisdiction.",',
        '  "items": [',
        '    {',
        '      "name": "Firm or agency name",',
        '      "attorneyOrDivision": "Lead attorney name or relevant division if verified, else empty string",',
        '      "specialty": "Specific focus area",',
        '      "location": "City, State (or neighborhood)",',
        '      "phone": "Verified phone number or empty string",',
        '      "website": "Verified https:// website URL or empty string",',
        '      "feeOrAccessNote": "e.g., Free consultation, contingency fee, legal aid, or public agency filing if verified, else empty string",',
        '      "whyRelevant": "One concise factual sentence explaining why this firm or office fits the area and matter."',
        '    }',
        '  ],',
        '  "questionsToAsk": ["3 to 4 sharp, practical questions the user should ask during initial intake."]',
        '}',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are a careful legal-directory research assistant. Provide factual, grounded directory listings strictly from Google Search results. Do not offer legal advice, do not fabricate contact info, and keep tone calm, neutral, and direct.',
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const outputText = interaction.output_text ?? '';
      const sources = extractCitations(interaction.steps);
      const parsed = extractJsonBlock(outputText);

      if (parsed && parsed.items.length > 0) {
        res.json({
          mode,
          location,
          lawArea,
          summaryNote: parsed.summaryNote,
          items: parsed.items,
          questionsToAsk: parsed.questionsToAsk,
          sources,
        });
        return;
      }

      if (!outputText.trim()) {
        res.status(502).json({
          error: 'No directory results were returned. Please refine the location or practice area and try again.',
        });
        return;
      }

      res.json({
        mode,
        location,
        lawArea,
        summaryNote: '',
        items: [],
        questionsToAsk: [],
        rawFallbackText: outputText.trim(),
        sources,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message === 'MISSING_API_KEY') {
        res.status(503).json({
          error: 'Directory search is unavailable because the API key is not configured in Settings > Secrets.',
        });
        return;
      }

      if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') || message.includes('403')) {
        res.status(502).json({
          error: 'Unable to run the directory lookup. Please check your API key in Settings > Secrets.',
        });
        return;
      }

      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Directory search quota is temporarily reached. Please wait a moment or try again shortly.',
        });
        return;
      }

      console.error('Attorney search error:', message);
      res.status(500).json({
        error: 'Could not complete the attorney directory search right now. Please try again.',
      });
    }
  });

  app.post('/api/portfolio/analyze', async (req, res) => {
    const body = (req.body || {}) as {
      interactionDate?: string;
      interactionType?: string;
      location?: string;
      narrative?: string;
      departmentOrOfficer?: string;
      reportOrCitationNumber?: string;
      evidenceFlags?: string[];
      witnessNote?: string;
    };

    const interactionDate =
      typeof body.interactionDate === 'string' ? body.interactionDate.trim().slice(0, 40) : '';
    const interactionType =
      typeof body.interactionType === 'string' ? body.interactionType.trim().slice(0, 120) : '';
    const location = typeof body.location === 'string' ? body.location.trim().slice(0, 140) : '';
    const narrative = typeof body.narrative === 'string' ? body.narrative.trim().slice(0, 6000) : '';
    const departmentOrOfficer =
      typeof body.departmentOrOfficer === 'string' ? body.departmentOrOfficer.trim().slice(0, 240) : '';
    const reportOrCitationNumber =
      typeof body.reportOrCitationNumber === 'string' ? body.reportOrCitationNumber.trim().slice(0, 120) : '';
    const evidenceFlags = Array.isArray(body.evidenceFlags)
      ? body.evidenceFlags.filter((f): f is string => typeof f === 'string').slice(0, 12)
      : [];
    const witnessNote = typeof body.witnessNote === 'string' ? body.witnessNote.trim().slice(0, 600) : '';

    if (!narrative || narrative.length < 15) {
      res.status(400).json({ error: 'Please describe what happened in a bit more detail so we can build your portfolio.' });
      return;
    }

    if (!location) {
      res.status(400).json({ error: 'Please include the city and state where this interaction occurred.' });
      return;
    }

    try {
      const ai = getGeminiClient();

      const prompt = [
        'Build a structured, neutral, practical legal options portfolio based strictly on the following interaction record.',
        `Date of interaction: ${interactionDate || 'Not provided'}`,
        `Interaction category: ${interactionType || 'Law enforcement / legal interaction'}`,
        `Location: ${location}`,
        departmentOrOfficer ? `Department / Officer info: ${departmentOrOfficer}` : '',
        reportOrCitationNumber ? `Report / Citation / Case number: ${reportOrCitationNumber}` : '',
        evidenceFlags.length ? `Available evidence types noted: ${evidenceFlags.join(', ')}` : '',
        witnessNote ? `Witness notes: ${witnessNote}` : '',
        `Detailed account:\n${narrative}`,
        '',
        'Provide general legal information (never legal advice), clearly naming the specialized type(s) of law that cover this interaction, ALL realistic options the person has (typically 5 to 6 distinct options spanning legal defense/fighting it, complaints/oversight, public records/evidence requests, civil remedies, negotiation/mitigation, and documentation/monitoring), key jurisdiction-sensitive deadlines to verify (noting state/local variance), and a concrete evidence preservation checklist.',
        'Return ONLY valid JSON matching the schema.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are a structured legal-intake organizer. Turn a person\'s factual account of an interaction with law enforcement or the legal system into a calm, objective, comprehensive portfolio of their options and next steps. Never claim to be a lawyer or promise legal outcomes. Never fabricate statute citations you are unsure about—flag specific deadlines to verify locally.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Short neutral dossier title, max 8 words.' },
              executiveSummary: {
                type: 'string',
                description: 'Concise 2-3 sentence objective summary of the reported interaction.',
              },
              primaryLawArea: {
                type: 'string',
                description:
                  'Specific attorney specialty that handles this matter (e.g., Civil Rights & Police Misconduct, Criminal Defense, Traffic Defense, Employment Law).',
              },
              secondaryLawAreas: {
                type: 'array',
                items: { type: 'string' },
                description: '1 to 3 adjacent practice areas if relevant.',
              },
              jurisdictionNote: {
                type: 'string',
                description: '1-2 concise sentences noting local/state factors to check for this location.',
              },
              options: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    title: { type: 'string', description: 'Plain-English option title.' },
                    category: {
                      type: 'string',
                      description:
                        'One of: Legal Defense, Civil Claim, Official Complaint, Records & Evidence, Negotiation, Monitor & Record',
                    },
                    urgency: {
                      type: 'string',
                      description: 'Short timeframe label such as Immediate, Within 30 days, Short-term, or Flexible.',
                    },
                    summary: { type: 'string', description: 'Clear 2 sentence explanation of this option.' },
                    pros: { type: 'array', items: { type: 'string' } },
                    considerations: { type: 'array', items: { type: 'string' } },
                    firstStep: { type: 'string', description: 'One concrete immediate action for this option.' },
                  },
                  required: ['id', 'title', 'category', 'urgency', 'summary', 'pros', 'considerations', 'firstStep'],
                },
              },
              deadlinesToVerify: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    typicalWindow: { type: 'string' },
                    whyItMatters: { type: 'string' },
                  },
                  required: ['label', 'typicalWindow', 'whyItMatters'],
                },
              },
              preservationChecklist: {
                type: 'array',
                items: { type: 'string' },
                description: '5 to 7 concrete, practical items to save, request, or document right away.',
              },
              suggestedTimelineEvents: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    date: { type: 'string' },
                    label: { type: 'string' },
                    detail: { type: 'string' },
                  },
                  required: ['date', 'label', 'detail'],
                },
                description: '2 to 5 chronological moments extracted strictly from the user account.',
              },
            },
            required: [
              'title',
              'executiveSummary',
              'primaryLawArea',
              'secondaryLawAreas',
              'jurisdictionNote',
              'options',
              'deadlinesToVerify',
              'preservationChecklist',
              'suggestedTimelineEvents',
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'The portfolio generator returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message === 'MISSING_API_KEY') {
        res.status(503).json({
          error: 'Portfolio generation is unavailable because the API key is not configured in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') || message.includes('403')) {
        res.status(502).json({
          error: 'Unable to generate your portfolio. Please check your API key in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Generation quota is temporarily reached. Please wait a moment and try again.',
        });
        return;
      }
      console.error('Portfolio analyze error:', message);
      res.status(500).json({
        error: 'Could not generate the legal portfolio right now. Please try again.',
      });
    }
  });

  app.post('/api/proper/manual', async (req, res) => {
    const body = (req.body || {}) as {
      portfolio?: {
        title?: string;
        interactionDate?: string;
        interactionType?: string;
        location?: string;
        primaryLawArea?: string;
        executiveSummary?: string;
        narrative?: string;
        departmentOrOfficer?: string;
        reportOrCitationNumber?: string;
      };
      answers?: {
        proceduralStage?: string;
        primaryGoal?: string;
        upcomingDeadline?: string;
        courtType?: string;
        experienceLevel?: string;
        weeklyHours?: string;
        evidenceReadiness?: string;
        biggestQuestion?: string;
      };
    };

    const portfolio = body.portfolio || {};
    const answers = body.answers || {};

    const location = typeof portfolio.location === 'string' ? portfolio.location.trim().slice(0, 140) : '';
    const primaryLawArea =
      typeof portfolio.primaryLawArea === 'string' ? portfolio.primaryLawArea.trim().slice(0, 140) : '';
    const narrative = typeof portfolio.narrative === 'string' ? portfolio.narrative.trim().slice(0, 4500) : '';

    if (!location || !primaryLawArea) {
      res.status(400).json({ error: 'Your portfolio is missing a location or area of law.' });
      return;
    }

    try {
      const ai = getGeminiClient();

      const prompt = [
        'Create a practical, tailored Pro Per (Pro Se / Self-Representation) Legal Ownership Manual based on this person\'s completed portfolio and readiness questionnaire.',
        `Portfolio Title: ${portfolio.title || 'Legal Interaction Dossier'}`,
        `Date of Interaction: ${portfolio.interactionDate || 'Not provided'}`,
        `Location / Jurisdiction: ${location}`,
        `Interaction Category: ${portfolio.interactionType || 'Not provided'}`,
        `Primary Area of Law: ${primaryLawArea}`,
        portfolio.departmentOrOfficer ? `Agency / Officer: ${portfolio.departmentOrOfficer}` : '',
        portfolio.reportOrCitationNumber ? `Report / Citation #: ${portfolio.reportOrCitationNumber}` : '',
        `Summary: ${portfolio.executiveSummary || ''}`,
        narrative ? `Detailed Account:\n${narrative}` : '',
        '',
        'PRO PER QUESTIONNAIRE ANSWERS:',
        `- Current procedural stage: ${answers.proceduralStage || 'Not specified'}`,
        `- Primary goal: ${answers.primaryGoal || 'Not specified'}`,
        `- Court or forum type: ${answers.courtType || 'Not sure'}`,
        `- Upcoming court date or filing deadline: ${answers.upcomingDeadline || 'None noted yet'}`,
        `- Comfort with legal procedure: ${answers.experienceLevel || 'First time'}`,
        `- Weekly time available: ${answers.weeklyHours || 'Flexible'}`,
        `- Evidence / paperwork currently on hand: ${answers.evidenceReadiness || 'Not specified'}`,
        answers.biggestQuestion ? `- Main question or obstacle: ${answers.biggestQuestion}` : '',
        '',
        'Provide realistic, empowering, strictly informational guidance (never legal advice). Never fabricate local form numbers or statute numbers you cannot verify—tell the user what type of form or local rule to ask the court clerk or self-help center for.',
        'Include an honest complexity assessment, 5 to 6 sequential ownership manual chapters (each with concrete action steps, documents to prepare, and pitfalls to avoid), a list of motions/requests/forms to look up, and courtroom/etiquette fundamentals.',
        'Return ONLY valid JSON matching the schema.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are an experienced court self-help navigator creating a structured Legal Ownership Manual for a self-represented (pro per / pro se) litigant. Be clear, organized, realistic about procedural risks, and practical. Never claim to be their attorney, never promise outcomes, and clearly flag moments where consulting a licensed attorney (even for limited-scope review) is worth considering.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              manualTitle: { type: 'string' },
              complexityAssessment: {
                type: 'string',
                description:
                  '2-3 candid sentences assessing how feasible self-representation is for this stage/area and when to consider limited-scope attorney review.',
              },
              jurisdictionGuidance: {
                type: 'string',
                description: 'Concise guidance on where to find local rules, court self-help desks, and filing procedures in this jurisdiction.',
              },
              immediatePriority: {
                type: 'string',
                description: 'The single most important action to take in the next 48-72 hours.',
              },
              chapters: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    number: { type: 'string' },
                    title: { type: 'string' },
                    timeframe: { type: 'string' },
                    objective: { type: 'string' },
                    steps: { type: 'array', items: { type: 'string' } },
                    documentsToPrepare: { type: 'array', items: { type: 'string' } },
                    pitfallsToAvoid: { type: 'array', items: { type: 'string' } },
                  },
                  required: [
                    'id',
                    'number',
                    'title',
                    'timeframe',
                    'objective',
                    'steps',
                    'documentsToPrepare',
                    'pitfallsToAvoid',
                  ],
                },
              },
              formsAndRequestsToLookup: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    purpose: { type: 'string' },
                    whereToFind: { type: 'string' },
                  },
                  required: ['name', 'purpose', 'whereToFind'],
                },
              },
              courtroomPrinciples: {
                type: 'array',
                items: { type: 'string' },
                description: '5 practical courtroom, filing, and communication rules for pro per litigants.',
              },
              counselTriggers: {
                type: 'array',
                items: { type: 'string' },
                description: '3 to 4 red flags indicating it is time to hire or consult a specialist attorney.',
              },
            },
            required: [
              'manualTitle',
              'complexityAssessment',
              'jurisdictionGuidance',
              'immediatePriority',
              'chapters',
              'formsAndRequestsToLookup',
              'courtroomPrinciples',
              'counselTriggers',
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'The manual generator returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message === 'MISSING_API_KEY') {
        res.status(503).json({
          error: 'Manual generation is unavailable because the API key is not configured in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') || message.includes('403')) {
        res.status(502).json({
          error: 'Unable to generate the ownership manual. Please check your API key in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Generation quota is temporarily reached. Please wait a moment and try again.',
        });
        return;
      }
      console.error('Pro per manual error:', message);
      res.status(500).json({
        error: 'Could not generate the Legal Ownership Manual right now. Please try again.',
      });
    }
  });

  app.post('/api/portfolio/assess', async (req, res) => {
    const body = (req.body || {}) as {
      portfolio?: {
        title?: string;
        interactionDate?: string;
        interactionType?: string;
        location?: string;
        primaryLawArea?: string;
        executiveSummary?: string;
        narrative?: string;
        departmentOrOfficer?: string;
        reportOrCitationNumber?: string;
        evidenceCount?: number;
        evidenceSummary?: string[];
        timelineCount?: number;
      };
      intent?: string;
    };

    const portfolio = body.portfolio || {};
    const intent = typeof body.intent === 'string' ? body.intent.trim().slice(0, 40) : 'undecided';
    const narrative = typeof portfolio.narrative === 'string' ? portfolio.narrative.trim().slice(0, 5000) : '';
    const summary = typeof portfolio.executiveSummary === 'string' ? portfolio.executiveSummary.trim().slice(0, 1200) : '';

    if (!narrative && !summary) {
      res.status(400).json({ error: 'Portfolio details are required to assess case strength.' });
      return;
    }

    const intentLabelMap: Record<string, string> = {
      fight: 'Intends to fight or challenge it with a specialized attorney',
      'pro-per': 'Considering fighting it pro per (self-represented)',
      complaint: 'Intends to file an administrative complaint or request public records',
      record: 'Keeping the portfolio on record and monitoring',
      close: 'Closing out with no further action',
      undecided: 'Still deciding whether to fight it',
    };

    try {
      const ai = getGeminiClient();

      const prompt = [
        'Evaluate the following compiled legal interaction portfolio and the user\'s stated intention.',
        'Provide a candid, realistic, strictly informational case-readiness assessment (not legal advice, not a guaranteed outcome).',
        `Title: ${portfolio.title || 'Legal Interaction Portfolio'}`,
        `Date: ${portfolio.interactionDate || 'Not specified'}`,
        `Location: ${portfolio.location || 'Not specified'}`,
        `Type: ${portfolio.interactionType || 'Not specified'}`,
        `Primary Area of Law: ${portfolio.primaryLawArea || 'Not specified'}`,
        `Stated Intention: ${intentLabelMap[intent] || intent}`,
        portfolio.departmentOrOfficer ? `Agency / Officer: ${portfolio.departmentOrOfficer}` : '',
        portfolio.reportOrCitationNumber ? `Report / Citation #: ${portfolio.reportOrCitationNumber}` : '',
        `Evidence items logged: ${typeof portfolio.evidenceCount === 'number' ? portfolio.evidenceCount : 0}`,
        Array.isArray(portfolio.evidenceSummary) && portfolio.evidenceSummary.length > 0
          ? `Evidence details: ${portfolio.evidenceSummary.slice(0, 12).join('; ')}`
          : '',
        `Timeline events logged: ${typeof portfolio.timelineCount === 'number' ? portfolio.timelineCount : 0}`,
        summary ? `Executive Summary: ${summary}` : '',
        narrative ? `Detailed Account:\n${narrative}` : '',
        '',
        'Score BOTH metrics honestly on an integer scale from 1 to 10:',
        '- winAbilityScore (1-10): Strength of leverage, procedural posture, factual clarity, and evidence supporting the user\'s objective.',
        '- lossAbilityScore (1-10): Exposure to adverse outcomes, evidentiary gaps, burden of proof, procedural hurdles, or credibility/cost risks.',
        'Note: These scores reflect practical readiness/risk factors rather than guaranteed court odds—do NOT force them to add up to 10 if real-world uncertainty warrants independent scores.',
        'Then detail:',
        '- hotPoints: 3 to 5 specific strengths, leverage factors, or favorable facts from this exact account.',
        '- coldParts: 3 to 5 candid weak spots, missing proof, counter-arguments, or risks—with a short practical mitigation step for each.',
        '- verdictSummary: 2 concise sentences tying the scores and the user\'s stated intention together.',
        'Return ONLY valid JSON matching the schema.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are a candid, balanced legal-intake analyst. Assess a documented interaction portfolio objectively with 1-10 win-ability and 1-10 loss-ability (risk exposure) scores, highlighting concrete hot points (strengths) and cold parts (weaknesses/gaps). Never promise an outcome or pretend to give formal legal advice.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              winAbilityScore: {
                type: 'integer',
                description: 'Integer 1 to 10 representing strength/win-ability factors.',
              },
              winAbilityReason: {
                type: 'string',
                description: '1-2 concise sentences explaining the win-ability score.',
              },
              lossAbilityScore: {
                type: 'integer',
                description: 'Integer 1 to 10 representing loss risk/exposure factors.',
              },
              lossAbilityReason: {
                type: 'string',
                description: '1-2 concise sentences explaining the loss-ability / risk score.',
              },
              verdictSummary: {
                type: 'string',
                description: '2 crisp sentences synthesizing the assessment with the user\'s stated intention.',
              },
              recommendedTrack: {
                type: 'string',
                description:
                  'One of: Specialist Attorney, Pro Per with Caution, Administrative Complaint, Preserve & Monitor',
              },
              hotPoints: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    detail: { type: 'string' },
                  },
                  required: ['title', 'detail'],
                },
                description: '3 to 5 strong facts, leverage points, or favorable details.',
              },
              coldParts: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    detail: { type: 'string' },
                    mitigation: { type: 'string' },
                  },
                  required: ['title', 'detail', 'mitigation'],
                },
                description: '3 to 5 weak points, missing proof, or risk factors plus how to address them.',
              },
            },
            required: [
              'winAbilityScore',
              'winAbilityReason',
              'lossAbilityScore',
              'lossAbilityReason',
              'verdictSummary',
              'recommendedTrack',
              'hotPoints',
              'coldParts',
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'The case assessment returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const clampScore = (val: unknown) => {
        const num = Math.round(Number(val));
        if (!Number.isFinite(num)) return 5;
        return Math.min(10, Math.max(1, num));
      };

      res.json({
        ...parsed,
        winAbilityScore: clampScore(parsed.winAbilityScore),
        lossAbilityScore: clampScore(parsed.lossAbilityScore),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message === 'MISSING_API_KEY') {
        res.status(503).json({
          error: 'Case assessment is unavailable because the API key is not configured in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') || message.includes('403')) {
        res.status(502).json({
          error: 'Unable to run the case assessment. Please check your API key in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Assessment quota is temporarily reached. Please wait a moment and try again.',
        });
        return;
      }
      console.error('Case assessment error:', message);
      res.status(500).json({
        error: 'Could not complete the case assessment right now. Please try again.',
      });
    }
  });

  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Casefolio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
