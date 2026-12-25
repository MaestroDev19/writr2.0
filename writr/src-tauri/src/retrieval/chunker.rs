use std::fmt;

use julienne::{MarkdownChunker, SemchunkSplitter};
use markdownify::MarkdownifyInput;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::retrieval::replace::ChunkPayload;

const DEFAULT_MAX_CHUNK_CHARS: usize = 1_200;
const DEFAULT_OVERLAP_CHARS: usize = 120;
const CHARS_PER_TOKEN: usize = 4;

/// Configuration for the two-stage Markdown + Semchunk pipeline.
///
/// # Preconditions
/// - `max_chunk_chars > 0`
/// - `overlap_chars < max_chunk_chars`
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChunkerConfig {
    pub max_chunk_chars: usize,
    pub overlap_chars: usize,
}

impl Default for ChunkerConfig {
    fn default() -> Self {
        Self {
            max_chunk_chars: DEFAULT_MAX_CHUNK_CHARS,
            overlap_chars: DEFAULT_OVERLAP_CHARS,
        }
    }
}

/// Source payload entering the unified ingestion + chunking pipeline.
///
/// Drafts/chapters, Story Bible docs, and `.md` files use `Markdown` (no `markdownify` pass).
/// Non-markdown files (`.docx`, `.html`, `.pptx`, `.xlsx`, `.csv`, `.odt`) use `BinaryFile`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum DocumentInput {
    Markdown(String),
    PlainText(String),
    BinaryFile {
        id: String,
        ext: String,
        bytes: Vec<u8>,
    },
}

/// Dual representation for persistence + retrieval:
/// - `markdown`: canonical Markdown for editor/display storage (tags preserved).
/// - `clean_text`: syntax-stripped prose for clean full-document storage.
/// - `chunks`: clean-text chunks ready for `ReplaceRequest` / FTS5 / LLM context.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IngestedDocument {
    pub markdown: String,
    pub clean_text: String,
    pub chunks: Vec<ChunkPayload>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ChunkerError {
    InvalidConfig(&'static str),
    MarkdownifyFailed(String),
    SplitFailed(String),
}

impl fmt::Display for ChunkerError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidConfig(msg) => write!(f, "invalid chunker config: {msg}"),
            Self::MarkdownifyFailed(msg) => write!(f, "markdown conversion failed: {msg}"),
            Self::SplitFailed(msg) => write!(f, "chunk splitting failed: {msg}"),
        }
    }
}

impl std::error::Error for ChunkerError {}

fn validate_config(config: ChunkerConfig) -> Result<(), ChunkerError> {
    if config.max_chunk_chars == 0 {
        return Err(ChunkerError::InvalidConfig("max_chunk_chars must be > 0"));
    }
    if config.overlap_chars >= config.max_chunk_chars {
        return Err(ChunkerError::InvalidConfig(
            "overlap_chars must be smaller than max_chunk_chars",
        ));
    }
    Ok(())
}

/// Converts any supported `DocumentInput` to Markdown.
/// Skips `markdownify` for `Markdown` and `PlainText` so tags stay intact and prose isn't fenced.
pub fn to_markdown(input: DocumentInput) -> Result<String, ChunkerError> {
    match input {
        DocumentInput::Markdown(text) | DocumentInput::PlainText(text) => Ok(text),
        DocumentInput::BinaryFile { id, ext, bytes } => {
            let normalized_ext = ext.trim().trim_start_matches('.').to_lowercase();
            if matches!(normalized_ext.as_str(), "md" | "markdown" | "txt") {
                return String::from_utf8(bytes)
                    .map_err(|err| ChunkerError::MarkdownifyFailed(err.to_string()));
            }
            let mut mf = MarkdownifyInput::from_bytes(bytes, id)
                .map_err(|err| ChunkerError::MarkdownifyFailed(err.to_string()))?;
            if !normalized_ext.is_empty() {
                mf.set_ext(normalized_ext);
            }
            mf.convert()
                .map_err(|err| ChunkerError::MarkdownifyFailed(err.to_string()))
        }
    }
}

/// Strips inline Markdown links/images (`[label](url)` -> `label`, `![alt](url)` -> `alt`).
fn strip_inline_links(line: &str) -> String {
    let mut out = String::with_capacity(line.len());
    let mut rest = line;
    while let Some(open) = rest.find('[') {
        let is_img = open > 0 && rest.as_bytes().get(open - 1) == Some(&b'!');
        let prefix_end = if is_img { open - 1 } else { open };
        out.push_str(&rest[..prefix_end]);

        let after_open = &rest[open + 1..];
        let Some(close_bracket) = after_open.find("](") else {
            out.push_str(&rest[prefix_end..open + 1]);
            rest = after_open;
            continue;
        };
        let label = &after_open[..close_bracket];
        let after_paren = &after_open[close_bracket + 2..];
        let Some(close_paren) = after_paren.find(')') else {
            out.push_str(&rest[prefix_end..open + 1]);
            rest = after_open;
            continue;
        };
        out.push_str(label);
        rest = &after_paren[close_paren + 1..];
    }
    out.push_str(rest);
    out
}

