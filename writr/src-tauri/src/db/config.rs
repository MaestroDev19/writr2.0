use std::time::Duration;

use super::error::DbPoolError;

/// Configuration for [`super::DbPool`] connection sizing, timeouts, and SQLite PRAGMAs.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct DbPoolConfig {
    pub max_size: usize,
    pub min_idle: usize,
    pub acquire_timeout: Duration,
    pub busy_timeout: Duration,
    pub cache_size_kib: u32,
    pub mmap_size_bytes: u64,
    pub statement_cache_capacity: usize,
}

impl Default for DbPoolConfig {
    fn default() -> Self {
        Self {
            max_size: 8,
            min_idle: 2,
            acquire_timeout: Duration::from_secs(5),
            busy_timeout: Duration::from_secs(5),
            cache_size_kib: 64_000,
            mmap_size_bytes: 268_435_456,
            statement_cache_capacity: 64,
        }
    }
}

impl DbPoolConfig {
    /// Starts building a customized [`DbPoolConfig`].
    #[must_use]
    pub fn builder() -> DbPoolConfigBuilder {
        DbPoolConfigBuilder {
            config: Self::default(),
        }
    }

    /// Validates sizing invariants before opening a pool.
    pub fn validate(&self) -> Result<(), DbPoolError> {
        if self.max_size == 0 {
            return Err(DbPoolError::InvalidConfig("max_size must be at least 1"));
        }
        if self.min_idle > self.max_size {
            return Err(DbPoolError::InvalidConfig("min_idle cannot exceed max_size"));
        }
        if self.acquire_timeout.is_zero() {
            return Err(DbPoolError::InvalidConfig("acquire_timeout must be non-zero"));
        }
        Ok(())
    }
}

/// Fluent builder for [`DbPoolConfig`].
#[derive(Debug, Clone, Copy)]
pub struct DbPoolConfigBuilder {
    config: DbPoolConfig,
}

impl DbPoolConfigBuilder {
    #[must_use]
    pub const fn max_size(mut self, max_size: usize) -> Self {
        self.config.max_size = max_size;
        self
    }

    #[must_use]
    pub const fn min_idle(mut self, min_idle: usize) -> Self {
        self.config.min_idle = min_idle;
        self
    }

    #[must_use]
    pub const fn acquire_timeout(mut self, timeout: Duration) -> Self {
        self.config.acquire_timeout = timeout;
        self
    }

    #[must_use]
    pub const fn busy_timeout(mut self, timeout: Duration) -> Self {
        self.config.busy_timeout = timeout;
        self
    }

    #[must_use]
    pub const fn cache_size_kib(mut self, cache_size_kib: u32) -> Self {
        self.config.cache_size_kib = cache_size_kib;
        self
    }

    #[must_use]
    pub const fn mmap_size_bytes(mut self, mmap_size_bytes: u64) -> Self {
        self.config.mmap_size_bytes = mmap_size_bytes;
        self
    }

    #[must_use]
    pub const fn statement_cache_capacity(mut self, capacity: usize) -> Self {
        self.config.statement_cache_capacity = capacity;
        self
    }

    /// Validates and builds the [`DbPoolConfig`].
    pub fn build(self) -> Result<DbPoolConfig, DbPoolError> {
        self.config.validate()?;
        Ok(self.config)
    }
}

/// Live snapshot of [`super::DbPool`] connection lifecycle metrics.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PoolStats {
    pub idle_connections: usize,
    pub active_connections: usize,
    pub total_open: usize,
    pub max_size: usize,
    pub created_connections: u64,
    pub reused_checkouts: u64,
    pub is_closed: bool,
}
