export const CHUNK_SIZE_CHARS = 1600;
export const CHUNK_OVERLAP_CHARS = 200;

export const SECTION_SPLIT_REGEX =
  /\n(?=#{1,6}\s)|^\s*(?:\*\s*\*\s*\*+|-\s*-\s*-+|_\s*_\s*_+)\s*$/m;
export const FIRST_HEADING_REGEX = /^#{1,6}\s+(.+)/;
