use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};

use tauri::Manager;

pub mod db;
pub mod notes;
pub mod retrieval;
mod web_fetch;
mod window_chrome;

fn stronghold_kdf(pass: &str) -> Vec<u8> {
    let mut key = Vec::with_capacity(32);
    let mut state = 0u64;
    for i in 0..4u64 {
        let mut hasher = DefaultHasher::new();
        pass.hash(&mut hasher);
        i.hash(&mut hasher);
        state.hash(&mut hasher);
        state = hasher.finish();
        key.extend_from_slice(&state.to_le_bytes());
    }
    key
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let run_result = tauri::Builder::default()
        .manage(db::DbSessionManager::new())
        .manage(retrieval::CoalescingReindexer::default())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_persisted_scope::init())
        .plugin(tauri_plugin_decorum::init())
        .plugin(tauri_plugin_window_state::Builder::new().build())
        .plugin(tauri_plugin_websocket::init())
        .plugin(tauri_plugin_upload::init())
        .plugin(tauri_plugin_stronghold::Builder::new(stronghold_kdf).build())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_single_instance::init(|_app, _args, _cwd| {}))
        .plugin(tauri_plugin_positioner::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(tauri_plugin_log::log::LevelFilter::Info)
                .build(),
        )
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let db_path = app.path().app_data_dir()?.join("writr.db");
            let sessions = app.state::<db::DbSessionManager>();
            sessions
                .open_session(db_path, db::DbPoolConfig::default())
                .map_err(Box::<dyn std::error::Error>::from)?;
            window_chrome::configure_main_window(app).map_err(Into::into)
        })
        .invoke_handler(tauri::generate_handler![
            web_fetch::fetch_web_html,
            retrieval::command::reindex_document,
            db::manuscript::db_load_manuscript,
            db::manuscript::db_upsert_book,
            db::manuscript::db_delete_book,
            db::manuscript::db_upsert_page,
            db::manuscript::db_delete_page,
            db::manuscript::db_reorder_pages
        ])
        .run(tauri::generate_context!());
    if let Err(err) = run_result {
        eprintln!("error while running tauri application: {err}");
    }
}
