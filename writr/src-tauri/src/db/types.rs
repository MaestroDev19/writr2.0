use std::fmt;
use std::str::FromStr;

use rusqlite::types::Type;
use rusqlite::{Error as SqlError, Result as SqlResult, Row};
use serde::{Deserialize, Serialize};

/// Error returned when a database column contains an unexpected enum discriminant or boolean flag.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DbParseError {
    pub field: &'static str,
    pub raw: String,
}

impl fmt::Display for DbParseError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "invalid value '{}' for database field '{}'", self.raw, self.field)
    }
}

impl std::error::Error for DbParseError {}

fn parse_flag(col_idx: usize, field: &'static str, value: i64) -> SqlResult<bool> {
    match value {
        0 => Ok(false),
        1 => Ok(true),
        other => Err(SqlError::FromSqlConversionFailure(
            col_idx,
            Type::Integer,
            Box::new(DbParseError {
                field,
                raw: other.to_string(),
            }),
        )),
    }
}

fn parse_col<T>(row: &Row<'_>, col: &str) -> SqlResult<T>
where
    T: FromStr<Err = DbParseError>,
{
    let idx = row.as_ref().column_index(col)?;
    let raw: String = row.get(idx)?;
    T::from_str(&raw).map_err(|err| SqlError::FromSqlConversionFailure(idx, Type::Text, Box::new(err)))
}

/// Origin table for a derived RAG chunk (`rag_chunks.source_type`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ChunkSourceType {
    Draft,
    StoryDoc,
    Library,
}

impl ChunkSourceType {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Draft => "draft",
            Self::StoryDoc => "story_doc",
            Self::Library => "library",
        }
    }
}

impl fmt::Display for ChunkSourceType {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

impl FromStr for ChunkSourceType {
    type Err = DbParseError;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "draft" => Ok(Self::Draft),
            "story_doc" => Ok(Self::StoryDoc),
            "library" => Ok(Self::Library),
            _ => Err(DbParseError {
                field: "source_type",
                raw: s.to_owned(),
            }),
        }
    }
}

/// Epistemic classification shared across story docs, library entries, and chunks.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum KnowledgeKind {
    Canon,
    Craft,
}

impl KnowledgeKind {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Canon => "canon",
            Self::Craft => "craft",
        }
    }
}

impl fmt::Display for KnowledgeKind {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

impl FromStr for KnowledgeKind {
    type Err = DbParseError;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "canon" => Ok(Self::Canon),
            "craft" => Ok(Self::Craft),
            _ => Err(DbParseError {
                field: "kind",
                raw: s.to_owned(),
            }),
        }
    }
}

/// Granularity tier for small-to-big retrieval (`rag_chunks.chunk_level`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ChunkLevel {
    Detail,
    Summary,
}

impl ChunkLevel {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Detail => "detail",
            Self::Summary => "summary",
        }
    }
}

impl fmt::Display for ChunkLevel {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

impl FromStr for ChunkLevel {
    type Err = DbParseError;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "detail" => Ok(Self::Detail),
            "summary" => Ok(Self::Summary),
            _ => Err(DbParseError {
                field: "chunk_level",
                raw: s.to_owned(),
            }),
        }
    }
}

/// Temporal RAG chunk record stored in `rag_chunks`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RagChunk {
    pub rowid: Option<i64>,
    pub id: String,
    pub owner_id: String,
    pub source_type: ChunkSourceType,
    pub source_id: String,
    pub book_id: Option<String>,
    pub kind: KnowledgeKind,
    pub doc_type: String,
    pub chunk_level: ChunkLevel,
    pub section_index: i64,
    pub section_title: Option<String>,
    pub chunk_index: i64,
    pub content: String,
    pub content_hash: String,
    pub token_count: i64,
    pub version: i64,
    pub is_current: bool,
    pub valid_from: String,
    pub superseded_at: Option<String>,
    pub updated_at: String,
}

