import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardList,
  Download,
  Gamepad2,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Unlock,
  Upload,
  Users,
} from 'lucide-react';

const API_BASE = 'http://127.0.0.1:4100';

type NavTab = 'dashboard' | 'classes' | 'students' | 'assignments' | 'reports' | 'settings';

interface DashboardData {
  school: { id: string; name: string; schoolCode: string };
  kpis: {
    totalStudents: number;
    totalClasses: number;
    activeAssignments: number;
    completedMissions: number;
    avgWpm: number;
    avgAccuracy: number;
    connectedDevices: number;
  };
  classes: Array<{
    id: string;
    className: string;
    academicSession: string;
    term: string;
    focusLockWorld: string | null;
    focusLockActive: boolean;
  }>;
  students: Array<{
    id: string;
    classId: string;
    className: string;
    studentNumber: string;
    displayName: string;
    gradeLevel: string;
    level: number;
    xp: number;
    coins: number;
    bestWpm: number;
    avgAccuracy: number;
    completedMissions: number;
    lastActivityAt: string | null;
  }>;
  assignments: Array<{
    id: string;
    classId: string;
    className: string;
    title: string;
    instructions: string;
    mode: string;
    difficulty: string;
    targetWpm: number;
    targetAccuracy: number;
    forgivingPunctuation: boolean;
    deadline: string;
    status: string;
  }>;
  weakKeyHeatmap: Record<string, number>;
  devices: Array<{ device_id: string; last_seen_utc: string; clock_skew_seconds: number }>;
}

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'"],
  ['Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/'],
];

