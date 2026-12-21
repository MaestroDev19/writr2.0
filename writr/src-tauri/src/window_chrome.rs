//! OS-adaptive desktop window chrome setup backed by `tauri-plugin-decorum`.

use std::fmt;

#[cfg(not(any(target_os = "android", target_os = "ios")))]
use tauri::Manager;
#[cfg(not(any(target_os = "android", target_os = "ios")))]
use tauri_plugin_decorum::WebviewWindowExt;

/// Label of the primary desktop window declared in `tauri.conf.json`.
pub(crate) const MAIN_WINDOW_LABEL: &str = "main";

#[cfg(any(target_os = "macos", test))]
const MACOS_TRAFFIC_LIGHTS_INSET_X: f32 = 12.0;

#[cfg(any(target_os = "macos", test))]
const MACOS_TRAFFIC_LIGHTS_INSET_Y: f32 = 16.0;

/// Errors returned while configuring native desktop window chrome.
#[derive(Debug)]
pub(crate) enum WindowChromeError {
    /// Primary webview window was not found during application setup.
    MainWindowMissing(&'static str),
    /// Native Tauri or decorum chrome configuration failed.
    Tauri(tauri::Error),
}

impl fmt::Display for WindowChromeError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::MainWindowMissing(label) => write!(f, "main webview window `{label}` not found"),
            Self::Tauri(err) => write!(f, "failed to configure window chrome: {err}"),
        }
    }
}

impl std::error::Error for WindowChromeError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            Self::MainWindowMissing(_) => None,
            Self::Tauri(err) => Some(err),
        }
    }
}

impl From<tauri::Error> for WindowChromeError {
    fn from(err: tauri::Error) -> Self {
        Self::Tauri(err)
    }
}

/// Configures the overlay titlebar and OS-specific window chrome on the main window.
///
/// # Errors
///
/// Returns [`WindowChromeError::MainWindowMissing`] if the `main` window is absent,
/// or [`WindowChromeError::Tauri`] if decorum overlay initialization fails.
#[cfg(not(any(target_os = "android", target_os = "ios")))]
pub(crate) fn configure_main_window(app: &tauri::App) -> Result<(), WindowChromeError> {
    let Some(main_window) = app.get_webview_window(MAIN_WINDOW_LABEL) else {
        return Err(WindowChromeError::MainWindowMissing(MAIN_WINDOW_LABEL));
    };

    let _ = main_window.create_overlay_titlebar()?;

    #[cfg(target_os = "macos")]
    {
        let _ = main_window
            .set_traffic_lights_inset(MACOS_TRAFFIC_LIGHTS_INSET_X, MACOS_TRAFFIC_LIGHTS_INSET_Y)?;
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use std::error::Error;

    use super::*;

    #[test]
    fn missing_window_error_displays_label_without_source() {
        let err = WindowChromeError::MainWindowMissing(MAIN_WINDOW_LABEL);
        assert_eq!(err.to_string(), "main webview window `main` not found");
        assert!(err.source().is_none());
    }

    #[test]
    fn macos_traffic_light_insets_are_positive_and_within_header() {
        const {
            assert!(MACOS_TRAFFIC_LIGHTS_INSET_X > 0.0);
            assert!(MACOS_TRAFFIC_LIGHTS_INSET_Y > 0.0);
            assert!(MACOS_TRAFFIC_LIGHTS_INSET_Y < 48.0);
        }
    }
}
