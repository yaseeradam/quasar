import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { AvatarConfig, DesktopSettings, VehicleId } from '@quasar/shared-contracts';
import { LocalQuasarStore, type RecordSessionInput } from './db.js';
import { BackgroundSyncWorker } from './sync.js';

let mainWindow: BrowserWindow | null = null;
let store: LocalQuasarStore | null = null;
let syncWorker: BackgroundSyncWorker | null = null;

function createWindow(): void {
  const preloadPath = path.join(__dirname, 'preload.cjs');

  mainWindow = new BrowserWindow({
    width: 1366,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    title: 'QUASAR — Your World. Your Mission. Your Future.',
    backgroundColor: '#0B1020',
    autoHideMenuBar: true,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });

  const devUrl = process.env.QUASAR_DEV_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers(db: LocalQuasarStore, sync: BackgroundSyncWorker): void {
  ipcMain.handle('quasar:getSchools', () => db.getAllSchools());
  ipcMain.handle('quasar:getSchoolByCode', (_e, code: string) => db.getSchoolByCode(code));
  ipcMain.handle('quasar:getClasses', (_e, schoolId: string) => db.getClassesForSchool(schoolId));
  ipcMain.handle('quasar:getStudents', (_e, classId: string) => db.getStudentsForClass(classId));
  ipcMain.handle('quasar:getStudentById', (_e, studentId: string) => db.getStudentById(studentId));
  ipcMain.handle('quasar:authenticatePin', (_e, studentId: string, pin: string) =>
    db.authenticateStudentPin(studentId, pin)
  );
  ipcMain.handle(
    'quasar:updateAvatar',
    (_e, studentId: string, avatar: AvatarConfig, selectedVehicle?: VehicleId) =>
      db.updateStudentAvatar(studentId, avatar, selectedVehicle)
  );
  ipcMain.handle('quasar:recordTypingSession', (_e, input: RecordSessionInput) => {
    const outcome = db.recordTypingSession(input);
    // Fire non-blocking background sync after saving locally
    void sync.syncNow('QSR-001');
    return outcome;
  });
  ipcMain.handle('quasar:getStudentHistory', (_e, studentId: string) =>
    db.getStudentHistory(studentId)
  );
  ipcMain.handle('quasar:getAssignments', (_e, classId: string) =>
    db.getAssignmentsForClass(classId)
  );
  ipcMain.handle('quasar:getDailyMissions', (_e, studentId: string) =>
    db.getDailyMissionsForStudent(studentId)
  );
  ipcMain.handle('quasar:getSettings', () => db.getSettings());
  ipcMain.handle('quasar:updateSettings', (_e, patch: Partial<DesktopSettings>) => {
    const updated = db.updateSettings(patch);
    if (mainWindow && typeof patch.fullscreen === 'boolean') {
      mainWindow.setFullScreen(patch.fullscreen);
    }
    return updated;
  });
  ipcMain.handle('quasar:getSyncStatus', () => sync.getStatus());
  ipcMain.handle('quasar:triggerSync', (_e, schoolCode?: string) =>
    sync.syncNow(schoolCode ?? 'QSR-001')
  );
  ipcMain.handle('quasar:exportUsbSync', async (_e, schoolCode: string) => {
    const content = db.exportUsbSyncBundle(schoolCode);
    const saveResult = await dialog.showSaveDialog({
      title: 'Export Quasar Offline Sync Bundle (USB)',
      defaultPath: `quasar-sync-${schoolCode}-${new Date().toISOString().slice(0, 10)}.qsync.json`,
      filters: [{ name: 'Quasar Sync Bundle', extensions: ['json'] }],
    });
    if (saveResult.canceled || !saveResult.filePath) {
      return { ok: false };
    }
    fs.writeFileSync(saveResult.filePath, content, 'utf-8');
    return { ok: true, filePath: saveResult.filePath };
  });
  ipcMain.handle('quasar:openTeacherPortal', async () => {
    await shell.openExternal('http://127.0.0.1:5174');
  });
}

app.whenReady().then(() => {
  const dataDir = path.join(app.getPath('userData'), 'quasar-data');
  store = new LocalQuasarStore(dataDir);
  syncWorker = new BackgroundSyncWorker(store);
  registerIpcHandlers(store, syncWorker);
  createWindow();
  syncWorker.start();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  syncWorker?.stop();
  store?.close();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
