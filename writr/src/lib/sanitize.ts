import { MAX_EXTRACTED_CHARS } from "@/constants/sourcehandler";

const UNICODE_EXOTIC_SPACE_REGEX = /[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g;
const HTML_COMMENT_REGEX = /<!--[\s\S]*?-->/g;
const ACTIVE_HTML_BLOCK_REGEX = /<(script|style|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1>/gi;
const ACTIVE_HTML_TAG_REGEX = /<\/?(script|style|iframe|object|embed)\b[^>]*>/gi;
const LLM_CONTROL_TOKEN_REGEX =
  /<\|(?:im_start|im_end|endoftext|eot_id|start_header_id|end_header_id|system|user|assistant|tool_call|tool_response)\|>|<<\/?SYS>>|\[\/?INST\]/g;

const WIN32_FORBIDDEN_REGEX = /[<>:"/\\|?*]+/g;
const WIN32_RESERVED_NAME_REGEX = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;
const MAX_FILENAME_LENGTH = 120;

const SINGLE_INVISIBLE_CODEPOINTS: ReadonlySet<number> = new Set([
  0x00ad, // soft hyphen
  0x034f, // combining grapheme joiner
  0x061c, // arabic letter mark
  0x180e, // mongolian vowel separator
  0xfeff, // zero-width no-break space / BOM
]);

function isHiddenOrSmuggledCodePoint(cp: number): boolean {
  if (SINGLE_INVISIBLE_CODEPOINTS.has(cp)) return true;
  if (cp >= 0x200b && cp <= 0x200f) return true; // zero-width & LRM/RLM
  if (cp >= 0x202a && cp <= 0x202e) return true; // bidi embedding/override
  if (cp >= 0x2060 && cp <= 0x2069) return true; // invisible operators & bidi isolates
  if (cp >= 0xfe00 && cp <= 0xfe0f) return true; // variation selectors
  return (cp >= 0xe0000 && cp <= 0xe007f) || (cp >= 0xe0100 && cp <= 0xe01ef); // Unicode tag smuggling
}

function stripControlAndHiddenChars(input: string, preserveNewlinesAndTabs: boolean): string {
  let out = "";
  for (const ch of input) {
    const cp = ch.codePointAt(0) ?? 0;
    const isAllowedWhitespace = preserveNewlinesAndTabs && (cp === 0x09 || cp === 0x0a);
    const isControl = cp < 0x20 || (cp >= 0x7f && cp <= 0x9f);
    if ((isAllowedWhitespace || !isControl) && !isHiddenOrSmuggledCodePoint(cp)) {
      out += ch;
    }
  }
  return out;
}

export function sanitizeTextForRag(text: string, maxChars = MAX_EXTRACTED_CHARS): string {
  const normalizedNewlines = text
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u2028\u2029]/g, "\n");

  const withoutPayloads = normalizedNewlines
    .replace(HTML_COMMENT_REGEX, "")
    .replace(ACTIVE_HTML_BLOCK_REGEX, "")
    .replace(ACTIVE_HTML_TAG_REGEX, "")
    .replace(LLM_CONTROL_TOKEN_REGEX, "");

  const withoutHidden = stripControlAndHiddenChars(withoutPayloads, true)
    .replace(UNICODE_EXOTIC_SPACE_REGEX, " ")
    .replace(/\n{3,}/g, "\n\n");

  if (withoutHidden.length > maxChars) {
    throw new Error(`Extracted content exceeds maximum length of ${maxChars} characters.`);
  }

  return withoutHidden;
}

export function normalizeIngestedText(text: string, maxChars: number): string {
  return sanitizeTextForRag(text, maxChars);
}

export function sanitizeExportFilename(rawName: string): string {
  const noControl = stripControlAndHiddenChars(rawName.normalize("NFC"), false);
  const segments = noControl.split(/[\\/]+/).filter((part) => part.length > 0 && part !== "..");
  const leaf = segments[segments.length - 1] ?? "";
  const cleaned = leaf
    .replace(WIN32_FORBIDDEN_REGEX, "_")
    .replace(/[. ]+$/g, "")
    .replace(/^\.+/, "");

  if (!cleaned) {
    return "untitled";
  }

  const safeName = WIN32_RESERVED_NAME_REGEX.test(cleaned) ? `_${cleaned}` : cleaned;
  return safeName.slice(0, MAX_FILENAME_LENGTH);
}
