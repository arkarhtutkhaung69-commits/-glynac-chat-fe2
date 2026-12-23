export interface Citation {
  id: string;
  label: string;
  title: string;
  excerpt: string;
  url: string;
}

export interface AttachedFile {
  id: string;
  name: string;
  size: string;
  type: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  attachments?: AttachedFile[];
  citations?: Citation[];
  feedback?: 'up' | 'down' | null;
}

export interface ChatThread {
  id: string;
  title: string;
  updatedAt: number;
  pinned?: boolean;
  messages: Message[];
}

export const COMPLIANCE_CITATIONS: Record<string, Citation> = {
  'FINRA-2210': {
    id: 'FINRA-2210',
    label: 'FINRA Rule 2210 § 4',
    title: 'Communications with the Public — Content Standards',
    excerpt:
      'No member may predict or project performance, imply that past performance will recur, or make any exaggerated or unwarranted claim, opinion, or forecast.',
    url: 'https://www.finra.org/rules-guidance/rulebooks/finra-rules/2210',
  },
  'SEC-206': {
    id: 'SEC-206',
    label: 'SEC Rule 206(4)-1',
    title: 'Investment Adviser Marketing Rule',
    excerpt:
      'An advertisement may not include any untrue statement of a material fact, or omit a material fact necessary to make the statement not misleading.',
    url: 'https://www.sec.gov/rules/final/2020/ia-5653.pdf',
  },
  'FINRA-3110': {
    id: 'FINRA-3110',
    label: 'FINRA Rule 3110',
    title: 'Supervision & Recordkeeping Obligations',
    excerpt:
      'Each member shall establish and maintain a system to supervise the activities of each associated person that is reasonably designed to achieve compliance.',
    url: 'https://www.finra.org/rules-guidance/rulebooks/finra-rules/3110',
  },
};

export const SUGGESTED_PROMPTS = [
  'Check investment agreement for guaranteed return clauses',
  'Summarize FINRA Rule 2210 marketing compliance requirements',
  'Review client onboarding disclosure for SEC Rule 206(4)-1 alignment',
  'Draft a compliance supervisory checklist for retail communications',
];