fn clean_markdown_line(line: &str) -> Option<String> {
    let trimmed = line.trim();
    if trimmed.starts_with("```") || trimmed.starts_with("~~~") {
        return None;
    }
    let no_heading = trimmed.trim_start_matches('#').trim_start();
    let no_quote = no_heading.trim_start_matches('>').trim_start();
    let no_bullet = no_quote
        .strip_prefix("- ")
        .or_else(|| no_quote.strip_prefix("* "))
        .or_else(|| no_quote.strip_prefix("+ "))
        .unwrap_or(no_quote);
    let no_links = strip_inline_links(no_bullet);
    let cleaned = no_links
        .replace("**", "")
        .replace("__", "")
        .replace("~~", "")
        .replace(['*', '`'], "");
    Some(cleaned.trim().to_owned())
}

/// Produces clean plain text from Markdown while preserving paragraph boundaries.
#[must_use]
pub fn strip_markdown_to_clean(markdown: &str) -> String {
    let mut lines: Vec<String> = Vec::new();
    let mut prev_blank = true;

    for raw_line in markdown.lines() {
        let Some(cleaned) = clean_markdown_line(raw_line) else {
            continue;
        };
        if cleaned.is_empty() {
            if !prev_blank {
                lines.push(String::new());
                prev_blank = true;
            }
            continue;
        }
        lines.push(cleaned);
        prev_blank = false;
    }

    while lines.last().is_some_and(String::is_empty) {
        lines.pop();
    }
    lines.join("\n")
}

fn extract_heading_title(block: &str) -> Option<String> {
    let first = block.lines().find(|line| !line.trim().is_empty())?.trim();
    if !first.starts_with('#') {
        return None;
    }
    let title = first.trim_start_matches('#').trim();
    (!title.is_empty()).then(|| strip_markdown_to_clean(title))
}

fn sha256_hex(text: &str) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let digest = Sha256::digest(text.as_bytes());
    let mut hex = String::with_capacity(64);
    for byte in digest {
        hex.push(HEX[(byte >> 4) as usize] as char);
        hex.push(HEX[(byte & 0x0f) as usize] as char);
    }
    hex
}

fn estimate_tokens(text: &str) -> i64 {
    let chars = text.chars().count();
    let tokens = chars.div_ceil(CHARS_PER_TOKEN).max(1);
    i64::try_from(tokens).unwrap_or(i64::MAX)
}

/// Chunks Markdown using `MarkdownChunker` (structure/headings) + `SemchunkSplitter` (size refinement),
/// emitting clean-text `ChunkPayload` items ready for `replace_document_chunks`.
///
/// # Postconditions
/// - `chunk_index` is contiguous `0..n-1`.
/// - Every chunk has non-empty clean `content`, `token_count > 0`, and 64-char SHA-256 `content_hash`.
/// - `section_index` is non-negative and monotonically non-decreasing.
pub fn chunk_markdown(
    markdown: &str,
    config: ChunkerConfig,
) -> Result<Vec<ChunkPayload>, ChunkerError> {
    validate_config(config)?;
    if markdown.trim().is_empty() {
        return Ok(Vec::new());
    }

    let md_chunker = MarkdownChunker::new(config.max_chunk_chars, config.overlap_chars)
        .map_err(|err| ChunkerError::SplitFailed(err.to_string()))?;
    let semchunk = SemchunkSplitter::new(config.max_chunk_chars, config.overlap_chars);

    let mut payloads: Vec<ChunkPayload> = Vec::new();
    let mut section_index: i64 = 0;
    let mut section_title: Option<String> = None;

    for md_chunk in md_chunker.split_chunks(markdown) {
        if let Some(title) = extract_heading_title(md_chunk.text) {
            if !payloads.is_empty() || section_title.is_some() {
                section_index += 1;
            }
            section_title = Some(title);
        }

        let pieces = if md_chunk.text.chars().count() > config.max_chunk_chars {
            semchunk.split_text(md_chunk.text)
        } else {
            vec![md_chunk.text.to_owned()]
        };

        for piece in pieces {
            let clean = strip_markdown_to_clean(&piece);
            if clean.is_empty() {
                continue;
            }
            let chunk_index = i64::try_from(payloads.len()).unwrap_or(i64::MAX);
            payloads.push(ChunkPayload {
                section_index,
                section_title: section_title.clone(),
                chunk_index,
                content_hash: sha256_hex(&clean),
                token_count: estimate_tokens(&clean),
                content: clean,
            });
        }
    }

    Ok(payloads)
}

