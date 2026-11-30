import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  RefreshCw,
  Sliders,
  Target,
  X,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  type Assignment,
  type DailyMissionStatus,
  type DesktopSettings,
  type GraphicsPreset,
  type StudentProfile,
  type SyncStatusSummary,
} from '@quasar/shared-contracts';
import { getQuasarBridge } from '../lib/bridge';
import { quasarAudio } from '../lib/audio';

export type HubModalKind = 'missions' | 'achievements' | 'settings' | 'sync' | null;

interface HubOverlaysProps {
  modal: HubModalKind;
  student: StudentProfile;
  schoolCode: string;
  assignments: Assignment[];
  dailyMissions: DailyMissionStatus[];
  settings: DesktopSettings;
  syncStatus: SyncStatusSummary | null;
  onClose: () => void;
  onLaunchSpeedway: () => void;
  onSettingsChanged: (updated: DesktopSettings) => void;
  onSyncUpdated: (status: SyncStatusSummary) => void;
}

export const HubOverlays: React.FC<HubOverlaysProps> = ({
  modal,
  student,
  schoolCode,
  assignments,
  dailyMissions,
  settings,
  syncStatus,
  onClose,
  onLaunchSpeedway,
  onSettingsChanged,
  onSyncUpdated,
}) => {
  const bridge = getQuasarBridge();
  const [syncingNow, setSyncingNow] = useState(false);
  const [usbMsg, setUsbMsg] = useState<string | null>(null);
  const [serverUrlDraft, setServerUrlDraft] = useState(settings.syncServerUrl);

  if (!modal) return null;

  const updateSetting = async (patch: Partial<DesktopSettings>) => {
    quasarAudio.click();
    const updated = await bridge.updateSettings(patch);
    if (typeof updated.sfxVolume === 'number') {
      quasarAudio.setSfxVolume(updated.sfxVolume);
    }
    onSettingsChanged(updated);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B1020]/75 p-4 backdrop-blur-sm">
      <div className="glass-cosmic relative max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-[#0B1020] text-[#A8B3D1] hover:text-white"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        {modal === 'missions' && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <Target className="h-6 w-6 text-[#36D5F2]" />
              <div>
                <h2 className="text-xl font-bold text-white">Academy Mission Board</h2>
                <p className="text-xs text-[#A8B3D1]">Daily Missions & Teacher Assignments</p>
              </div>
            </div>

            <div>
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#36D5F2]">
                Daily Missions
              </h3>
              <div className="space-y-2.5">
                {dailyMissions.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#0B1020]/80 p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-bold text-white">
                        {m.completed && <CheckCircle2 className="h-4 w-4 text-[#43C98B]" />}
                        {m.title}
                      </div>
                      <div className="mt-0.5 text-xs text-[#A8B3D1]">{m.description}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono-stats text-xs font-bold text-[#FFB547]">
                        +{m.xpReward} XP
                      </div>
                      <div className="mt-1 text-[11px] text-[#36D5F2]">
                        {m.current}/{m.target}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#FFB547]">
                Class Assignments ({assignments.length})
              </h3>
              <div className="space-y-2.5">
                {assignments.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#FFB547]/30 bg-[#0B1020]/80 p-4"
                  >
                    <div>
                      <div className="font-bold text-white">{a.title}</div>
                      <div className="mt-0.5 text-xs text-[#A8B3D1]">{a.instructions}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onLaunchSpeedway();
                      }}
                      className="shrink-0 cursor-pointer rounded-xl bg-[#36D5F2] px-4 py-2 text-xs font-bold text-[#0B1020]"
                    >
                      Play Now
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {modal === 'achievements' && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <Award className="h-6 w-6 text-[#FFB547]" />
              <div>
                <h2 className="text-xl font-bold text-white">Achievements & Learning Progress</h2>
                <p className="text-xs text-[#A8B3D1]">
                  {student.displayName} • Level {student.level} • Best Speed {student.bestWpm} WPM •{' '}
                  Avg Accuracy {student.avgAccuracy}%
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {ACHIEVEMENTS.map((ach) => {
                const earned = student.unlockedAchievements.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`rounded-2xl border p-4 ${
                      earned
                        ? 'border-[#FFB547]/50 bg-[#FFB547]/10'
                        : 'border-white/10 bg-[#0B1020]/50 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white">{ach.name}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          earned
                            ? 'bg-[#43C98B]/20 text-[#43C98B]'
                            : 'bg-white/10 text-[#A8B3D1]'
                        }`}
                      >
                        {earned ? 'UNLOCKED' : 'LOCKED'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#A8B3D1]">{ach.description}</p>
                    <div className="font-mono-stats mt-2 text-[11px] text-[#FFB547]">
                      +{ach.xpBonus} XP • +{ach.coinBonus} Coins
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {modal === 'settings' && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <Sliders className="h-6 w-6 text-[#36D5F2]" />
              <div>
                <h2 className="text-xl font-bold text-white">Graphics, Audio & Accessibility</h2>
                <p className="text-xs text-[#A8B3D1]">
                  Tuned for ordinary school computers (including 2D fallback mode)
                </p>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#A8B3D1]">
                Graphics Preset
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    ['low', 'Low (Fastest)'],
                    ['medium', 'Medium'],
                    ['high', 'High'],
                    ['2d-fallback', '2D Lab Mode'],
                  ] as Array<[GraphicsPreset, string]>
                ).map(([preset, label]) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => void updateSetting({ graphicsPreset: preset })}
                    className={`cursor-pointer rounded-xl border py-2.5 text-xs font-bold transition ${
                      settings.graphicsPreset === preset
                        ? 'border-[#36D5F2] bg-[#36D5F2]/20 text-[#36D5F2]'
                        : 'border-white/10 bg-[#0B1020] text-[#A8B3D1]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 flex justify-between text-xs font-semibold text-[#A8B3D1]">
                <span>Sound Effects Volume</span>
                <span className="font-mono-stats text-white">
                  {Math.round(settings.sfxVolume * 100)}%
                </span>
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => void updateSetting({ sfxVolume: Number(e.target.value) })}
                className="w-full accent-[#36D5F2]"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0B1020]/70 p-3.5">
              <div>
                <div className="text-sm font-semibold text-white">Fullscreen Mode</div>
                <div className="text-xs text-[#A8B3D1]">Toggle immersive full-screen classroom view</div>
              </div>
              <input
                type="checkbox"
                checked={settings.fullscreen}
                onChange={(e) => void updateSetting({ fullscreen: e.target.checked })}
                className="h-5 w-5 accent-[#36D5F2]"
              />
            </div>

            <div className="space-y-2 rounded-xl border border-white/10 bg-[#0B1020]/70 p-3.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#A8B3D1]">
                School Sync Server URL (LAN or Cloud)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={serverUrlDraft}
                  onChange={(e) => setServerUrlDraft(e.target.value)}
                  className="font-mono-stats flex-1 rounded-lg border border-white/15 bg-[#171D38] px-3 py-2 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => void updateSetting({ syncServerUrl: serverUrlDraft })}
                  className="cursor-pointer rounded-lg bg-[#8057E5] px-4 py-2 text-xs font-bold text-white"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}

        {modal === 'sync' && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              {syncStatus?.online ? (
                <Cloud className="h-6 w-6 text-[#43C98B]" />
              ) : (
                <CloudOff className="h-6 w-6 text-[#FFB547]" />
              )}
              <div>
                <h2 className="text-xl font-bold text-white">Connection & Offline Sync Status</h2>
                <p className="text-xs text-[#A8B3D1]">
                  Device ID: <span className="font-mono-stats text-white">{syncStatus?.deviceId}</span>
                </p>
              </div>
            </div>

            {syncStatus?.clockSkewWarning && (
              <div className="rounded-xl border border-[#F16C85]/50 bg-[#F16C85]/15 p-3.5 text-xs text-[#F16C85]">
                Warning: This lab PC&apos;s Windows clock appears out of sync with the school server
                (possible dead CMOS battery). Offline gameplay still saves safely — please ask IT to
                update the Windows date/time.
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#0B1020]/80 p-4">
                <div className="text-[11px] uppercase text-[#A8B3D1]">Status</div>
                <div
                  className={`mt-1 text-base font-bold ${
                    syncStatus?.online ? 'text-[#43C98B]' : 'text-[#FFB547]'
                  }`}
                >
                  {syncStatus?.online ? 'Online & Synced' : 'Offline-First Active'}
                </div>
              </div>
              <div className="rounded-xl bg-[#0B1020]/80 p-4">
                <div className="text-[11px] uppercase text-[#A8B3D1]">Unsynced Local Events</div>
                <div className="font-mono-stats mt-1 text-base font-bold text-[#36D5F2]">
                  {syncStatus?.pendingEvents ?? 0} queued in SQLite
                </div>
              </div>
            </div>

            <div className="text-xs text-[#A8B3D1]">
              Last successful sync:{' '}
              <span className="font-mono-stats text-white">
                {syncStatus?.lastSyncedAt
                  ? new Date(syncStatus.lastSyncedAt).toLocaleString()
                  : 'Never (operating locally)'}
              </span>
              {syncStatus?.lastError && (
                <div className="mt-1 text-[#FFB547]">{syncStatus.lastError}</div>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={syncingNow}
                onClick={async () => {
                  quasarAudio.click();
                  setSyncingNow(true);
                  try {
                    const updated = await bridge.triggerSync(schoolCode);
                    onSyncUpdated(updated);
                  } finally {
                    setSyncingNow(false);
                  }
                }}
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#36D5F2] to-[#8057E5] py-3 text-xs font-bold text-white"
              >
                <RefreshCw className={`h-4 w-4 ${syncingNow ? 'animate-spin' : ''}`} />
                {syncingNow ? 'Syncing with Server...' : 'Sync Now'}
              </button>

              <button
                type="button"
                onClick={async () => {
                  quasarAudio.click();
                  const res = await bridge.exportUsbSync(schoolCode);
                  if (res.ok && res.filePath) {
                    setUsbMsg(`Saved USB sync bundle to ${res.filePath}`);
                  }
                }}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-[#0B1020] px-4 py-3 text-xs font-semibold text-white hover:border-[#36D5F2]"
              >
                <Download className="h-4 w-4 text-[#FFB547]" /> Export USB Sync (.qsync.json)
              </button>
            </div>

            {usbMsg && <div className="text-xs text-[#43C98B]">{usbMsg}</div>}
          </div>
        )}
      </div>
    </div>
  );
};
