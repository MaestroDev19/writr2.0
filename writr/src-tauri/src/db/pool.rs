use std::collections::VecDeque;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Condvar, Mutex, PoisonError, RwLock};
use std::time::Instant;

use rusqlite::{Connection, OpenFlags, Transaction};

use super::config::{DbPoolConfig, PoolStats};
use super::error::DbPoolError;
use super::schema;

#[derive(Debug, Clone)]
enum DbTarget {
    File(PathBuf),
    SharedMemory(String),
}

struct PoolState {
    idle: VecDeque<Connection>,
    active: usize,
    total_open: usize,
    created_connections: u64,
    reused_checkouts: u64,
    closed: bool,
}

struct PoolInner {
    target: DbTarget,
    config: DbPoolConfig,
    state: Mutex<PoolState>,
    available: Condvar,
}

impl PoolInner {
    fn open_connection(&self) -> Result<Connection, DbPoolError> {
        let flags = OpenFlags::SQLITE_OPEN_READ_WRITE
            | OpenFlags::SQLITE_OPEN_CREATE
            | OpenFlags::SQLITE_OPEN_NO_MUTEX
            | OpenFlags::SQLITE_OPEN_URI;

        let conn = match &self.target {
            DbTarget::File(path) => Connection::open_with_flags(path, flags)?,
            DbTarget::SharedMemory(uri) => Connection::open_with_flags(uri, flags)?,
        };

        self.apply_pragmas(&conn)?;
        conn.set_prepared_statement_cache_capacity(self.config.statement_cache_capacity);
        Ok(conn)
    }

    fn apply_pragmas(&self, conn: &Connection) -> Result<(), DbPoolError> {
        conn.busy_timeout(self.config.busy_timeout)?;
        let cache_kib = i64::from(self.config.cache_size_kib);

        match &self.target {
            DbTarget::File(_) => {
                let pragma_sql = format!(
                    "PRAGMA foreign_keys = ON;
                     PRAGMA auto_vacuum = NONE;
                     PRAGMA journal_mode = WAL;
                     PRAGMA synchronous = NORMAL;
                     PRAGMA temp_store = MEMORY;
                     PRAGMA cache_size = -{cache_kib};
                     PRAGMA mmap_size = {};",
                    self.config.mmap_size_bytes
                );
                conn.execute_batch(&pragma_sql)?;
            }
            DbTarget::SharedMemory(_) => {
                let pragma_sql = format!(
                    "PRAGMA foreign_keys = ON;
                     PRAGMA temp_store = MEMORY;
                     PRAGMA cache_size = -{cache_kib};"
                );
                conn.execute_batch(&pragma_sql)?;
            }
        }
        Ok(())
    }

    fn release_connection(&self, conn: Connection) {
        let healthy = if conn.is_autocommit() {
            true
        } else {
            conn.execute_batch("ROLLBACK;").is_ok()
        };

        let mut guard = self.state.lock().unwrap_or_else(PoisonError::into_inner);
        guard.active = guard.active.saturating_sub(1);

        if healthy && !guard.closed {
            guard.idle.push_back(conn);
            drop(guard);
            self.available.notify_one();
            return;
        }

        guard.total_open = guard.total_open.saturating_sub(1);
        drop(guard);
        if healthy {
            let _optimized = conn.execute_batch("PRAGMA optimize;").is_ok();
        }
        drop(conn);
        self.available.notify_one();
    }
}

/// Thread-safe bounded SQLite connection pool that reuses warm WAL connections.
#[derive(Clone)]
pub struct DbPool {
    inner: Arc<PoolInner>,
}

impl DbPool {
    /// Opens a file-backed WAL connection pool, runs migrations once, and pre-warms `min_idle` connections.
    pub fn open(path: impl Into<PathBuf>, config: DbPoolConfig) -> Result<Self, DbPoolError> {
        let path = path.into();
        if path.as_os_str().is_empty() {
            return Err(DbPoolError::InvalidConfig("database path cannot be empty"));
        }
        if let Some(parent) = path.parent()
            && !parent.as_os_str().is_empty()
        {
            std::fs::create_dir_all(parent)?;
        }
        Self::initialize(DbTarget::File(path), config)
    }

    /// Opens a shared-cache in-memory SQLite pool (useful for fast multi-threaded tests).
    pub fn open_in_memory_shared(name: &str, config: DbPoolConfig) -> Result<Self, DbPoolError> {
        if name.trim().is_empty()
            || !name
                .chars()
                .all(|ch| ch.is_ascii_alphanumeric() || ch == '_' || ch == '-')
        {
            return Err(DbPoolError::InvalidConfig(
                "shared memory name must be non-empty ASCII alphanumeric, '_', or '-'",
            ));
        }
        let uri = format!("file:{name}?mode=memory&cache=shared");
        Self::initialize(DbTarget::SharedMemory(uri), config)
    }