/// Full unified pipeline: `DocumentInput` -> `markdown` -> `clean_text` + clean `chunks`.
pub fn ingest_and_chunk(
    input: DocumentInput,
    config: ChunkerConfig,
) -> Result<IngestedDocument, ChunkerError> {
    validate_config(config)?;
    let markdown = to_markdown(input)?;
    let clean_text = strip_markdown_to_clean(&markdown);
    let chunks = chunk_markdown(&markdown, config)?;
    Ok(IngestedDocument {
        markdown,
        clean_text,
        chunks,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn property_markdown_input_preserves_raw_markdown_and_emits_clean_chunks() {
        let md = "# Chapter One\n\n**Mara** crossed the [Westmark Bridge](https://example.com) at dawn.\n\n## The Harbor\n\n> She feared deep water.";
        let doc = ingest_and_chunk(DocumentInput::Markdown(md.to_owned()), ChunkerConfig::default())
            .expect("ingest succeeds");

        assert_eq!(doc.markdown, md, "markdown tags must stay preserved in markdown field");
        assert!(!doc.clean_text.contains("**"));
        assert!(!doc.clean_text.contains("https://example.com"));
        assert!(doc.clean_text.contains("Mara crossed the Westmark Bridge at dawn."));

        assert!(!doc.chunks.is_empty());
        for (idx, chunk) in doc.chunks.iter().enumerate() {
            assert_eq!(chunk.chunk_index, i64::try_from(idx).unwrap());
            assert!(!chunk.content.contains("**"));
            assert!(!chunk.content.contains('#'));
            assert_eq!(chunk.content_hash.len(), 64);
            assert!(chunk.token_count > 0);
        }
    }

    #[test]
    fn property_oversized_prose_refines_with_semchunk_and_hashes_deterministically() {
        let prose = "The treaty of Westmark changed trade across all five northern ports. ".repeat(30);
        let cfg = ChunkerConfig {
            max_chunk_chars: 240,
            overlap_chars: 30,
        };

        let first = ingest_and_chunk(DocumentInput::PlainText(prose.clone()), cfg)
            .expect("first chunking succeeds");
        let second = ingest_and_chunk(DocumentInput::PlainText(prose), cfg)
            .expect("second chunking succeeds");

        assert!(first.chunks.len() > 2, "long prose must be split by semchunk");
        assert_eq!(first, second, "pipeline must be deterministic");
        for chunk in &first.chunks {
            assert!(chunk.content.chars().count() <= cfg.max_chunk_chars + 16);
        }
    }

    #[test]
    fn property_csv_binary_converts_via_markdownify_before_chunking() {
        let csv = b"Character,Trait\nMara,Amber eyes\nKael,Navigator\n".to_vec();
        let doc = ingest_and_chunk(
            DocumentInput::BinaryFile {
                id: "characters.csv".to_owned(),
                ext: "csv".to_owned(),
                bytes: csv,
            },
            ChunkerConfig::default(),
        )
        .expect("csv markdownify + chunk succeeds");

        assert!(doc.markdown.contains('|'), "markdownify must emit a markdown table");
        assert!(doc.clean_text.contains("Mara"));
        assert!(doc.clean_text.contains("Amber eyes"));
        assert!(!doc.chunks.is_empty());
        assert!(doc.chunks.iter().any(|c| c.content.contains("Amber eyes")));
    }

    #[test]
    fn property_empty_input_and_invalid_config_obey_preconditions() {
        let empty = ingest_and_chunk(
            DocumentInput::Markdown("   \n\t  ".to_owned()),
            ChunkerConfig::default(),
        )
        .expect("empty markdown succeeds");
        assert!(empty.chunks.is_empty());
        assert!(empty.clean_text.is_empty());

        let bad_zero = ChunkerConfig {
            max_chunk_chars: 0,
            overlap_chars: 0,
        };
        assert!(matches!(
            chunk_markdown("hello", bad_zero),
            Err(ChunkerError::InvalidConfig(_))
        ));

        let bad_overlap = ChunkerConfig {
            max_chunk_chars: 100,
            overlap_chars: 100,
        };
        assert!(matches!(
            chunk_markdown("hello", bad_overlap),
            Err(ChunkerError::InvalidConfig(_))
        ));
    }
}
