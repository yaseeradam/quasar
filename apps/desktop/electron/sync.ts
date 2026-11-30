import type { SyncPullResponse, SyncPushResponse, SyncStatusSummary } from '@quasar/shared-contracts';
import type { LocalQuasarStore } from './db.js';

export class BackgroundSyncWorker {
  private store: LocalQuasarStore;
  private syncing = false;
  private online = false;
  private lastError: string | null = null;
  private clockSkewWarning = false;
  private timer: NodeJS.Timeout | null = null;

  constructor(store: LocalQuasarStore) {
    this.store = store;
  }

  public getStatus(): SyncStatusSummary {
    const settings = this.store.getSettings();
    return {
      online: this.online,
      syncing: this.syncing,
      pendingEvents: this.store.getPendingOutboxCount(),
      lastSyncedAt: this.store.getLastSyncedAt(),
      lastError: this.lastError,
      clockSkewWarning: this.clockSkewWarning,
      serverUrl: settings.syncServerUrl,
      deviceId: this.store.getDeviceId(),
    };
  }

  public start(): void {
    // Startup jitter (3-8s) to avoid school-lab thundering herd
    const jitterMs = 3000 + Math.floor(Math.random() * 5000);
    setTimeout(() => {
      void this.syncNow('QSR-001');
      this.timer = setInterval(() => {
        void this.syncNow('QSR-001');
      }, 45_000);
    }, jitterMs);
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public async syncNow(schoolCode = 'QSR-001'): Promise<SyncStatusSummary> {
    if (this.syncing) return this.getStatus();
    this.syncing = true;
    const settings = this.store.getSettings();
    const baseUrl = settings.syncServerUrl.replace(/\/+$/, '');

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      // 1. Push pending outbox events (idempotent)
      const pending = this.store.getPendingOutboxEvents(50);
      if (pending.length > 0) {
        const pushRes = await fetch(`${baseUrl}/api/v1/sync/push`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            schoolCode,
            deviceId: this.store.getDeviceId(),
            clientWallTimeUtc: new Date().toISOString(),
            events: pending,
          }),
        });

        if (!pushRes.ok) {
          throw new Error(`Sync push failed (HTTP ${pushRes.status})`);
        }

        const pushData = (await pushRes.json()) as SyncPushResponse;
        this.clockSkewWarning = Boolean(pushData.clockSkewWarning);
        this.store.markEventsSynced(pushData.results);
      }

      // 2. Pull authoritative classes, rosters, assignments & Focus Lock state
      const afterSeq = this.store.getLastServerSeq();
      const pullRes = await fetch(
        `${baseUrl}/api/v1/sync/pull?schoolCode=${encodeURIComponent(schoolCode)}&afterSeq=${afterSeq}`,
        { signal: controller.signal }
      );
      clearTimeout(timeout);

      if (!pullRes.ok) {
        throw new Error(`Sync pull failed (HTTP ${pullRes.status})`);
      }

      const pullData = (await pullRes.json()) as SyncPullResponse;
      this.store.applyPullSnapshot(pullData);

      // Independent clock skew verification from server UTC
      const skewSec = Math.abs(Date.now() - Date.parse(pullData.serverTimeUtc)) / 1000;
      if (skewSec > 300) {
        this.clockSkewWarning = true;
      }

      this.online = true;
      this.lastError = null;
    } catch (err) {
      this.online = false;
      const msg = err instanceof Error ? err.message : 'Server unreachable';
      // Distinguish offline mode calmly rather than alarming students
      this.lastError = msg.includes('abort') || msg.includes('fetch') ? 'Offline mode active (local SQLite saving all progress)' : msg;
    } finally {
      this.syncing = false;
    }

    return this.getStatus();
  }
}
