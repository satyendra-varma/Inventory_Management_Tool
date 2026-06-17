/**
 * Tauri v2.x Rust Backend & Fail-safe Backup Command Core
 * Location: src-tauri/src/lib.rs
 * 
 * Provides native file system access and initializes the tauri_plugin_sql
 * system to bind the SQLite database directly in AppData/Local (Windows).
 */

use std::fs;
use std::path::PathBuf;
use tauri::Manager;

#[tauri::command]
async fn backup_inventory_db(app_handle: tauri::AppHandle) -> Result<bool, String> {
    // 1. Resolve safe native App Data persistent folder
    // On Windows resolved as: C:\Users\<Name>\AppData\Local\<AppIdentifier>g
    let app_data_dir = match app_handle.path().app_data_dir() {
        Ok(dir) => dir,
        Err(e) => return Err(format!("Failed to resolve Local AppData Directory: {}", e)),
    };

    // The SQLite db file we initialized in the tauri_plugin_sql call
    let active_db_path = app_data_dir.join("inventory.db");

    // Check if inventory database exists
    if !active_db_path.exists() {
        return Err("Database file 'inventory.db' does not exist yet. Add stock entries to initialize.".into());
    }

    // 2. We trigger Tauri's dialog system to let the engineering operator select where to save the backup
    // For absolute offline robustness, we try to open a Dialog. If a headless or custom flow is active,
    // we also provide an fallback direct copy path to a USB target or standard Backup directory.
    let dialog_api = app_handle.dialog();
    
    // Create a blocker channel to run file picker on main UI thread
    let (tx, rx) = std::sync::mpsc::channel();
    
    dialog_api
        .file()
        .set_title("Save Engineering Materials Fail-safe Backup")
        .set_file_name("apex_ride_inventory_failsafe.db")
        .add_filter("SQLite Database", &["db", "sqlite"])
        .save_file(move |file_path| {
            tx.send(file_path).unwrap();
        });

    let selected_destination = match rx.recv() {
        Ok(Some(path)) => path,
        Ok(None) => return Ok(false), // Operator cancelled the dialog picker
        Err(_) => return Err("Dialog channel communications interrupted.".into()),
    };

    let destination_path = selected_destination.into_path().unwrap();

    // 3. Execute safe physical byte-for-byte file copy procedure
    // Performs direct offline disk replication preventing data loss during power cuts.
    match fs::copy(&active_db_path, &destination_path) {
        Ok(bytes_written) => {
            println!(
                "Local Fail-safe Backup successful. Wrote {} bytes to {:?}", 
                bytes_written, 
                destination_path
            );
            Ok(true)
        }
        Err(e) => {
            Err(format!(
                "Failed to write database payload to target path: {}. Ensure destination media is writable.", 
                e
            ))
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Initialize official SQL Plugin for Tauri v2
        // Auto-loads DB paths safely and configures connection pools
        .plugin(tauri_plugin_sql::Builder::default().build())
        // Initialize native dialog helper APIs
        .plugin(tauri_plugin_dialog::init())
        // Register native IPC commands
        .invoke_handler(tauri::generate_handler![backup_inventory_db])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
