import path from 'node:path';
import { createSyncApp } from './app.js';
import { QuasarCloudStore } from './store.js';

const PORT = Number(process.env.PORT ?? 4100);
const DB_PATH = path.resolve(process.cwd(), 'data', 'quasar_cloud.db');

const store = new QuasarCloudStore(DB_PATH);
const app = createSyncApp(store);

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[QUASAR Sync & Teacher API] Listening on http://127.0.0.1:${PORT}`);
  console.log(`[QUASAR Sync & Teacher API] SQLite ledger: ${DB_PATH}`);
});
