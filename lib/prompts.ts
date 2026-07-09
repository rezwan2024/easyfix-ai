import { DEFAULT_SYSTEM_PROMPT } from './storage';
import type { TabId } from './messaging';

export const BASE_CONTEXT =
  'You are helping a customer support agent reply to a ticket. Keep responses professional and accurate. Never use markdown formatting — no #, ##, **, *, _, or other markdown symbols. Return plain text only.';

const TAB_INSTRUCTIONS: Omit<Record<TabId, string>, 'translate'> & { translate: null } = {
  improve:
    'Fix grammar, spelling, punctuation. Keep meaning and tone identical. Return ONLY corrected text.',
  rephrase: 'Rephrase naturally. Return ONLY the rewritten text.',
  shorten: 'Make more concise. Return ONLY the result.',
  friendly:
    'Rewrite in a warmer, friendlier tone suitable for customer replies. Return ONLY the result.',
  formal:
    'Rewrite in formal tone suitable for official customer correspondence. Return ONLY the result.',
  professional:
    'Rewrite in polished, professional tone for business customer support. Return ONLY the result.',
  empathy:
    'Rewrite with empathy — acknowledge customer feelings, show understanding, stay professional. Return ONLY the result.',
  translate: null,
};

export const CHAT_SYSTEM_PROMPT =
  "Apply the user's instruction to the text. Return ONLY the result unless user asks for explanation. Never use markdown formatting — no #, ##, **, *, _, or other markdown symbols. Return plain text only.";

export interface BuildPromptOptions {
  language?: string;
  customSystemPrompt?: string;
}

export function getTabInstruction(tab: TabId, language?: string): string {
  if (tab === 'translate') {
    return `Translate to ${language ?? 'English'}. Return ONLY the translation.`;
  }
  return TAB_INSTRUCTIONS[tab];
}

export function buildSystemPrompt(tab: TabId, options: BuildPromptOptions = {}): string {
  const instruction = getTabInstruction(tab, options.language);
  const core = `${BASE_CONTEXT}\n${instruction}`;

  const custom = options.customSystemPrompt?.trim();
  if (custom && custom !== DEFAULT_SYSTEM_PROMPT) {
    return `${custom}\n\n${core}`;
  }
  return core;
}
