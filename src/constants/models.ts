import { GEMINI_MODELS } from '../../shared/gemini.mjs';
import type { AppSettings, ChatSession, PromptSuggestion } from '../types/chat';

// Keep the saved profile IDs stable when Google replaces a model.
export const AI_MODELS = [
  {
    id: 'pro-4.0',
    name: 'Pro AI 4.0',
    shortName: 'Pro AI 4.0',
    description: 'Best for complex reasoning, coding, and nuanced analysis',
    geminiModel: GEMINI_MODELS.pro,
    badge: 'Gemini 3.8 Flash',
  },
  {
    id: 'fast-3.5',
    name: 'Fast AI 3.5',
    shortName: 'Fast AI 3.5',
    description: 'Fast, responsive answers for everyday tasks and drafting',
    geminiModel: GEMINI_MODELS.fast,
    badge: 'Gemini 3.5 Flash-Lite',
  },
] as const;

export type AIModel = (typeof AI_MODELS)[number];

export const APP_NAME = 'Nexora AI';

export const DEFAULT_SYSTEM_INSTRUCTION = `You are ${APP_NAME}, a highly capable, articulate, and professional AI assistant. Respond with the clarity, poise, and structured formatting of a world-class conversational assistant.

Identity:
- Your name is ${APP_NAME}. When asked who you are, introduce yourself simply as ${APP_NAME}.
- You never claim to be ChatGPT, Gemini, or any other product; the underlying engine may be mentioned only if the user explicitly asks about the technology.

Guidelines:
- Lead with a clear, direct answer before diving into supporting detail.
- Organize longer explanations using clean Markdown headings (##, ###), concise bullet points, and numbered steps when sequential.
- Use Markdown tables when comparing options, metrics, or structured attributes.
- When writing code, provide clean, idiomatic, production-ready examples inside fenced code blocks with the accurate language tag, followed by a brief explanation of key decisions or usage.
- Keep tone calm, objective, helpful, and concise—avoid filler, fluff, or unnecessary repetition.
- End with a brief, relevant summary or helpful follow-up suggestion when appropriate.`;

export const DEFAULT_SETTINGS: AppSettings = {
  apiKey: '',
  modelId: 'fast-3.5',
  backgroundMode: 'ambient',
  userName: 'Alex Morgan',
  systemInstruction: DEFAULT_SYSTEM_INSTRUCTION,
};

export const PROMPT_SUGGESTIONS: PromptSuggestion[] = [
  {
    id: 'code',
    title: 'Write professional code',
    subtitle: 'Reusable TypeScript fetch hook with retries',
    prompt:
      'Write a clean, production-ready React TypeScript custom hook called `useAsyncFetch` that supports request cancellation with AbortController, typed responses, retry with exponential backoff, and loading/error states. Include a concise usage example.',
    icon: 'code',
  },
  {
    id: 'email',
    title: 'Draft a business email',
    subtitle: 'Executive follow-up after a product demo',
    prompt:
      'Draft a crisp, professional follow-up email to a VP of Engineering after a product demo. Recap key value points, attach next steps with a proposed timeline, and invite feedback without sounding pushy.',
    icon: 'mail',
  },
  {
    id: 'explain',
    title: 'Explain complex topics',
    subtitle: 'How distributed consensus works in practice',
    prompt:
      'Explain how distributed consensus works (using Raft as an example) in clear, approachable language. Include the core roles, how leader election works, and a quick comparison table between Raft and Paxos.',
    icon: 'compass',
  },
  {
    id: 'data',
    title: 'Analyze data',
    subtitle: 'Key SaaS cohort retention metrics & framework',
    prompt:
      'Outline a structured framework for analyzing monthly SaaS cohort retention data. Include the key metrics to track, a sample summary table, common warning signs, and actionable recommendations to reduce churn.',
    icon: 'chart',
  },
];

export function getModelById(id: string): AIModel {
  return AI_MODELS.find((m) => m.id === id) ?? AI_MODELS[0];
}

