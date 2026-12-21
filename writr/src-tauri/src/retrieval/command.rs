use tauri::State;

use crate::db::DbSessionManager;
use crate::retrieval::coalesce::{CoalescingReindexer, ReindexOutcome};
use crate::retrieval::replace::{ReplaceRequest, replace_document_chunks};

/// Re-indexes one whole document. Validates the request, then runs it single-flight per document.
///
/// Runs on a blocking thread so SQLite work never stalls the Tauri main thread.
#[tauri::command]
pub async fn reindex_document(
    sessions: State<'_, DbSessionManager>,
    reindexer: State<'_, CoalescingReindexer>,
    request: ReplaceRequest,
) -> Result<ReindexOutcome, String> {
    let pool = sessions.pool()?;
    let reindexer = reindexer.inner().clone();
    let outcome = tauri::async_runtime::spawn_blocking(move || {
        let key = request.key();
        reindexer.run(key, || replace_document_chunks(&pool, &request))
    })
    .await
    .map_err(|_| "Reindex task failed.".to_owned())??;
    Ok(outcome)
}
