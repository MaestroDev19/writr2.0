export const MAX_WEB_BYTES = 5 * 1024 * 1024;
export const MAX_EXTRACTED_CHARS = 2_000_000;
export const WEB_FETCH_TIMEOUT_MS = 15_000;
export const ALLOWED_PROTOCOLS = ["http:", "https:"] as const;

export const ALLOWED_HTML_MIME_TYPES = new Set(["text/html", "application/xhtml+xml"]);

export const BLOCKED_HOST_REGEXES: readonly RegExp[] = [
  /^(.+\.)?localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^\[?::1\]?$/i,
  /^\[?fc[0-9a-f]{2}:/i,
  /^\[?fd[0-9a-f]{2}:/i,
  /^\[?fe[89ab][0-9a-f]:/i,
  /^\[?::ffff:/i,
];

export const BLOCK_TAGS = new Set([
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "P",
  "LI",
  "BLOCKQUOTE",
  "PRE",
]);
