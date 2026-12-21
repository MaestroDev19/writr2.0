use std::path::PathBuf;
use std::sync::{Arc, Barrier};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use super::*;

struct TempDbDir {
    dir: PathBuf,
}

impl TempDbDir {
    fn new(prefix: &str) -> Self {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("system clock after epoch")
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("writr_pool_{prefix}_{nanos}"));
        std::fs::create_dir_all(&dir).expect("create temp db dir");
        Self { dir }
    }

    fn db_path(&self, filename: &str) -> PathBuf {
        self.dir.join(filename)
    }
}

impl Drop for TempDbDir {
    fn drop(&mut self) {
        let _removed = std::fs::remove_dir_all(&self.dir).is_ok();
    }
}

#[test]
fn reuses_warm_connections_without_reopening() {
    let cfg = DbPoolConfig::builder()
        .min_idle(2)
        .max_size(4)
        .build()
        .expect("valid config");
    let pool = DbPool::open_in_memory_shared("reuse_warm", cfg).expect("pool opens");

    let initial = pool.stats().expect("stats");
    assert_eq!(initial.created_connections, 2);
    assert_eq!(initial.idle_connections, 2);

    for idx in 0..25_u32 {
        let id = format!("b_{idx}");
        pool.with_conn(|conn| {
            let mut stmt = conn.prepare_cached(
                "INSERT INTO books (id, owner_id, title, created_at, updated_at)
                 VALUES (?1, 'u1', 'Book', '2026-12-20T00:00:00Z', '2026-12-20T00:00:00Z')",
            )?;
            stmt.execute([&id])
        })
        .expect("cached insert succeeds");
    }

    let after = pool.stats().expect("stats after 25 queries");
    assert_eq!(
        after.created_connections, 2,
        "no extra connections opened or closed across 25 sequential operations"
    );
    assert_eq!(after.reused_checkouts, 25);
    assert_eq!(after.idle_connections, 2);
    assert_eq!(after.active_connections, 0);
}

#[test]
fn configures_wal_and_consistent_pragmas_on_every_file_connection() {
    let tmp = TempDbDir::new("wal_pragmas");
    let cfg = DbPoolConfig::builder()
        .min_idle(2)
        .max_size(3)
        .busy_timeout(Duration::from_millis(4500))
        .build()
        .expect("valid config");
    let pool = DbPool::open(tmp.db_path("writr.db"), cfg).expect("file pool opens");

    let lease_a = pool.acquire().expect("lease a");
    let lease_b = pool.acquire().expect("lease b");
    let lease_c = pool.acquire().expect("lease c");

    for lease in [&lease_a, &lease_b, &lease_c] {
        let conn = lease.conn().expect("active conn");
        let mode: String = conn
            .query_row("PRAGMA journal_mode", [], |r| r.get(0))
            .expect("journal_mode");
        let fk: i64 = conn
            .query_row("PRAGMA foreign_keys", [], |r| r.get(0))
            .expect("foreign_keys");
        let timeout: i64 = conn
            .query_row("PRAGMA busy_timeout", [], |r| r.get(0))
            .expect("busy_timeout");
        assert_eq!(mode.to_ascii_lowercase(), "wal");
        assert_eq!(fk, 1);
        assert_eq!(timeout, 4500);
    }

    drop((lease_a, lease_b, lease_c));
    pool.close().expect("pool closes");
}

#[test]
fn enforces_max_size_wakes_waiters_and_times_out_when_exhausted() {
    let cfg = DbPoolConfig::builder()
        .min_idle(1)
        .max_size(2)
        .acquire_timeout(Duration::from_millis(120))
        .build()
        .expect("valid config");
    let pool = DbPool::open_in_memory_shared("bounded_wait", cfg).expect("pool opens");

    let lease_1 = pool.acquire().expect("lease 1");
    let lease_2 = pool.acquire().expect("lease 2");

    let err = pool.acquire().err().expect("3rd checkout must time out");
    assert!(matches!(err, DbPoolError::AcquireTimeout(_)));

    let pool_bg = pool.clone();
    let barrier = Arc::new(Barrier::new(2));
    let barrier_bg = Arc::clone(&barrier);
    let waiter = std::thread::spawn(move || {
        barrier_bg.wait();
        pool_bg.with_conn(|conn| conn.query_row("PRAGMA user_version", [], |r| r.get::<_, u32>(0)))
    });

    barrier.wait();
    std::thread::sleep(Duration::from_millis(25));
    drop(lease_1);

    let version = waiter
        .join()
        .expect("waiter thread joins")
        .expect("waiter acquires returned connection");
    assert_eq!(version, 3);
    drop(lease_2);
}

