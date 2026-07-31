// Shared recovery helpers for Groq's `response_format: json_object` failure
// modes with gpt-oss-120b. Two distinct bugs confirmed in production so far:
//
// 1. The model quotes a short phrase for emphasis (the "now" factor, a
//    "book, sign, pay in 60 seconds" tagline) with a literal `"` instead of
//    escaping it — one stray quote inside a string value breaks the JSON.
// 2. Near the end of a long generation the model sometimes garbles its own
//    closing tokens — e.g. writing `.\"}\"}` instead of `."]}` — leaving the
//    array/object unclosed even though every point up to that was written
//    correctly and completely.
//
// Both trip Groq's server-side json_object validator into rejecting the
// ENTIRE response with HTTP 400 `json_validate_failed`, even though the
// model's actual answer was complete and good. The error body still hands
// that answer back verbatim as `failed_generation` — parseModelJSON() and
// tryRecoverFailedGeneration() exist to salvage it instead of throwing it
// away and showing the user an error for a generation that actually worked.

/** Best-effort fix for bug #1 above. Walks the text tracking whether we're
 *  inside a JSON string; a `"` only counts as a real delimiter if it's
 *  escaped, at the very end of the text, or the next non-whitespace
 *  character is a JSON structural character (`:` `,` `}` `]`) AND — for a
 *  comma specifically — what follows actually looks like the start of a new
 *  JSON token rather than more English prose (handles "book, sign, pay",
 *  which resonates... where the comma is mid-sentence, not a JSON
 *  separator). Any other `"` hit while already inside a string is a rogue
 *  internal quote and gets swapped for a single quote. */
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
        isDelimiter = true;
      } else if (next === ",") {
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

function computeBracketState(text: string): { stack: string[]; inString: boolean } {
  const stack: string[] = [];
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === "\\") {
        i++;
        continue;
      }
      if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{" || ch === "[") stack.push(ch);
    else if (ch === "}") {
      if (stack[stack.length - 1] === "{") stack.pop();
    } else if (ch === "]") {
      if (stack[stack.length - 1] === "[") stack.pop();
    }
  }
  return { stack, inString };
}

function closeStack(stack: string[]): string {
  let suffix = "";
  for (let i = stack.length - 1; i >= 0; i--) suffix += stack[i] === "{" ? "}" : "]";
  return suffix;
}

/** Best-effort fix for bug #2 above — the model garbling its own closing
 *  tokens at the end of a long generation. Walks backward from the end of
 *  the text looking for the last point where the JSON was cleanly complete
 *  (a string, number, or container just closed, and we're not mid-string),
 *  truncates there, and auto-closes whatever containers were still open at
 *  that point. This sacrifices only the garbled tail — usually a handful of
 *  characters — while keeping every point the model actually finished
 *  writing. Bounded to the last 4000 characters so a badly broken response
 *  can't turn into a slow scan. */
export function tryStructuralRepair<T>(text: string): T | null {
  const minCut = Math.max(0, text.length - 4000);
  for (let cut = text.length; cut > minCut; cut--) {
    const lastChar = text[cut - 1];
    if (!(lastChar === '"' || lastChar === "}" || lastChar === "]" || /[0-9]/.test(lastChar))) continue;
    const slice = text.slice(0, cut);
    const { stack, inString } = computeBracketState(slice);
    if (inString || stack.length === 0) continue;
    try {
      return JSON.parse(slice + closeStack(stack)) as T;
    } catch {
      continue;
    }
  }
  return null;
}

/** Runs the full recovery chain against a blob of text that's supposed to
 *  be (or contain) a JSON object: strip ```json fences, slice to the
 *  outermost {...}, then try a raw parse, a quote-repaired parse, and
 *  structural (bracket-balance) repair on both — in that order, cheapest
 *  and least-lossy first. Returns null only if every stage fails. */
export function parseModelJSON<T>(content: string): T | null {
  let text = content.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) text = fenced[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  const slice = start >= 0 && end > start ? text.slice(start, end + 1) : text;

  try {
    return JSON.parse(slice) as T;
  } catch {
    // fall through
  }
  const quoteRepaired = repairUnescapedQuotes(slice);
  try {
    return JSON.parse(quoteRepaired) as T;
  } catch {
    // fall through
  }
  const structural = tryStructuralRepair<T>(slice);
  if (structural) return structural;
  return tryStructuralRepair<T>(quoteRepaired);
}

/** Pulls the model's actual answer back out of a Groq `json_validate_failed`
 *  400 (as surfaced by aiProxy's `ai-proxy error 400: {...}` Error message)
 *  and runs it through the full recovery chain. Returns null if the error
 *  isn't this shape, the body isn't parseable JSON, or `failed_generation`
 *  is empty/still unparseable after every repair stage — callers should
 *  fall back to their normal error handling in that case. */
export function tryRecoverFailedGeneration<T>(errorMessage: string): T | null {
  const idx = errorMessage.indexOf("{");
  if (idx < 0) return null;
  try {
    const body = JSON.parse(errorMessage.slice(idx)) as {
      error?: { code?: string; failed_generation?: string };
    };
    const raw = body?.error?.failed_generation;
    if (!raw || !raw.trim()) return null;
    const recovered = parseModelJSON<T>(raw);
    if (!recovered) {
      console.error("[aiJsonRepair] failed_generation present but still unparseable after every repair stage. Raw:", raw);
    }
    return recovered;
  } catch {
    return null;
  }
}
