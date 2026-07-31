// Shared recovery helpers for a specific, now-confirmed Groq failure mode:
// gpt-oss-120b, when asked for punchy/specific copy, likes to quote short
// phrases for emphasis (the "now" factor, a "book, sign, pay in 60 seconds"
// tagline) using a literal `"` instead of escaping it as `\"`. That single
// stray quote is enough for Groq's `response_format: json_object` validator
// to reject the ENTIRE response server-side — HTTP 400, code
// `json_validate_failed` — even though the model's actual answer was
// complete and otherwise fine. The error body still hands back that answer
// verbatim as `failed_generation`, so instead of discarding it, salvage it.

/** Best-effort fix for the "quoted phrase inside a JSON string value" bug.
 *  Walks the text tracking whether we're inside a JSON string; a `"` only
 *  counts as a real delimiter if it's escaped, at the very end of the text,
 *  or the next non-whitespace character is a JSON structural character
 *  (`:` `,` `}` `]`). Any other `"` encountered while already inside a
 *  string is a rogue internal quote — usually emphasis or a quoted phrase —
 *  and gets swapped for a single quote so it can't prematurely close the
 *  string or break the surrounding structure. */
export function repairUnescapedQuotes(text: string): string {
  let out = "";
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\\" && inString) {
      out += ch + (text[i + 1] ?? "");
      i++;
      continue;
    }
    if (ch === '"') {
      if (!inString) {
        inString = true;
        out += ch;
        continue;
      }
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j])) j++;
      const next = text[j];
      let isDelimiter: boolean;
      if (next === undefined || next === "}" || next === "]" || next === ":") {
        // Unambiguous: end of text, closing a container, or closing a key.
        isDelimiter = true;
      } else if (next === ",") {
        // Ambiguous — a comma follows both a real end-of-value quote AND a
        // quoted phrase mid-sentence ("book, sign, pay", which resonates...).
        // Only trust it if what follows the comma actually looks like the
        // start of a new JSON token (another string, a nested value, a
        // number, or a literal) rather than more English prose.
        let k = j + 1;
        while (k < text.length && /\s/.test(text[k])) k++;
        const after = text.slice(k, k + 5);
        isDelimiter = /^["{[\-\d]/.test(after) || /^(true|false|null)\b/.test(after);
      } else {
        isDelimiter = false;
      }
      if (isDelimiter) {
        inString = false;
        out += ch;
      } else {
        out += "'";
      }
      continue;
    }
    out += ch;
  }
  return out;
}

/** Pulls the model's actual answer back out of a Groq `json_validate_failed`
 *  400 (as surfaced by aiProxy's `ai-proxy error 400: {...}` Error message)
 *  and parses it, repairing stray internal quotes if a raw parse fails.
 *  Returns null if the error isn't this shape, the body isn't parseable
 *  JSON, or `failed_generation` is empty/still unparseable after repair —
 *  callers should fall back to their normal error handling in that case. */
export function tryRecoverFailedGeneration<T>(errorMessage: string): T | null {
  const idx = errorMessage.indexOf("{");
  if (idx < 0) return null;
  try {
    const body = JSON.parse(errorMessage.slice(idx)) as {
      error?: { code?: string; failed_generation?: string };
    };
    const raw = body?.error?.failed_generation;
    if (!raw || !raw.trim()) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      try {
        return JSON.parse(repairUnescapedQuotes(raw)) as T;
      } catch (err) {
        console.error("[aiJsonRepair] failed_generation present but still unparseable after repair. Raw:", raw);
        return null;
      }
    }
  } catch {
    return null;
  }
}
