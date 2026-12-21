use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex, PoisonError};

use serde::Serialize;

use crate::db::DbPoolError;
use crate::retrieval::replace::ReplaceReport;

/// `(owner_id, source_type, source_id)`.
pub type ReindexKey = (String, String, String);

/// Outcome of a coalesced reindex call.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum ReindexOutcome {
    Replaced(ReplaceReport),
    /// A newer call for the same document arrived while this one waited; latest wins.
    Superseded,
}

#[derive(Default)]
struct KeyState {
    gate: Mutex<()>,
    latest: AtomicU64,
}

/// Single-flight, latest-wins coalescer for per-document reindexing.
///
/// # Invariants
/// - At most one `work` closure runs per key at any instant.
/// - A caller that waited behind others runs only if no newer caller arrived (latest wins).
/// - The highest-generation caller always runs.
///
/// Must be registered once via `app.manage(..)`; clones share one lock map.
#[derive(Clone, Default)]
pub struct CoalescingReindexer {
    keys: Arc<Mutex<HashMap<ReindexKey, Arc<KeyState>>>>,
}

impl CoalescingReindexer {
    fn state_for(&self, key: ReindexKey) -> Arc<KeyState> {
        let mut map = self.keys.lock().unwrap_or_else(PoisonError::into_inner);
        Arc::clone(map.entry(key).or_default())
    }

    /// Runs `work` under the key's gate unless a newer call superseded this one.
    pub fn run<F>(&self, key: ReindexKey, work: F) -> Result<ReindexOutcome, DbPoolError>
    where
        F: FnOnce() -> Result<ReplaceReport, DbPoolError>,
    {
        let state = self.state_for(key);
        let generation = state.latest.fetch_add(1, Ordering::SeqCst) + 1;
        let _gate = state.gate.lock().unwrap_or_else(PoisonError::into_inner);
        if state.latest.load(Ordering::SeqCst) != generation {
            return Ok(ReindexOutcome::Superseded);
        }
        work().map(ReindexOutcome::Replaced)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::AtomicUsize;
    use std::time::Duration;

    fn key() -> ReindexKey {
        ("u1".to_owned(), "draft".to_owned(), "page-1".to_owned())
    }

    #[test]
    fn clones_share_one_lock_map() {
        let first = CoalescingReindexer::default();
        let second = first.clone();
        assert!(Arc::ptr_eq(&first.keys, &second.keys));
        assert!(Arc::ptr_eq(&first.state_for(key()), &second.state_for(key())));
    }

    #[test]
    fn latest_wins_and_never_two_in_flight() {
        let reindexer = CoalescingReindexer::default();
        let in_flight = Arc::new(AtomicUsize::new(0));
        let max_in_flight = Arc::new(AtomicUsize::new(0));
        let ran = Arc::new(Mutex::new(Vec::<usize>::new()));
        let (release_tx, release_rx) = std::sync::mpsc::channel::<()>();
        let release_rx = Arc::new(Mutex::new(release_rx));

        let mut handles = Vec::new();
        for payload in 0..4_usize {
            let (reindexer, in_flight, max_in_flight, ran, release_rx) = (
                reindexer.clone(),
                Arc::clone(&in_flight),
                Arc::clone(&max_in_flight),
                Arc::clone(&ran),
                Arc::clone(&release_rx),
            );
            handles.push(std::thread::spawn(move || {
                reindexer.run(key(), || {
                    let now = in_flight.fetch_add(1, Ordering::SeqCst) + 1;
                    max_in_flight.fetch_max(now, Ordering::SeqCst);
                    if payload == 0 {
                        release_rx.lock().expect("rx").recv().expect("release signal");
                    }
                    ran.lock().expect("ran").push(payload);
                    in_flight.fetch_sub(1, Ordering::SeqCst);
                    Ok(ReplaceReport::default())
                })
            }));
            std::thread::sleep(Duration::from_millis(40));
        }
        release_tx.send(()).expect("release first call");

        let outcomes: Vec<ReindexOutcome> = handles
            .into_iter()
            .map(|h| h.join().expect("join").expect("run ok"))
            .collect();
        let superseded = outcomes.iter().filter(|o| **o == ReindexOutcome::Superseded).count();
        assert_eq!(max_in_flight.load(Ordering::SeqCst), 1);
        assert_eq!(superseded, 2, "middle waiters are coalesced away");
        assert_eq!(*ran.lock().expect("ran"), vec![0, 3], "first in flight, then latest only");
    }
}