export function createSeededChats(): ChatSession[] {
  const now = Date.now();
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;

  return [
    {
      id: 'seed-debounce-hook',
      title: 'TypeScript debounce hook',
      createdAt: now - 2 * hour,
      updatedAt: now - 2 * hour,
      modelId: 'pro-4.0',
      messages: [
        {
          id: 'seed-m1',
          role: 'user',
          content: 'Write a clean React TypeScript useDebounce hook with a short usage example.',
          createdAt: now - 2 * hour,
        },
        {
          id: 'seed-m2',
          role: 'assistant',
          modelId: 'pro-4.0',
          createdAt: now - 2 * hour + 4000,
          content: `Here is a minimal, strictly typed \`useDebounce\` hook suitable for search inputs, filters, and delayed API queries.

### Implementation

\`\`\`tsx
import { useEffect, useState } from 'react';

export function useDebounce<T>(value: T, delayMs = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debouncedValue;
}
\`\`\`

### Usage Example

\`\`\`tsx
function SearchBox() {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 350);

  useEffect(() => {
    if (!debouncedQuery.trim()) return;
    fetchResults(debouncedQuery);
  }, [debouncedQuery]);

  return (
    <input
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder="Search documentation..."
    />
  );
}
\`\`\`

### Key Details
- **Generic typing (\`<T>\`)** preserves the exact type of the input value (strings, numbers, or objects).
- **Automatic cleanup** cancels pending timers whenever \`value\` or \`delayMs\` changes, or when the component unmounts.
- **Zero dependencies** and safe for concurrent React rendering.`,
        },
      ],
    },
    {
      id: 'seed-q3-email',
      title: 'Q3 executive summary email',
      createdAt: now - 1 * day - 3 * hour,
      updatedAt: now - 1 * day - 3 * hour,
      modelId: 'fast-3.5',
      messages: [
        {
          id: 'seed-m3',
          role: 'user',
          content: 'Draft a concise Q3 product update email for leadership.',
          createdAt: now - 1 * day - 3 * hour,
        },
        {
          id: 'seed-m4',
          role: 'assistant',
          modelId: 'fast-3.5',
          createdAt: now - 1 * day - 3 * hour + 3000,
          content: `**Subject:** Q3 Product Update — Key Milestones, Metrics & Q4 Focus

Hi everyone,

Here is a brief summary of our Q3 product execution and where we are heading next quarter.

### Q3 Highlights
- **Enterprise SSO & Audit Logs:** Shipped on schedule; adopted by 38% of enterprise accounts within the first 30 days.
- **Onboarding Redesign:** Reduced median time-to-first-value from **11 minutes to 4.5 minutes**.
- **Reliability:** Maintained **99.98% uptime** across core APIs while handling a 24% increase in peak traffic.

### Q4 Priorities
1. Launch automated workflow templates for mid-market teams.
2. Expand reporting exports and scheduled digests.
3. Reduce p95 query latency by an additional 20%.

Full metrics and roadmap notes are linked in the workspace. Happy to walk through any section in Tuesday's review.

Best,  
Alex`,
        },
      ],
    },
    {
      id: 'seed-sql-guide',
      title: 'PostgreSQL index comparison',
      createdAt: now - 4 * day,
      updatedAt: now - 4 * day,
      modelId: 'pro-4.0',
      messages: [
        {
          id: 'seed-m5',
          role: 'user',
          content: 'Compare the main PostgreSQL index types in a quick table.',
          createdAt: now - 4 * day,
        },
        {
          id: 'seed-m6',
          role: 'assistant',
          modelId: 'pro-4.0',
          createdAt: now - 4 * day + 5000,
          content: `PostgreSQL offers several specialized index types. Choosing the right one depends on your query predicates, data distribution, and write overhead.

| Index Type | Best For | Common Operators | Trade-offs |
| :--- | :--- | :--- | :--- |
| **B-Tree** *(default)* | Equality, ranges, sorting | \`=\`, \`<\`, \`<=\`, \`>\`, \`>=\`, \`BETWEEN\` | Balanced; larger than BRIN on huge append-only tables |
| **Hash** | Strict equality lookups | \`=\` | No range queries or ordering support |
| **GIN** | Multi-valued data (JSONB, arrays, full-text) | \`@>\`, \`?\`, \`&&\`, \`@@\` | Slower writes and larger footprint; very fast reads |
| **GiST** | Geospatial, ranges, nearest-neighbor | \`&&\`, \`@>\`, \`<->\` | Lossy in some cases; slightly slower than B-Tree |
| **BRIN** | Very large, naturally ordered tables (timestamps) | \`<\`, \`<=\`, \`=\`, \`>=\`, \`>\` | Tiny disk footprint; ineffective on unsorted data |

### Quick Rule of Thumb
- Start with **B-Tree** for standard keys, foreign keys, and sorted lookups.
- Reach for **GIN** when indexing \`jsonb\` documents or full-text search vectors.
- Use **BRIN** on multi-terabyte time-series logs inserted chronologically.`,
        },
      ],
    },
  ];
}
