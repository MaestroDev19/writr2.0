use rusqlite::params;
use serde::{Deserialize, Serialize};
use tauri::State;

use super::{DbPool, DbSessionManager};

const MAX_TITLE_LEN: usize = 120;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct BookRow {
    pub id: String,
    pub owner_id: String,
    pub title: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PageRow {
    pub id: String,
    pub owner_id: String,
    pub book_id: String,
    pub title: String,
    pub content: String,
    pub is_draft: bool,
    pub summary: String,
    pub flow_bullets: String,
    pub flow_updated_at_word: i64,
    pub position: i64,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ManuscriptData {
    pub books: Vec<BookRow>,
    pub pages: Vec<PageRow>,
}

fn validate_non_empty(value: &str, field: &str) -> Result<(), String> {
    if value.trim().is_empty() {
        return Err(format!("{field} cannot be empty"));
    }
    Ok(())
}

fn validate_title(value: &str, field: &str) -> Result<(), String> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err(format!("{field} cannot be empty"));
    }
    if trimmed.chars().count() > MAX_TITLE_LEN {
        return Err(format!("{field} exceeds {MAX_TITLE_LEN} characters"));
    }
    Ok(())
}

pub fn load_manuscript(pool: &DbPool, owner_id: &str) -> Result<ManuscriptData, String> {
    validate_non_empty(owner_id, "ownerId")?;
    pool.with_conn(|conn| {
        let mut book_stmt = conn.prepare(
            "SELECT id, owner_id, title, created_at, updated_at
             FROM books
             WHERE owner_id = ?1
             ORDER BY position ASC, created_at ASC",
        )?;

        let books = book_stmt
            .query_map([owner_id], |row| {
                Ok(BookRow {
                    id: row.get(0)?,
                    owner_id: row.get(1)?,
                    title: row.get(2)?,
                    created_at: row.get(3)?,
                    updated_at: row.get(4)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        let mut page_stmt = conn.prepare(
            "SELECT id, owner_id, book_id, title, content, is_draft, summary,
                    flow_bullets, flow_updated_at_word, position, created_at, updated_at
             FROM pages
             WHERE owner_id = ?1
             ORDER BY position ASC, created_at ASC",
        )?;

        let pages = page_stmt
            .query_map([owner_id], |row| {
                let is_draft_int: i64 = row.get(5)?;
                Ok(PageRow {
                    id: row.get(0)?,
                    owner_id: row.get(1)?,
                    book_id: row.get(2)?,
                    title: row.get(3)?,
                    content: row.get(4)?,
                    is_draft: is_draft_int != 0,
                    summary: row.get(6)?,
                    flow_bullets: row.get(7)?,
                    flow_updated_at_word: row.get(8)?,
                    position: row.get(9)?,
                    created_at: row.get(10)?,
                    updated_at: row.get(11)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        Ok(ManuscriptData { books, pages })
    })
    .map_err(|err| err.to_string())
}

pub fn upsert_book(pool: &DbPool, book: &BookRow) -> Result<(), String> {
    validate_non_empty(&book.id, "book.id")?;
    validate_non_empty(&book.owner_id, "book.ownerId")?;
    validate_title(&book.title, "book.title")?;

    pool.with_conn(|conn| {
        conn.execute(
            "INSERT INTO books (id, owner_id, title, position, created_at, updated_at)
             VALUES (?1, ?2, ?3,
                     COALESCE((SELECT MAX(position) + 1 FROM books WHERE owner_id = ?2), 0),
                     ?4, ?5)
             ON CONFLICT(id) DO UPDATE SET
               title = excluded.title,
               updated_at = excluded.updated_at",
            params![book.id, book.owner_id, book.title.trim(), book.created_at, book.updated_at],
        )?;
        Ok(())
    })
    .map_err(|err| err.to_string())
}

pub fn delete_book(pool: &DbPool, owner_id: &str, book_id: &str) -> Result<(), String> {
    validate_non_empty(owner_id, "ownerId")?;
    validate_non_empty(book_id, "bookId")?;

    pool.with_conn(|conn| {
        conn.execute(
            "DELETE FROM books WHERE id = ?1 AND owner_id = ?2",
            params![book_id, owner_id],
        )?;
        Ok(())
    })
    .map_err(|err| err.to_string())
}

pub fn upsert_page(pool: &DbPool, page: &PageRow) -> Result<(), String> {
    validate_non_empty(&page.id, "page.id")?;
    validate_non_empty(&page.owner_id, "page.ownerId")?;
    validate_non_empty(&page.book_id, "page.bookId")?;
    validate_title(&page.title, "page.title")?;
    if page.flow_updated_at_word < 0 || page.position < 0 {
        return Err("page numeric fields must be non-negative".to_owned());
    }

    let is_draft_int: i64 = i64::from(page.is_draft);
    pool.with_conn(|conn| {
        conn.execute(
            "INSERT INTO pages (
                id, owner_id, book_id, title, content, is_draft, summary,
                flow_bullets, flow_updated_at_word, position, created_at, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
             ON CONFLICT(id) DO UPDATE SET
               title = excluded.title,
               content = excluded.content,
               is_draft = excluded.is_draft,
               summary = excluded.summary,
               flow_bullets = excluded.flow_bullets,
               flow_updated_at_word = excluded.flow_updated_at_word,
               position = excluded.position,
               updated_at = excluded.updated_at",
            params![
                page.id,
                page.owner_id,
                page.book_id,
                page.title.trim(),
                page.content,
                is_draft_int,
                page.summary,
                page.flow_bullets,
                page.flow_updated_at_word,
                page.position,
                page.created_at,
                page.updated_at,
            ],
        )?;
        Ok(())
    })
    .map_err(|err| err.to_string())
}

pub fn delete_page(pool: &DbPool, owner_id: &str, page_id: &str) -> Result<(), String> {
    validate_non_empty(owner_id, "ownerId")?;
    validate_non_empty(page_id, "pageId")?;

    pool.with_conn(|conn| {
        conn.execute(
            "DELETE FROM pages WHERE id = ?1 AND owner_id = ?2",
            params![page_id, owner_id],
        )?;
        Ok(())
    })
    .map_err(|err| err.to_string())
}

pub fn reorder_pages(
    pool: &DbPool,
    owner_id: &str,
    book_id: &str,
    ordered_ids: &[String],
) -> Result<(), String> {
    validate_non_empty(owner_id, "ownerId")?;
    validate_non_empty(book_id, "bookId")?;

    let indexed: Vec<(i64, &str)> = ordered_ids
        .iter()
        .enumerate()
        .map(|(idx, id)| {
            let pos = i64::try_from(idx).map_err(|_| "position overflow".to_owned())?;
            Ok((pos, id.as_str()))
        })
        .collect::<Result<Vec<_>, String>>()?;

    pool.with_tx(|tx| {
        for (pos, page_id) in &indexed {
            tx.execute(
                "UPDATE pages SET position = ?1 WHERE id = ?2 AND book_id = ?3 AND owner_id = ?4",
                params![pos, page_id, book_id, owner_id],
            )?;
        }
        Ok(())
    })
    .map_err(|err| err.to_string())
}

#[tauri::command]
pub async fn db_load_manuscript(
    sessions: State<'_, DbSessionManager>,
    owner_id: String,
) -> Result<ManuscriptData, String> {
    let pool = sessions.pool().map_err(|err| err.to_string())?;
    tauri::async_runtime::spawn_blocking(move || load_manuscript(&pool, &owner_id))
        .await
        .map_err(|_| "Failed to load manuscript.".to_owned())?
}

#[tauri::command]
pub async fn db_upsert_book(
    sessions: State<'_, DbSessionManager>,
    book: BookRow,
) -> Result<(), String> {
    let pool = sessions.pool().map_err(|err| err.to_string())?;
    tauri::async_runtime::spawn_blocking(move || upsert_book(&pool, &book))
        .await
        .map_err(|_| "Failed to save book.".to_owned())?
}

#[tauri::command]
pub async fn db_delete_book(
    sessions: State<'_, DbSessionManager>,
    owner_id: String,
    book_id: String,
) -> Result<(), String> {
    let pool = sessions.pool().map_err(|err| err.to_string())?;
    tauri::async_runtime::spawn_blocking(move || delete_book(&pool, &owner_id, &book_id))
        .await
        .map_err(|_| "Failed to delete book.".to_owned())?
}

#[tauri::command]
pub async fn db_upsert_page(
    sessions: State<'_, DbSessionManager>,
    page: PageRow,
) -> Result<(), String> {
    let pool = sessions.pool().map_err(|err| err.to_string())?;
    tauri::async_runtime::spawn_blocking(move || upsert_page(&pool, &page))
        .await
        .map_err(|_| "Failed to save chapter.".to_owned())?
}

#[tauri::command]
pub async fn db_delete_page(
    sessions: State<'_, DbSessionManager>,
    owner_id: String,
    page_id: String,
) -> Result<(), String> {
    let pool = sessions.pool().map_err(|err| err.to_string())?;
    tauri::async_runtime::spawn_blocking(move || delete_page(&pool, &owner_id, &page_id))
        .await
        .map_err(|_| "Failed to delete chapter.".to_owned())?
}

#[tauri::command]
pub async fn db_reorder_pages(
    sessions: State<'_, DbSessionManager>,
    owner_id: String,
    book_id: String,
    ordered_ids: Vec<String>,
) -> Result<(), String> {
    let pool = sessions.pool().map_err(|err| err.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        reorder_pages(&pool, &owner_id, &book_id, &ordered_ids)
    })
    .await
    .map_err(|_| "Failed to reorder chapters.".to_owned())?
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::DbPoolConfig;

    fn sample_book(id: &str, title: &str) -> BookRow {
        BookRow {
            id: id.to_owned(),
            owner_id: "u1".to_owned(),
            title: title.to_owned(),
            created_at: "2026-12-30T00:00:00Z".to_owned(),
            updated_at: "2026-12-30T00:00:00Z".to_owned(),
        }
    }

    fn sample_page(id: &str, book_id: &str, title: &str, position: i64) -> PageRow {
        PageRow {
            id: id.to_owned(),
            owner_id: "u1".to_owned(),
            book_id: book_id.to_owned(),
            title: title.to_owned(),
            content: "Opening line.".to_owned(),
            is_draft: true,
            summary: String::new(),
            flow_bullets: String::new(),
            flow_updated_at_word: 0,
            position,
            created_at: "2026-12-30T00:00:00Z".to_owned(),
            updated_at: "2026-12-30T00:00:00Z".to_owned(),
        }
    }

    #[test]
    fn crud_books_and_chapters_preserves_ids_and_cascades_deletes() {
        let pool = DbPool::open_in_memory_shared("manuscript_crud_test", DbPoolConfig::default())
            .expect("pool opens");

        let book = sample_book("b1", "Ravel");
        upsert_book(&pool, &book).expect("insert book");

        let p1 = sample_page("p1", "b1", "Chapter 1", 0);
        let p2 = sample_page("p2", "b1", "Chapter 2", 1);
        upsert_page(&pool, &p1).expect("insert p1");
        upsert_page(&pool, &p2).expect("insert p2");

        let mut renamed = p1.clone();
        renamed.title = "Prologue".to_owned();
        renamed.content = "Revised opening.".to_owned();
        upsert_page(&pool, &renamed).expect("update p1");

        reorder_pages(&pool, "u1", "b1", &["p2".to_owned(), "p1".to_owned()]).expect("reorder");

        let loaded = load_manuscript(&pool, "u1").expect("load");
        assert_eq!(loaded.books.len(), 1);
        assert_eq!(loaded.books[0].title, "Ravel");
        assert_eq!(loaded.pages.len(), 2);
        assert_eq!(loaded.pages[0].id, "p2");
        assert_eq!(loaded.pages[1].id, "p1");
        assert_eq!(loaded.pages[1].title, "Prologue");
        assert_eq!(loaded.pages[1].content, "Revised opening.");

        delete_page(&pool, "u1", "p2").expect("delete p2");
        assert_eq!(load_manuscript(&pool, "u1").expect("after page delete").pages.len(), 1);

        delete_book(&pool, "u1", "b1").expect("delete book");
        let empty = load_manuscript(&pool, "u1").expect("after book delete");
        assert!(empty.books.is_empty());
        assert!(empty.pages.is_empty());
    }
}
