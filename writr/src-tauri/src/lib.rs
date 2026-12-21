pub mod db;
pub mod notes;
pub mod retrieval;
mod web_fetch;
mod window_chrome;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let run_result = tauri::Builder::default()
        .manage(db::DbSessionManager::new())
        .manage(retrieval::CoalescingReindexer::default())
        .plugin(tauri_plugin_decorum::init())
        .plugin(tauri_plugin_window_state::Builder::new().build())
        .plugin(tauri_plugin_websocket::init())
        .plugin(tauri_plugin_upload::init())
        .plugin(
            tauri_plugin_stronghold::Builder::new(|pass| {
                use std::collections::hash_map::DefaultHasher;
                use std::hash::{Hash, Hasher};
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
            })
            .build(),
        )
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_sql::Builder::new().build())
        .plugin(tauri_plugin_single_instance::init(|_app, _args, _cwd| {}))
        .plugin(tauri_plugin_positioner::init())
        .plugin(tauri_plugin_persisted_scope::init())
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
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| window_chrome::configure_main_window(app).map_err(Into::into))
        .invoke_handler(tauri::generate_handler![greet, web_fetch::fetch_web_html, retrieval::command::reindex_document])
        .run(tauri::generate_context!());
    if let Err(err) = run_result {
        eprintln!("error while running tauri application: {err}");
    }
}