    fn initialize(target: DbTarget, config: DbPoolConfig) -> Result<Self, DbPoolError> {
        config.validate()?;

        let inner = Arc::new(PoolInner {
            target,
            config,
            state: Mutex::new(PoolState {
                idle: VecDeque::with_capacity(config.max_size),
                active: 0,
                total_open: 0,
                created_connections: 0,
                reused_checkouts: 0,
                closed: false,
            }),
            available: Condvar::new(),
        });

        let mut primary = inner.open_connection()?;
        schema::apply_migrations(&mut primary)?;

        let warm_target = config.min_idle.max(1);
        let mut warm = VecDeque::with_capacity(config.max_size);
        warm.push_back(primary);
        for _ in 1..warm_target {
            warm.push_back(inner.open_connection()?);
        }

        {
            let mut guard = inner.state.lock().map_err(|_| DbPoolError::Poisoned)?;
            let count = warm.len();
            guard.total_open = count;
            guard.created_connections = count as u64;
            guard.idle = warm;
        }

        Ok(Self { inner })
    }

    /// Acquires a reusable connection lease from the pool, waiting up to `acquire_timeout` when at capacity.
    pub fn acquire(&self) -> Result<PooledConnection, DbPoolError> {
        let deadline = Instant::now() + self.inner.config.acquire_timeout;
        let mut guard = self.inner.state.lock().map_err(|_| DbPoolError::Poisoned)?;

        loop {
            if guard.closed {
                return Err(DbPoolError::Closed);
            }
            if let Some(conn) = guard.idle.pop_back() {
                guard.active += 1;
                guard.reused_checkouts += 1;
                return Ok(PooledConnection {
                    conn: Some(conn),
                    inner: Arc::clone(&self.inner),
                });
            }
            if guard.total_open < self.inner.config.max_size {
                guard.total_open += 1;
                drop(guard);
                return self.finish_fresh_checkout();
            }

            let now = Instant::now();
            if now >= deadline {
                return Err(DbPoolError::AcquireTimeout(
                    self.inner.config.acquire_timeout,
                ));
            }
            let wait_for = deadline.saturating_duration_since(now);
            let (next_guard, _) = self
                .inner
                .available
                .wait_timeout(guard, wait_for)
                .map_err(|_| DbPoolError::Poisoned)?;
            guard = next_guard;
        }
    }

    fn finish_fresh_checkout(&self) -> Result<PooledConnection, DbPoolError> {
        match self.inner.open_connection() {
            Ok(conn) => {
                let mut guard = self.inner.state.lock().map_err(|_| DbPoolError::Poisoned)?;
                if guard.closed {
                    guard.total_open = guard.total_open.saturating_sub(1);
                    drop(guard);
                    drop(conn);
                    self.inner.available.notify_all();
                    return Err(DbPoolError::Closed);
                }
                guard.active += 1;
                guard.created_connections += 1;
                Ok(PooledConnection {
                    conn: Some(conn),
                    inner: Arc::clone(&self.inner),
                })
            }
            Err(err) => {
                let mut guard = self
                    .inner
                    .state
                    .lock()
                    .unwrap_or_else(PoisonError::into_inner);
                guard.total_open = guard.total_open.saturating_sub(1);
                drop(guard);
                self.inner.available.notify_one();
                Err(err)
            }
        }
    }

    /// Executes `op` against a borrowed pooled connection and returns it to the pool immediately afterward.
    pub fn with_conn<T, F>(&self, op: F) -> Result<T, DbPoolError>
    where
        F: FnOnce(&mut Connection) -> rusqlite::Result<T>,
    {
        let mut lease = self.acquire()?;
        let conn = lease.conn_mut()?;
        op(conn).map_err(DbPoolError::from)
    }