impl RagChunk {
    /// Parses a `rag_chunks` row into a validated [`RagChunk`].
    pub fn from_row(row: &Row<'_>) -> SqlResult<Self> {
        let is_current_idx = row.as_ref().column_index("is_current")?;
        let is_current_raw: i64 = row.get(is_current_idx)?;

        Ok(Self {
            rowid: row.get("rowid")?,
            id: row.get("id")?,
            owner_id: row.get("owner_id")?,
            source_type: parse_col(row, "source_type")?,
            source_id: row.get("source_id")?,
            book_id: row.get("book_id")?,
            kind: parse_col(row, "kind")?,
            doc_type: row.get("doc_type")?,
            chunk_level: parse_col(row, "chunk_level")?,
            section_index: row.get("section_index")?,
            section_title: row.get("section_title")?,
            chunk_index: row.get("chunk_index")?,
            content: row.get("content")?,
            content_hash: row.get("content_hash")?,
            token_count: row.get("token_count")?,
            version: row.get("version")?,
            is_current: parse_flag(is_current_idx, "is_current", is_current_raw)?,
            valid_from: row.get("valid_from")?,
            superseded_at: row.get("superseded_at")?,
            updated_at: row.get("updated_at")?,
        })
    }
}

/// Filter parameters for scoped chunk queries (including `doc_type` and `is_current`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RagChunkFilter {
    pub owner_id: String,
    pub book_id: Option<String>,
    pub kind: Option<KnowledgeKind>,
    pub doc_type: Option<String>,
    pub chunk_level: Option<ChunkLevel>,
    pub include_superseded: bool,
}

/// Classification of durable project memory / author notes (`notes.kind`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum NoteKind {
    StylePref,
    CanonFact,
    ProjectFact,
    ResearchFact,
    Note,
}

impl NoteKind {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::StylePref => "style_pref",
            Self::CanonFact => "canon_fact",
            Self::ProjectFact => "project_fact",
            Self::ResearchFact => "research_fact",
            Self::Note => "note",
        }
    }
}

impl fmt::Display for NoteKind {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

impl FromStr for NoteKind {
    type Err = DbParseError;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "style_pref" => Ok(Self::StylePref),
            "canon_fact" => Ok(Self::CanonFact),
            "project_fact" => Ok(Self::ProjectFact),
            "research_fact" => Ok(Self::ResearchFact),
            "note" => Ok(Self::Note),
            _ => Err(DbParseError {
                field: "notes.kind",
                raw: s.to_owned(),
            }),
        }
    }
}

/// Provenance origin of a note (`notes.source`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum NoteSource {
    UserStated,
    UserConfirmed,
    Manual,
    Extracted,
}

impl NoteSource {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::UserStated => "user_stated",
            Self::UserConfirmed => "user_confirmed",
            Self::Manual => "manual",
            Self::Extracted => "extracted",
        }
    }
}

impl fmt::Display for NoteSource {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

impl FromStr for NoteSource {
    type Err = DbParseError;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "user_stated" => Ok(Self::UserStated),
            "user_confirmed" => Ok(Self::UserConfirmed),
            "manual" => Ok(Self::Manual),
            "extracted" => Ok(Self::Extracted),
            _ => Err(DbParseError {
                field: "notes.source",
                raw: s.to_owned(),
            }),
        }
    }
}

/// Versioned note stored in `notes` with an optional `chunk_id` pointer into `rag_chunks`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Note {
    pub id: String,
    pub owner_id: String,
    pub book_id: Option<String>,
    pub chunk_id: Option<String>,
    pub kind: NoteKind,
    pub source: NoteSource,
    pub content: String,
    pub version: i64,
    pub is_current: bool,
    pub valid_from: String,
    pub superseded_at: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

impl Note {
    /// Parses a `notes` row into a validated [`Note`].
    pub fn from_row(row: &Row<'_>) -> SqlResult<Self> {
        let is_current_idx = row.as_ref().column_index("is_current")?;
        let is_current_raw: i64 = row.get(is_current_idx)?;

        Ok(Self {
            id: row.get("id")?,
            owner_id: row.get("owner_id")?,
            book_id: row.get("book_id")?,
            chunk_id: row.get("chunk_id")?,
            kind: parse_col(row, "kind")?,
            source: parse_col(row, "source")?,
            content: row.get("content")?,
            version: row.get("version")?,
            is_current: parse_flag(is_current_idx, "is_current", is_current_raw)?,
            valid_from: row.get("valid_from")?,
            superseded_at: row.get("superseded_at")?,
            created_at: row.get("created_at")?,
            updated_at: row.get("updated_at")?,
        })
    }
}
