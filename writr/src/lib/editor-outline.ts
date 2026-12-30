export interface OutlineHeading {
  readonly id: string;
  readonly level: 1 | 2 | 3;
  readonly text: string;
  readonly lineNumber: number;
  readonly charOffset: number;
}

const HEADING_PATTERN = /^(#{1,3})\s+(.+?)\s*#*\s*$/;
const FENCE_PATTERN = /^\s*```/;

function toHeadingLevel(hashes: string): 1 | 2 | 3 {
  if (hashes.length === 1) return 1;
  if (hashes.length === 2) return 2;
  return 3;
}

/**
 * Extracts ATX headings (`#`, `##`, `###`) outside fenced code blocks in document order.
 *
 * Postconditions:
 * - Returned headings are strictly increasing in `charOffset` and `lineNumber`.
 * - Every heading has `level` in `{1, 2, 3}` and non-empty trimmed `text`.
 * - `content.slice(heading.charOffset)` begins at the heading's source line.
 */
export function extractDocumentOutline(content: string): readonly OutlineHeading[] {
  if (!content) return [];

  const headings: OutlineHeading[] = [];
  const lines = content.split("\n");
  let offset = 0;
  let inFence = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    if (FENCE_PATTERN.test(line)) {
      inFence = !inFence;
      offset += line.length + 1;
      continue;
    }

    if (!inFence) {
      const match = HEADING_PATTERN.exec(line);
      if (match?.[1] && match[2]) {
        const text = match[2].trim();
        if (text.length > 0) {
          headings.push({
            id: `h-${i + 1}-${offset}`,
            level: toHeadingLevel(match[1]),
            text,
            lineNumber: i + 1,
            charOffset: offset,
          });
        }
      }
    }

    offset += line.length + 1;
  }

  return headings;
}
