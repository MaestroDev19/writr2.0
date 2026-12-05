const BIDI_OVERRIDE_REGEX = /[\u202A-\u202E\u2066-\u2069]/g;
const WIN32_FORBIDDEN_REGEX = /[<>:"/\\|?*]+/g;
const WIN32_RESERVED_NAME_REGEX = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;
const MAX_FILENAME_LENGTH = 120;

function stripControlChars(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) {
      out += input[i];
    }
  }
  return out;
}

export function normalizeIngestedText(text: string, maxChars: number): string {
  const cleaned = text.normalize("NFC").split("\0").join("").replace(BIDI_OVERRIDE_REGEX, "");

  if (cleaned.length > maxChars) {
    throw new Error(`Extracted content exceeds maximum length of ${maxChars} characters.`);
  }

  return cleaned;
}

export function sanitizeExportFilename(rawName: string): string {
  const noControl = stripControlChars(rawName.normalize("NFC")).replace(BIDI_OVERRIDE_REGEX, "");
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
