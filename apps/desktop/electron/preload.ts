import { contextBridge, ipcRenderer } from 'electron';
import type {
  Assignment,
  AvatarConfig,
  Classroom,
  DailyMissionStatus,
  DesktopSettings,
  School,
  StudentProfile,
  SyncStatusSummary,
  TypingRaceResult,
  VehicleId,
} from '@quasar/shared-contracts';
import type { PinAuthResult, RecordSessionInput } from './db.js';

export interface QuasarBridgeAPI {
  getSchools: () => Promise<School[]>;
  getSchoolByCode: (code: string) => Promise<School | null>;
  getClasses: (schoolId: string) => Promise<Classroom[]>;
  getStudents: (classId: string) => Promise<StudentProfile[]>;
  getStudentById: (studentId: string) => Promise<StudentProfile | null>;
  authenticatePin: (studentId: string, pin: string) => Promise<PinAuthResult>;
  updateAvatar: (
    studentId: string,
    avatar: AvatarConfig,
    selectedVehicle?: VehicleId
  ) => Promise<StudentProfile | null>;
  recordTypingSession: (
    input: RecordSessionInput
  ) => Promise<{ result: TypingRaceResult; student: StudentProfile }>;
  getStudentHistory: (studentId: string) => Promise<TypingRaceResult[]>;
  getAssignments: (classId: string) => Promise<Assignment[]>;
  getDailyMissions: (studentId: string) => Promise<DailyMissionStatus[]>;
  getSettings: () => Promise<DesktopSettings>;
  updateSettings: (patch: Partial<DesktopSettings>) => Promise<DesktopSettings>;
  getSyncStatus: () => Promise<SyncStatusSummary>;
  triggerSync: (schoolCode?: string) => Promise<SyncStatusSummary>;
  exportUsbSync: (schoolCode: string) => Promise<{ ok: boolean; filePath?: string }>;
  openTeacherPortal: () => Promise<void>;
}

const api: QuasarBridgeAPI = {
  getSchools: () => ipcRenderer.invoke('quasar:getSchools'),
  getSchoolByCode: (code) => ipcRenderer.invoke('quasar:getSchoolByCode', code),
  getClasses: (schoolId) => ipcRenderer.invoke('quasar:getClasses', schoolId),
  getStudents: (classId) => ipcRenderer.invoke('quasar:getStudents', classId),
  getStudentById: (studentId) => ipcRenderer.invoke('quasar:getStudentById', studentId),
  authenticatePin: (studentId, pin) => ipcRenderer.invoke('quasar:authenticatePin', studentId, pin),
  updateAvatar: (studentId, avatar, selectedVehicle) =>
    ipcRenderer.invoke('quasar:updateAvatar', studentId, avatar, selectedVehicle),
  recordTypingSession: (input) => ipcRenderer.invoke('quasar:recordTypingSession', input),
  getStudentHistory: (studentId) => ipcRenderer.invoke('quasar:getStudentHistory', studentId),
  getAssignments: (classId) => ipcRenderer.invoke('quasar:getAssignments', classId),
  getDailyMissions: (studentId) => ipcRenderer.invoke('quasar:getDailyMissions', studentId),
  getSettings: () => ipcRenderer.invoke('quasar:getSettings'),
  updateSettings: (patch) => ipcRenderer.invoke('quasar:updateSettings', patch),
  getSyncStatus: () => ipcRenderer.invoke('quasar:getSyncStatus'),
  triggerSync: (schoolCode) => ipcRenderer.invoke('quasar:triggerSync', schoolCode),
  exportUsbSync: (schoolCode) => ipcRenderer.invoke('quasar:exportUsbSync', schoolCode),
  openTeacherPortal: () => ipcRenderer.invoke('quasar:openTeacherPortal'),
};

contextBridge.exposeInMainWorld('quasarAPI', api);