#[test]
fn rolls_back_uncommitted_raw_transaction_before_returning_to_pool() {
    let cfg = DbPoolConfig::builder()
        .min_idle(1)
        .max_size(1)
        .build()
        .expect("valid config");
    let pool = DbPool::open_in_memory_shared("dirty_tx", cfg).expect("pool opens");

    {
        let lease = pool.acquire().expect("acquire single conn");
        let conn = lease.conn().expect("conn");
        conn.execute_batch(
            "BEGIN;
             INSERT INTO meta (key, value) VALUES ('dirty_key', 'uncommitted');",
        )
        .expect("uncommitted begin + insert");
        assert!(!conn.is_autocommit());
    }

    let count: i64 = pool
        .with_conn(|conn| {
            assert!(conn.is_autocommit(), "reused connection must be clean");
            conn.query_row(
                "SELECT COUNT(*) FROM meta WHERE key = 'dirty_key'",
                [],
                |r| r.get(0),
            )
        })
        .expect("clean follow-up query");
    assert_eq!(count, 0, "uncommitted transaction must be rolled back on drop");
}

#[test]
fn with_tx_commits_atomically_and_rolls_back_on_error() {
    let cfg = DbPoolConfig::builder()
        .min_idle(1)
        .max_size(2)
        .build()
        .expect("valid config");
    let pool = DbPool::open_in_memory_shared("tx_helper", cfg).expect("pool opens");

    pool.with_tx(|tx| {
        tx.execute(
            "INSERT INTO meta (key, value) VALUES ('k1', 'v1')",
            [],
        )?;
        Ok(())
    })
    .expect("valid transaction commits");

    let failed: Result<(), DbPoolError> = pool.with_tx(|tx| {
        tx.execute("INSERT INTO meta (key, value) VALUES ('k2', 'v2')", [])?;
        Err(rusqlite::Error::InvalidQuery)
    });
    assert!(failed.is_err());

    let keys: Vec<String> = pool
        .with_conn(|conn| {
            let mut stmt = conn.prepare_cached("SELECT key FROM meta ORDER BY key")?;
            stmt.query_map([], |r| r.get(0))?.collect()
        })
        .expect("read keys");
    assert_eq!(keys, vec!["k1".to_owned()]);
}

#[test]
fn session_manager_switches_pools_and_releases_file_handles_on_close() {
    let tmp = TempDbDir::new("session_mgr");
    let user_a_db = tmp.db_path("user_a.db");
    let user_b_db = tmp.db_path("user_b.db");

    let mgr = DbSessionManager::new();
    assert!(matches!(mgr.pool(), Err(DbPoolError::NoActiveSession)));

    let pool_a = mgr
        .open_session(&user_a_db, DbPoolConfig::default())
        .expect("open session A");
    pool_a
        .with_conn(|c| c.execute("INSERT INTO meta (key, value) VALUES ('user', 'a')", []))
        .expect("insert user A");

    let pool_b = mgr
        .open_session(&user_b_db, DbPoolConfig::default())
        .expect("switch to session B");
    assert!(matches!(pool_a.acquire(), Err(DbPoolError::Closed)));
    std::fs::remove_file(&user_a_db)
        .expect("user A db file handle must be released immediately after session switch");

    let active_b: i64 = pool_b
        .with_conn(|c| c.query_row("SELECT COUNT(*) FROM meta", [], |r| r.get(0)))
        .expect("query user B");
    assert_eq!(active_b, 0);

    mgr.close_session().expect("close session B");
    assert!(matches!(mgr.pool(), Err(DbPoolError::NoActiveSession)));
    std::fs::remove_file(&user_b_db)
        .expect("user B db file handle must be released immediately after close_session");
}
