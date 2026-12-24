export const WORD_LIMIT = 14;

const SUMMARY_FORMS = '"Verb object.", "Verb object to purpose." or "Object now effect."';
const WARNING_FORMS = '"Object will effect.", "Object will effect if cause." or "Object will effect without missing thing."';

const PUNCTUATION = /[,;:()\u2013\u2014\u2026]|--|\s-\s/;
const JOINERS = /\b(so|because|which|meaning|but|since|while|although|whereas)\b/i;
const CONDITIONS = /\b(if|when|unless|until|without)\b/i;
const VAGUE_SUBJECT = /^(this|that|these|those|it|they|there)\b/i;
const PASSIVE = /\b(?:is|are|was|were|be|been|being|gets?) (?:\w{2,}ed|broken|built|chosen|given|hidden|kept|lost|made|overwritten|sent|shown|taken|thrown|written)\b/i;

/** Code names count as one word, and nothing inside the backticks is checked. */
const maskCode = (text: string) => text.replace(/`[^`]+`/g, "CODE");

function commonFault(text: string): string | undefined {
  if (/\n/.test(text) || /[.!?]\s/.test(text)) return "write one sentence";
  if (!text.endsWith(".")) return "end with a full stop";
  if (!/^[A-Z0-9]/.test(text)) return "start with a capital letter or a code name";
  const mark = PUNCTUATION.exec(text);
  if (mark) return `remove "${mark[0].trim()}", punctuation can't join two thoughts`;
  const joiner = JOINERS.exec(text);
  if (joiner) return `remove "${joiner[0]}" and what it adds`;
  if (VAGUE_SUBJECT.test(text)) return "name the thing it is about";
  const words = text.split(/\s+/).length;
  if (words > WORD_LIMIT) return `${words} words, the limit is ${WORD_LIMIT}`;
  return undefined;
}

/** Why a summary of a change isn't in an allowed form, or undefined when it is. */
export function summaryFault(raw: string): string | undefined {
  const text = maskCode(raw);
  const fault = commonFault(text);
  if (fault) return fault;
  const condition = CONDITIONS.exec(text);
  if (condition) return `remove "${condition[0]}", write ${SUMMARY_FORMS}`;
  if (PASSIVE.test(text)) return `use the active voice, ${SUMMARY_FORMS}`;
  const verbFirst = /^[A-Z][a-z-]*s \S/.test(text);
  const now = /^\S.* now \S/.test(text);
  return verbFirst || now ? undefined : `write ${SUMMARY_FORMS}`;
}

/** Why a warning isn't in an allowed form, or undefined when it is. */
export function warningFault(raw: string): string | undefined {
  const text = maskCode(raw);
  const fault = commonFault(text);
  if (fault) return fault;
  const parts = /^(.+?) will (.+?)(?: (?:if|without) (.+))?\.$/.exec(text);
  if (!parts) return `write ${WARNING_FORMS}`;
  const [, subject, effect, cause = ""] = parts as unknown as [string, string, string, string?];
  if ([subject, effect, cause].some((part) => CONDITIONS.test(part) || /\bwill\b/.test(part))) return `write ${WARNING_FORMS}`;
  if (/^need\b/.test(effect)) return "say what goes wrong, not how to fix it";
  if (PASSIVE.test(effect)) return `use the active voice, ${WARNING_FORMS}`;
  return undefined;
}