    /// Executes `op` inside an atomic SQLite transaction on a pooled connection, committing on `Ok`.
    pub fn with_tx<T, F>(&self, op: F) -> Result<T, DbPoolError>
    where
        F: FnOnce(&Transaction<'_>) -> rusqlite::Result<T>,
    {
        let mut lease = self.acquire()?;
        let conn = lease.conn_mut()?;
        let tx = conn.transaction()?;
        let value = op(&tx)?;
        tx.commit()?;
        Ok(value)
    }

    /// Returns the file path when backed by an on-disk SQLite file.
    #[must_use]
    pub fn path(&self) -> Option<&Path> {
        match &self.inner.target {
            DbTarget::File(path) => Some(path.as_path()),
            DbTarget::SharedMemory(_) => None,
        }
    }

    /// Returns current idle, active, and lifetime connection reuse statistics.
    pub fn stats(&self) -> Result<PoolStats, DbPoolError> {
        let guard = self.inner.state.lock().map_err(|_| DbPoolError::Poisoned)?;
        Ok(PoolStats {
            idle_connections: guard.idle.len(),
            active_connections: guard.active,
            total_open: guard.total_open,
            max_size: self.inner.config.max_size,
            created_connections: guard.created_connections,
            reused_checkouts: guard.reused_checkouts,
            is_closed: guard.closed,
        })
    }

    /// Runs periodic `PRAGMA optimize;` plus FTS5 `'optimize'` on a borrowed connection.
    pub fn optimize(&self) -> Result<(), DbPoolError> {
        self.with_conn(|conn| {
            conn.execute_batch(
                "PRAGMA optimize;
                 INSERT INTO rag_chunks_fts(rag_chunks_fts) VALUES ('optimize');
                 INSERT INTO notes_fts(notes_fts) VALUES ('optimize');",
            )
        })
    }

    /// Marks the pool closed, runs `PRAGMA optimize;` on idle connections, and releases their OS file handles.
    pub fn close(&self) -> Result<(), DbPoolError> {
        let drained: Vec<Connection> = {
            let mut guard = self.inner.state.lock().map_err(|_| DbPoolError::Poisoned)?;
            guard.closed = true;
            let count = guard.idle.len();
            guard.total_open = guard.total_open.saturating_sub(count);
            guard.idle.drain(..).collect()
        };

        self.inner.available.notify_all();
        for conn in drained {
            let _optimized = conn.execute_batch("PRAGMA optimize;").is_ok();
            drop(conn);
        }
        Ok(())
    }
}

/// RAII lease for a borrowed SQLite [`Connection`]. Automatically returns the connection to [`DbPool`] on drop.
pub struct PooledConnection {
    conn: Option<Connection>,
    inner: Arc<PoolInner>,
}

impl PooledConnection {
    /// Borrows the underlying SQLite [`Connection`].
    pub fn conn(&self) -> Result<&Connection, DbPoolError> {
        self.conn.as_ref().ok_or(DbPoolError::Closed)
    }

    /// Mutably borrows the underlying SQLite [`Connection`].
    pub fn conn_mut(&mut self) -> Result<&mut Connection, DbPoolError> {
        self.conn.as_mut().ok_or(DbPoolError::Closed)
    }
}

impl Drop for PooledConnection {
    fn drop(&mut self) {
        if let Some(conn) = self.conn.take() {
            self.inner.release_connection(conn);
        }
    }
}

/// Tauri-managed session container holding the active [`DbPool`] across IPC commands without reopening handles.
#[derive(Default)]
pub struct DbSessionManager {
    active: RwLock<Option<DbPool>>,
}

impl DbSessionManager {
    /// Creates an initially empty [`DbSessionManager`].
    #[must_use]
    pub const fn new() -> Self {
        Self {
            active: RwLock::new(None),
        }
    }

    /// Opens (or switches to) a pooled SQLite database at `path`, closing any previously active pool first.
    pub fn open_session(
        &self,
        path: impl Into<PathBuf>,
        config: DbPoolConfig,
    ) -> Result<DbPool, DbPoolError> {
        let next_pool = DbPool::open(path, config)?;
        let previous = {
            let mut guard = self.active.write().map_err(|_| DbPoolError::Poisoned)?;
            guard.replace(next_pool.clone())
        };
        if let Some(old_pool) = previous {
            old_pool.close()?;
        }
        Ok(next_pool)
    }

    /// Returns a cheap `Arc`-backed clone of the currently active [`DbPool`].
    pub fn pool(&self) -> Result<DbPool, DbPoolError> {
        let guard = self.active.read().map_err(|_| DbPoolError::Poisoned)?;
        guard.clone().ok_or(DbPoolError::NoActiveSession)
    }

    /// Closes the active session's [`DbPool`] and releases all pooled SQLite file handles (for example on sign-out).
    pub fn close_session(&self) -> Result<(), DbPoolError> {
        let previous = {
            let mut guard = self.active.write().map_err(|_| DbPoolError::Poisoned)?;
            guard.take()
        };
        if let Some(pool) = previous {
            let optimized = pool.optimize();
            pool.close()?;
            optimized?;
        }
        Ok(())
    }
}
