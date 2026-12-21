use std::fmt;
use std::time::Duration;

/// Typed errors returned by [`super::DbPool`] and [`super::DbSessionManager`].
#[derive(Debug)]
pub enum DbPoolError {
    /// Underlying SQLite failure.
    Sqlite(rusqlite::Error),
    /// Filesystem failure while preparing the database directory.
    Io(std::io::Error),
    /// Invalid pool configuration value.
    InvalidConfig(&'static str),
    /// Timed out waiting for an available connection from the bounded pool.
    AcquireTimeout(Duration),
    /// The pool has been explicitly closed (for example on sign-out).
    Closed,
    /// No active database pool is currently open in [`super::DbSessionManager`].
    NoActiveSession,
    /// Internal synchronization lock was poisoned by a panicking thread.
    Poisoned,
}

impl fmt::Display for DbPoolError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Sqlite(err) => write!(f, "sqlite error: {err}"),
            Self::Io(err) => write!(f, "database io error: {err}"),
            Self::InvalidConfig(msg) => write!(f, "invalid database pool config: {msg}"),
            Self::AcquireTimeout(wait) => {
                write!(f, "timed out after {wait:?} waiting for pooled sqlite connection")
            }
            Self::Closed => f.write_str("database connection pool is closed"),
            Self::NoActiveSession => f.write_str("no active user database session is open"),
            Self::Poisoned => f.write_str("database connection pool lock poisoned"),
        }
    }
}

impl std::error::Error for DbPoolError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            Self::Sqlite(err) => Some(err),
            Self::Io(err) => Some(err),
            Self::InvalidConfig(_)
            | Self::AcquireTimeout(_)
            | Self::Closed
            | Self::NoActiveSession
            | Self::Poisoned => None,
        }
    }
}

impl From<rusqlite::Error> for DbPoolError {
    fn from(err: rusqlite::Error) -> Self {
        Self::Sqlite(err)
    }
}

impl From<std::io::Error> for DbPoolError {
    fn from(err: std::io::Error) -> Self {
        Self::Io(err)
    }
}

/// Safe conversion for Tauri IPC boundaries without leaking internal SQL or filesystem paths.
impl From<DbPoolError> for String {
    fn from(err: DbPoolError) -> Self {
        match err {
            DbPoolError::InvalidConfig(msg) => format!("Invalid database configuration: {msg}"),
            DbPoolError::AcquireTimeout(_) => {
                "Database is busy. Please try again in a moment.".to_owned()
            }
            DbPoolError::Closed | DbPoolError::NoActiveSession => {
                "Database session is not open.".to_owned()
            }
            DbPoolError::Sqlite(_) | DbPoolError::Io(_) | DbPoolError::Poisoned => {
                "A local database error occurred.".to_owned()
            }
        }
    }
}
