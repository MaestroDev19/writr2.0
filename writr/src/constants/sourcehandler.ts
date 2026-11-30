export const MAX_WEB_BYTES = 5 * 1024 * 1024;
export const WEB_FETCH_TIMEOUT_MS = 15_000;
export const ALLOWED_PROTOCOLS = ["http:", "https:"] as const;

export const BLOCKED_HOST_REGEXES: readonly RegExp[] = [
  /^(.+\.)?localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^\[?::1\]?$/i,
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