export const App: React.FC = () => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('quasar_teacher_token'));
  const [teacherName, setTeacherName] = useState<string>(() => localStorage.getItem('quasar_teacher_name') ?? '');
  const [email, setEmail] = useState('teacher@quasar.edu');
  const [password, setPassword] = useState('quasar123');
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [tab, setTab] = useState<NavTab>('dashboard');
  const [data, setData] = useState<DashboardData | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Forms
  const [newClassName, setNewClassName] = useState('');
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentBase, setNewStudentBase] = useState<'boy' | 'girl'>('boy');
  const [pinRevealModal, setPinRevealModal] = useState<{ name: string; pin: string } | null>(null);
  const [newAsgTitle, setNewAsgTitle] = useState('');
  const [newAsgMode, setNewAsgMode] = useState<'sentence_race' | 'guided_practice' | 'word_race'>('sentence_race');
  const [newAsgTargetWpm, setNewAsgTargetWpm] = useState(25);
  const [newAsgForgiving, setNewAsgForgiving] = useState(false);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const fetchDashboard = useCallback(async (authToken: string) => {
    const res = await fetch(`${API_BASE}/api/v1/teacher/dashboard`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.status === 401) {
      localStorage.removeItem('quasar_teacher_token');
      setToken(null);
      return;
    }
    if (!res.ok) throw new Error('Failed to load dashboard');
    const json = (await res.json()) as DashboardData;
    setData(json);
    setSelectedClassId((prev) => prev || json.classes[0]?.id || '');
  }, []);

  useEffect(() => {
    if (token) {
      void fetchDashboard(token).catch(() => notify('Sync API unreachable on http://127.0.0.1:4100'));
    }
  }, [token, fetchDashboard]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/teacher/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = (await res.json()) as {
        token?: string;
        teacher?: { name: string };
        error?: string;
      };
      if (!res.ok || !json.token) {
        setAuthError(json.error ?? 'Login failed');
        return;
      }
      localStorage.setItem('quasar_teacher_token', json.token);
      localStorage.setItem('quasar_teacher_name', json.teacher?.name ?? 'Teacher');
      setToken(json.token);
      setTeacherName(json.teacher?.name ?? 'Teacher');
    } catch {
      setAuthError('Cannot reach Sync API at http://127.0.0.1:4100. Make sure the API server is running.');
    } finally {
      setLoading(false);
    }
  };

  const selectedClass = useMemo(
    () => data?.classes.find((c) => c.id === selectedClassId) ?? data?.classes[0] ?? null,
    [data, selectedClassId]
  );

  const filteredStudents = useMemo(() => {
    if (!data) return [];
    return data.students.filter((s) => {
      const matchesClass = !selectedClassId || s.classId === selectedClassId;
      const matchesQuery =
        !search.trim() ||
        s.displayName.toLowerCase().includes(search.toLowerCase()) ||
        s.studentNumber.toLowerCase().includes(search.toLowerCase());
      return matchesClass && matchesQuery;
    });
  }, [data, selectedClassId, search]);

  const toggleFocusLock = async () => {
    if (!token || !selectedClass) return;
    const nextActive = !selectedClass.focusLockActive;
    await fetch(`${API_BASE}/api/v1/teacher/classes/${selectedClass.id}/focus-lock`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ active: nextActive, worldSlug: 'typing_speedway' }),
    });
    await fetchDashboard(token);
    notify(
      nextActive
        ? `Classroom Focus Lock ON for ${selectedClass.className} (Typing Speedway)`
        : `Classroom Focus Lock turned OFF for ${selectedClass.className}`
    );
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newClassName.trim()) return;
    await fetch(`${API_BASE}/api/v1/teacher/classes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ className: newClassName, academicSession: '2026/2027', term: 'First Term' }),
    });
    setNewClassName('');
    await fetchDashboard(token);
    notify('Class created and queued for lab sync.');
  };

  const handleDeleteClass = async (classId: string, name: string) => {
    if (!token) return;
    if (!window.confirm(`Delete class "${name}"? This cannot be undone.`)) return;
    await fetch(`${API_BASE}/api/v1/teacher/classes/${classId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    await fetchDashboard(token);
    notify(`Deleted class ${name}`);
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedClass || !newStudentName.trim()) return;
    const res = await fetch(`${API_BASE}/api/v1/teacher/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        classId: selectedClass.id,
        displayName: newStudentName,
        gradeLevel: selectedClass.className,
        base: newStudentBase,
      }),
    });
    const created = (await res.json()) as { displayName: string; generatedPin: string };
    setNewStudentName('');
    setPinRevealModal({ name: created.displayName, pin: created.generatedPin });
    await fetchDashboard(token);
  };

  const handleResetPin = async (studentId: string, name: string) => {
    if (!token) return;
    const res = await fetch(`${API_BASE}/api/v1/teacher/students/${studentId}/reset-pin`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = (await res.json()) as { generatedPin: string };
    setPinRevealModal({ name, pin: json.generatedPin });
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedClass || !newAsgTitle.trim()) return;
    await fetch(`${API_BASE}/api/v1/teacher/assignments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        classId: selectedClass.id,
        title: newAsgTitle,
        instructions: `Reach ${newAsgTargetWpm} WPM with high accuracy in Typing Speedway.`,
        mode: newAsgMode,
        difficulty: 'intermediate',
        targetWpm: newAsgTargetWpm,
        targetAccuracy: 92,
        forgivingPunctuation: newAsgForgiving,
        deadline: '2026-12-20',
      }),
    });
    setNewAsgTitle('');
    await fetchDashboard(token);
    notify('Assignment published to class lab PCs!');
  };

  const handleExportCsv = async () => {
    if (!token) return;
    const res = await fetch(`${API_BASE}/api/v1/teacher/reports/csv`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quasar-class-report.csv';
    a.click();
    URL.revokeObjectURL(url);
    notify('CSV report downloaded.');
  };

  const handleUploadUsbSync = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    const text = await file.text();
    const parsed = JSON.parse(text) as {
      schoolCode: string;
      deviceId: string;
      exportedAtUtc: string;
      events: unknown[];
    };
    const res = await fetch(`${API_BASE}/api/v1/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        schoolCode: parsed.schoolCode,
        deviceId: parsed.deviceId,
        clientWallTimeUtc: parsed.exportedAtUtc,
        events: parsed.events,
      }),
    });
    if (res.ok) {
      await fetchDashboard(token);
      notify(`Imported ${parsed.events.length} offline student events from USB bundle!`);
    }
    e.target.value = '';
  };

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B1020] p-6">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md space-y-5 rounded-3xl border border-[#36D5F2]/25 bg-[#171D38] p-8 text-white shadow-2xl"
        >
          <div className="text-center">
            <div className="text-xs font-bold uppercase tracking-[0.25em] text-[#36D5F2]">
              QUASAR SCHOOL PORTAL
            </div>
            <h1 className="mt-1 text-2xl font-bold">Teacher Command Centre</h1>
            <p className="mt-1 text-xs text-[#A8B3D1]">
              Demo login: <span className="font-mono-stats text-white">teacher@quasar.edu</span> /{' '}
              <span className="font-mono-stats text-white">quasar123</span>
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#A8B3D1]">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#0B1020] px-4 py-3 text-sm text-white outline-none focus:border-[#36D5F2]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#A8B3D1]">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#0B1020] px-4 py-3 text-sm text-white outline-none focus:border-[#36D5F2]"
            />
          </div>

          {authError && (
            <div className="rounded-xl border border-[#F16C85]/40 bg-[#F16C85]/15 px-3.5 py-2.5 text-xs text-[#F16C85]">
              {authError}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full cursor-pointer rounded-xl bg-gradient-to-r from-[#36D5F2] to-[#8057E5] py-3 text-sm font-bold text-white"
          >
            {loading ? 'Signing in...' : 'Sign In to Teacher Command Centre'}
          </button>
        </form>
      </div>
    );
  }

  const maxWeak = Math.max(1, ...Object.values(data?.weakKeyHeatmap ?? { A: 1 }));

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0B1020]">
      {/* Cosmic Navy Professional SaaS Sidebar */}
      <aside className="flex w-64 shrink-0 flex-col justify-between bg-[#0B1020] p-5 text-white">
        <div>
          <div className="mb-8 flex items-center gap-2.5 px-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#36D5F2] to-[#8057E5] font-bold text-white">
              Q
            </div>
            <div>
              <div className="text-lg font-bold tracking-wider">QUASAR</div>
              <div className="text-[10px] tracking-wider text-[#A8B3D1]">TEACHER COMMAND</div>
            </div>
          </div>

          <nav className="space-y-1.5">
            {(
              [
                ['dashboard', 'Dashboard', LayoutDashboard],
                ['classes', 'My Classes', BookOpen],
                ['students', 'Students', Users],
                ['assignments', 'Assignments', ClipboardList],
                ['reports', 'Reports & USB Sync', BarChart3],
                ['settings', 'Settings', Settings],
              ] as Array<[NavTab, string, React.ComponentType<{ className?: string }>]>
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  tab === id
                    ? 'bg-[#8057E5] text-white shadow-lg shadow-[#8057E5]/25'
                    : 'text-[#A8B3D1] hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </nav>
        </div>

        <div className="border-t border-white/10 pt-4">
          <div className="mb-2 px-2 text-xs text-[#A8B3D1]">
            <div className="font-semibold text-white">{teacherName}</div>
            <div>{data?.school.name}</div>
          </div>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem('quasar_teacher_token');
              setToken(null);
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#F16C85] hover:bg-[#F16C85]/10"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-7">
        {/* Top Header */}
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-[#0B1020]">
                {selectedClass ? `${selectedClass.className} — Computer Lab Overview` : 'School Overview'}
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#43C98B]/15 px-3 py-1 text-xs font-semibold text-[#15803D]">
                <span className="h-2 w-2 rounded-full bg-[#43C98B]" />
                School Code: {data?.school.schoolCode ?? 'QSR-001'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Offline-first lab sync active • {data?.kpis.connectedDevices ?? 0} lab PC(s) synced
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {selectedClass && (
              <button
                type="button"
                onClick={() => void toggleFocusLock()}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition ${
                  selectedClass.focusLockActive
                    ? 'border-[#8057E5] bg-[#8057E5] text-white shadow-md'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-[#8057E5]'
                }`}
              >
                {selectedClass.focusLockActive ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : (
                  <Unlock className="h-3.5 w-3.5" />
                )}
                Classroom Focus Lock: {selectedClass.focusLockActive ? 'Typing Speedway ON' : 'OFF'}
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleExportCsv()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B1020]"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>

            <button
              type="button"
              onClick={() => token && void fetchDashboard(token)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0B1020] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#171D38]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>
        </header>

        {toast && (
          <div className="mb-5 rounded-xl border border-[#43C98B]/40 bg-[#43C98B]/15 px-4 py-2.5 text-xs font-semibold text-[#065F46]">
            {toast}
          </div>
        )}

        {/* DASHBOARD TAB */}
        {tab === 'dashboard' && data && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-xs font-medium text-slate-500">Total Students</div>
                <div className="font-mono-stats mt-2 text-3xl font-bold text-[#0B1020]">
                  {data.kpis.totalStudents}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-xs font-medium text-slate-500">Class Avg Speed</div>
                <div className="font-mono-stats mt-2 text-3xl font-bold text-[#0B1020]">
                  {data.kpis.avgWpm} <span className="text-base font-medium text-slate-500">WPM</span>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-xs font-medium text-slate-500">Class Avg Accuracy</div>
                <div className="font-mono-stats mt-2 text-3xl font-bold text-[#15803D]">
                  {data.kpis.avgAccuracy}%
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="text-xs font-medium text-slate-500">Active Missions</div>
                <div className="font-mono-stats mt-2 text-3xl font-bold text-[#8057E5]">
                  {data.kpis.activeAssignments}
                </div>
              </div>
            </div>

            {/* Weak-Key Remediation Heatmap + Students Needing Support */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-[#0B1020]">Class Weak-Key Heatmap</h2>
                    <p className="text-xs text-slate-500">
                      Aggregated directly from student Typing Speedway keystroke logs
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded bg-[#F16C85]" /> High Error
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded bg-[#FFB547]" /> Needs Practice
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded bg-[#43C98B]/30" /> Strong
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {KEYBOARD_ROWS.map((row, idx) => (
                    <div key={idx} className="flex justify-center gap-1.5">
                      {row.map((key) => {
                        const misses = data.weakKeyHeatmap[key] ?? 0;
                        const ratio = misses / maxWeak;
                        const style =
                          misses === 0
                            ? 'bg-emerald-50 border-emerald-200 text-slate-700'
                            : ratio >= 0.6
                              ? 'bg-[#F16C85] border-[#E11D48] text-white'
                              : 'bg-[#FFB547] border-[#D97706] text-[#0B1020]';
                        return (
                          <div
                            key={key}
                            title={`${key}: ${misses} missed keystrokes`}
                            className={`font-mono-stats flex h-10 min-w-10 items-center justify-center rounded-lg border px-2 text-xs font-bold ${style}`}
                          >
                            {key}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="mb-1 text-base font-bold text-[#0B1020]">
                  Active Worlds & Curriculum
                </h2>
                <p className="mb-4 text-xs text-slate-500">MVP World 1 live; modular slots ready</p>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between rounded-xl border border-[#36D5F2]/40 bg-[#36D5F2]/10 p-3">
                    <div className="flex items-center gap-2.5">
                      <Gamepad2 className="h-5 w-5 text-[#0284C7]" />
                      <div>
                        <div className="text-sm font-bold text-[#0B1020]">Typing Speedway</div>
                        <div className="text-[11px] text-slate-600">Galaxy Circuit + Practice Mode</div>
                      </div>
                    </div>
                    <span className="rounded-full bg-[#43C98B]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#15803D]">
                      ACTIVE
                    </span>
                  </div>
                  <div className="rounded-xl border border-dashed border-slate-200 p-3 text-xs text-slate-500">
                    Next Curriculum Packs (Phase 7): Tech Galaxy • Math Kingdom • Language Valley • Science Planet
                  </div>
                </div>
              </div>
            </div>

            {/* Student Performance Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
                <h2 className="text-base font-bold text-[#0B1020]">Student Performance & Quick PINs</h2>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search student..."
                    className="rounded-xl border border-slate-200 py-1.5 pl-9 pr-3 text-xs outline-none focus:border-[#8057E5]"
                  />
                </div>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Student Name</th>
                    <th className="px-5 py-3">Class</th>
                    <th className="px-5 py-3">Level / XP</th>
                    <th className="px-5 py-3">Best WPM</th>
                    <th className="px-5 py-3">Accuracy</th>
                    <th className="px-5 py-3">Missions</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((stu) => (
                    <tr key={stu.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5 font-semibold text-[#0B1020]">
                        {stu.displayName}
                        <div className="font-mono-stats text-[10px] font-normal text-slate-400">
                          {stu.studentNumber}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{stu.className}</td>
                      <td className="font-mono-stats px-5 py-3.5 text-[#8057E5]">
                        LVL {stu.level} ({stu.xp} XP)
                      </td>
                      <td className="font-mono-stats px-5 py-3.5 font-bold text-[#0284C7]">
                        {stu.bestWpm} WPM
                      </td>
                      <td className="font-mono-stats px-5 py-3.5 font-semibold text-[#15803D]">
                        {stu.avgAccuracy}%
                      </td>
                      <td className="font-mono-stats px-5 py-3.5 text-slate-600">
                        {stu.completedMissions}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleResetPin(stu.id, stu.displayName)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#8057E5]"
                        >
                          <KeyRound className="h-3 w-3" /> New PIN
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CLASSES TAB */}
        {tab === 'classes' && data && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateClass}
              className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <input
                type="text"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="New class name (e.g., Primary 5B or JSS 3A)"
                className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-[#8057E5]"
              />
              <button
                type="submit"
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#8057E5] px-5 py-2.5 text-sm font-bold text-white"
              >
                <Plus className="h-4 w-4" /> Create Class
              </button>
            </form>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {data.classes.map((cls) => (
                <div
                  key={cls.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="text-lg font-bold text-[#0B1020]">{cls.className}</div>
                    <div className="text-xs text-slate-500">
                      {cls.academicSession} • {cls.term}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedClassId(cls.id);
                        setTab('dashboard');
                      }}
                      className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:border-[#0B1020]"
                    >
                      Select
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteClass(cls.id, cls.className)}
                      className="cursor-pointer rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                      title="Delete Class"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STUDENTS TAB */}
        {tab === 'students' && data && (
          <div className="space-y-6">
            <form
              onSubmit={handleAddStudent}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-4"
            >
              <input
                type="text"
                value={newStudentName}
                onChange={(e) => setNewStudentName(e.target.value)}
                placeholder="Student full name"
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm md:col-span-2"
              />
              <select
                value={newStudentBase}
                onChange={(e) => setNewStudentBase(e.target.value as 'boy' | 'girl')}
                className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              >
                <option value="boy">Boy Starter Avatar</option>
                <option value="girl">Girl Starter Avatar</option>
              </select>
              <button
                type="submit"
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#8057E5] px-4 py-2.5 text-sm font-bold text-white"
              >
                <Plus className="h-4 w-4" /> Register & Generate PIN
              </button>
            </form>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 text-sm font-bold">
                Registered Students ({filteredStudents.length})
              </div>
              <div className="space-y-2">
                {filteredStudents.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 p-3"
                  >
                    <div>
                      <div className="font-semibold">{s.displayName}</div>
                      <div className="font-mono-stats text-xs text-slate-500">
                        {s.studentNumber} • {s.className} • Best {s.bestWpm} WPM
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleResetPin(s.id, s.displayName)}
                      className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:border-[#8057E5]"
                    >
                      Generate New 4-Digit PIN
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ASSIGNMENTS TAB */}
        {tab === 'assignments' && data && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateAssignment}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="text-base font-bold">Assign New Typing Speedway Mission</h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <input
                  type="text"
                  value={newAsgTitle}
                  onChange={(e) => setNewAsgTitle(e.target.value)}
                  placeholder="Mission title (e.g., Week 4 Accuracy Race)"
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm md:col-span-2"
                />
                <select
                  value={newAsgMode}
                  onChange={(e) =>
                    setNewAsgMode(e.target.value as 'sentence_race' | 'guided_practice' | 'word_race')
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                >
                  <option value="sentence_race">Sentence Race</option>
                  <option value="word_race">Word Race</option>
                  <option value="guided_practice">Guided Practice</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-xs">
                  <label className="flex items-center gap-2">
                    Target WPM:
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={newAsgTargetWpm}
                      onChange={(e) => setNewAsgTargetWpm(Number(e.target.value))}
                      className="font-mono-stats w-16 rounded-lg border border-slate-200 px-2 py-1"
                    />
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={newAsgForgiving}
                      onChange={(e) => setNewAsgForgiving(e.target.checked)}
                    />
                    Forgiving Capitalization (Primary grades)
                  </label>
                </div>
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl bg-[#8057E5] px-5 py-2.5 text-xs font-bold text-white"
                >
                  Assign Mission to {selectedClass?.className}
                </button>
              </div>
            </form>

            <div className="space-y-3">
              {data.assignments.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="font-bold text-[#0B1020]">{a.title}</div>
                    <div className="text-xs text-slate-500">{a.instructions}</div>
                    <div className="mt-1 text-[11px] font-semibold text-[#8057E5]">
                      {a.className} • Target {a.targetWpm} WPM / {a.targetAccuracy}% Acc • Due{' '}
                      {a.deadline}
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                    {a.status.toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* REPORTS & USB SYNC TAB */}
        {tab === 'reports' && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold">Export School Reports</h2>
              <p className="mt-1 text-xs text-slate-500">
                Download live student performance metrics (WPM, Accuracy, XP, Missions) to CSV or
                use browser Print-to-PDF.
              </p>
              <div className="mt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => void handleExportCsv()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0B1020] px-4 py-2.5 text-xs font-bold text-white"
                >
                  <Download className="h-4 w-4" /> Download CSV Report
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold"
                >
                  Print / Save PDF
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold">Air-Gapped USB Sync Import</h2>
              <p className="mt-1 text-xs text-slate-500">
                For computer labs without internet, import exported <code>.qsync.json</code> bundles
                from student PCs directly into the cloud/school ledger (idempotent — zero duplicates).
              </p>
              <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#8057E5] px-4 py-2.5 text-xs font-bold text-white">
                <Upload className="h-4 w-4" /> Upload .qsync.json Bundle
                <input type="file" accept=".json" onChange={handleUploadUsbSync} className="hidden" />
              </label>
            </div>
          </div>
        )}

        {/* SETTINGS TAB */}
        {tab === 'settings' && data && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-3 text-base font-bold">Synced Lab Devices</h2>
            {data.devices.length === 0 ? (
              <p className="text-xs text-slate-500">No desktop lab PCs have synced yet.</p>
            ) : (
              <div className="space-y-2">
                {data.devices.map((d) => (
                  <div
                    key={d.device_id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-xs"
                  >
                    <span className="font-mono-stats font-bold">{d.device_id}</span>
                    <span className="text-slate-500">
                      Last seen: {new Date(d.last_seen_utc).toLocaleString()}
                    </span>
                    <span
                      className={
                        d.clock_skew_seconds > 300
                          ? 'font-bold text-rose-600'
                          : 'text-emerald-600'
                      }
                    >
                      Clock skew: {d.clock_skew_seconds}s
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* PIN Reveal Modal */}
      {pinRevealModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
            <h3 className="text-lg font-bold text-[#0B1020]">Student Access PIN Generated</h3>
            <p className="mt-1 text-xs text-slate-500">
              Give this 4-digit PIN to <strong>{pinRevealModal.name}</strong> (only shown once):
            </p>
            <div className="font-mono-stats my-5 rounded-2xl bg-[#0B1020] py-4 text-4xl font-bold tracking-[0.35em] text-[#36D5F2]">
              {pinRevealModal.pin}
            </div>
            <button
              type="button"
              onClick={() => setPinRevealModal(null)}
              className="w-full cursor-pointer rounded-xl bg-[#8057E5] py-2.5 text-sm font-bold text-white"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
