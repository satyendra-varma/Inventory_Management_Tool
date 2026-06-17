/**
 * Tauri Shim / Mock Module
 * Allows Vite to bundle and execute cleanly in browser/development mode,
 * while preventing dynamic import physical failures.
 */

class DummyDatabase {
  static async load(path: string) {
    console.log(`[Tauri Shim] Mock DB loaded for path: ${path}`);
    return new DummyDatabase();
  }

  async execute(sql: string, bindValues?: any[]) {
    console.log(`[Tauri Shim] Mock execute: ${sql.substring(0, 50)}...`, bindValues);
    return { rowsAffected: 0, lastInsertId: 0 };
  }

  async select(sql: string, bindValues?: any[]) {
    console.log(`[Tauri Shim] Mock select: ${sql.substring(0, 50)}...`, bindValues);
    return [];
  }
}

// Default export simulates the '@tauri-apps/plugin-sql' plugin default export
export default DummyDatabase;

// Named export simulates '@tauri-apps/api/core' invoke method
export const invoke = async (cmd: string, args?: any): Promise<any> => {
  console.log(`[Tauri Shim] Mock native invoke triggered on command: ${cmd}`, args);
  return true;
};
