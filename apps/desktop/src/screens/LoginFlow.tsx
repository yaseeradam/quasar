import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Delete,
  ExternalLink,
  GraduationCap,
  KeyRound,
  Lock,
  School as SchoolIcon,
  ShieldCheck,
  Sparkles,
  Users,
  WifiOff,
} from 'lucide-react';
import type { Classroom, School, StudentProfile, SyncStatusSummary } from '@quasar/shared-contracts';
import { QuasarLogo } from '../components/QuasarLogo';
import { getQuasarBridge } from '../lib/bridge';
import { quasarAudio } from '../lib/audio';

interface LoginFlowProps {
  syncStatus: SyncStatusSummary | null;
  onAuthenticated: (student: StudentProfile, classroom: Classroom, school: School) => void;
}

type LoginStep = 'welcome' | 'school' | 'profile' | 'pin';

export const LoginFlow: React.FC<LoginFlowProps> = ({ syncStatus, onAuthenticated }) => {
  const bridge = getQuasarBridge();
  const [step, setStep] = useState<LoginStep>('welcome');
  const [schoolCode, setSchoolCode] = useState('QSR-001');
  const [school, setSchool] = useState<School | null>(null);
  const [classes, setClasses] = useState<Classroom[]>([]);
  const [selectedClass, setSelectedClass] = useState<Classroom | null>(null);
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<StudentProfile | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void (async () => {
      const schools = await bridge.getSchools();
      if (schools.length > 0) {
        setSchoolCode(schools[0].schoolCode);
      }
    })();
  }, [bridge]);

  const handleLoadSchool = async (e?: React.FormEvent) => {
    e?.preventDefault();
    quasarAudio.click();
    setError(null);
    setLoading(true);
    try {
      const found = await bridge.getSchoolByCode(schoolCode);
      if (!found) {
        setError('School code not found locally. Try QSR-001 for the preloaded pilot school.');
        return;
      }
      setSchool(found);
      const clsList = await bridge.getClasses(found.id);
      setClasses(clsList);
      if (clsList.length > 0) {
        setSelectedClass(clsList[0]);
        const stuList = await bridge.getStudents(clsList[0].id);
        setStudents(stuList);
      }
      setStep('profile');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectClass = async (cls: Classroom) => {
    quasarAudio.click();
    setSelectedClass(cls);
    const stuList = await bridge.getStudents(cls.id);
    setStudents(stuList);
  };

  const handleDigit = (digit: string) => {
    if (pin.length >= 4) return;
    quasarAudio.click();
    const next = pin + digit;
    setPin(next);
    setError(null);
    if (next.length === 4) {
      void submitPin(next);
    }
  };

  const submitPin = async (enteredPin: string) => {
    if (!selectedStudent || !selectedClass || !school) return;
    setLoading(true);
    try {
      const res = await bridge.authenticatePin(selectedStudent.id, enteredPin);
      if (!res.ok || !res.student) {
        quasarAudio.keyError();
        setError(res.error ?? 'Incorrect PIN.');
        setPin('');
        return;
      }
      quasarAudio.portal();
      onAuthenticated(res.student, selectedClass, school);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#0B1020] p-6">
      {/* Starfield Gradient Backdrop */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 20% 20%, rgba(128,87,229,0.28), transparent 45%), radial-gradient(circle at 80% 75%, rgba(54,213,242,0.22), transparent 45%)',
        }}
      />

      {/* Top Status Bar */}
      <div className="absolute left-6 right-6 top-5 z-10 flex items-center justify-between">
        <QuasarLogo variant="compact" />
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-full border border-[#43C98B]/40 bg-[#171D38]/90 px-3.5 py-1.5 text-xs font-medium text-[#43C98B]">
            <span className="h-2 w-2 rounded-full bg-[#43C98B]" />
            {syncStatus?.online ? 'Cloud Synced' : 'Offline Ready (Local SQLite)'}
          </div>
          {syncStatus && syncStatus.pendingEvents > 0 && (
            <div className="flex items-center gap-1.5 rounded-full border border-[#FFB547]/40 bg-[#171D38]/90 px-3 py-1.5 text-xs text-[#FFB547]">
              <WifiOff className="h-3.5 w-3.5" />
              {syncStatus.pendingEvents} pending sync
            </div>
          )}
        </div>
      </div>

      {/* Main Card */}
      <motion.div
        key={step}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="glass-cosmic relative z-10 w-full max-w-2xl rounded-3xl p-8 shadow-2xl"
      >
        {step === 'welcome' && (
          <div className="flex flex-col items-center text-center">
            <QuasarLogo variant="full" className="mb-6" />
            <h1 className="mb-3 text-3xl font-bold text-white">
              Enter Your Educational Gaming Universe
            </h1>
            <p className="mb-8 max-w-lg text-sm leading-relaxed text-[#A8B3D1]">
              Explore floating 3D academies, race on Typing Speedway, earn XP and gear through real
              learning — works 100% offline with zero ads and zero paywalls.
            </p>

            <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  quasarAudio.click();
                  setStep('school');
                }}
                className="glow-cyan group flex cursor-pointer flex-col items-center gap-3 rounded-2xl border border-[#36D5F2]/60 bg-gradient-to-br from-[#36D5F2]/20 to-[#8057E5]/25 p-6 text-left transition hover:scale-[1.02]"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#36D5F2]/20 text-[#36D5F2]">
                  <Sparkles className="h-7 w-7" />
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-white">Student Login</div>
                  <div className="mt-1 text-xs text-[#A8B3D1]">
                    Enter School Code & 4-Digit Student PIN
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  quasarAudio.click();
                  void bridge.openTeacherPortal();
                }}
                className="group flex cursor-pointer flex-col items-center gap-3 rounded-2xl border border-white/15 bg-[#0B1020]/70 p-6 text-left transition hover:border-[#8057E5] hover:bg-[#8057E5]/10"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#8057E5]/20 text-[#8057E5]">
                  <GraduationCap className="h-7 w-7" />
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center gap-1.5 text-lg font-bold text-white">
                    Teacher Command Centre
                    <ExternalLink className="h-4 w-4 text-[#A8B3D1]" />
                  </div>
                  <div className="mt-1 text-xs text-[#A8B3D1]">
                    Opens separate Teacher Web Portal (Classes, PINs & Reports)
                  </div>
                </div>
              </button>
            </div>

            <div className="mt-7 flex items-center gap-2 text-xs text-[#A8B3D1]">
              <ShieldCheck className="h-4 w-4 text-[#43C98B]" />
              <span>Zero Ads • Zero Student Paywalls • Offline-First SQLite Storage</span>
            </div>
          </div>
        )}

        {step === 'school' && (
          <form onSubmit={handleLoadSchool} className="space-y-6">
            <button
              type="button"
              onClick={() => setStep('welcome')}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#A8B3D1] hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>

            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8057E5]/20 text-[#36D5F2]">
                <SchoolIcon className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white">Enter School Code</h2>
                <p className="text-xs text-[#A8B3D1]">
                  Preloaded pilot school code: <span className="font-mono-stats text-[#36D5F2]">QSR-001</span>
                </p>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#A8B3D1]">
                School Code
              </label>
              <input
                type="text"
                value={schoolCode}
                onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
                placeholder="QSR-001"
                className="font-mono-stats w-full rounded-xl border border-[#36D5F2]/40 bg-[#0B1020] px-4 py-3.5 text-lg tracking-widest text-white outline-none focus:border-[#36D5F2]"
                autoFocus
              />
            </div>

            {error && (
              <div className="rounded-xl border border-[#F16C85]/50 bg-[#F16C85]/15 px-4 py-3 text-xs text-[#F16C85]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !schoolCode.trim()}
              className="w-full cursor-pointer rounded-xl bg-gradient-to-r from-[#36D5F2] to-[#8057E5] py-3.5 text-sm font-bold tracking-wider text-white transition hover:opacity-95 disabled:opacity-50"
            >
              {loading ? 'Loading School Roster...' : 'CONTINUE TO STUDENT PROFILES'}
            </button>
          </form>
        )}

        {step === 'profile' && school && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep('school')}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#A8B3D1] hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" /> Change School
              </button>
              <span className="rounded-full bg-[#0B1020] px-3 py-1 text-xs font-semibold text-[#36D5F2]">
                {school.name} ({school.schoolCode})
              </span>
            </div>

            <div>
              <h2 className="text-2xl font-bold text-white">Select Your Profile</h2>
              <p className="text-xs text-[#A8B3D1]">
                Pick your class and tap your name. (Demo PINs: Chinedu <span className="font-mono-stats text-white">1234</span>, Amina <span className="font-mono-stats text-white">2345</span>, Tunde <span className="font-mono-stats text-white">3456</span>, Zainab <span className="font-mono-stats text-white">4567</span>)
              </p>
            </div>

            {/* Class Tabs */}
            <div className="flex flex-wrap gap-2">
              {classes.map((cls) => (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => void handleSelectClass(cls)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    selectedClass?.id === cls.id
                      ? 'bg-[#8057E5] text-white'
                      : 'border border-white/15 bg-[#0B1020]/70 text-[#A8B3D1] hover:text-white'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  {cls.className}
                  {cls.focusLockActive && (
                    <span className="ml-1 rounded bg-[#FFB547]/20 px-1.5 py-0.5 text-[10px] text-[#FFB547]">
                      Focus Lock
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Student Cards */}
            <div className="grid max-h-72 grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
              {students.map((stu) => (
                <button
                  key={stu.id}
                  type="button"
                  onClick={() => {
                    quasarAudio.click();
                    setSelectedStudent(stu);
                    setPin('');
                    setError(null);
                    setStep('pin');
                  }}
                  className="flex cursor-pointer items-center gap-3.5 rounded-2xl border border-white/10 bg-[#0B1020]/80 p-4 text-left transition hover:border-[#36D5F2] hover:bg-[#171D38]"
                >
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-lg font-bold text-white shadow-inner"
                    style={{ backgroundColor: stu.avatar.primaryColor }}
                  >
                    {stu.displayName
                      .split(' ')
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-bold text-white">{stu.displayName}</div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-[#A8B3D1]">
                      <span className="font-mono-stats text-[#36D5F2]">LVL {stu.level}</span>
                      <span>•</span>
                      <span className="font-mono-stats text-[#FFB547]">{stu.bestWpm} WPM</span>
                    </div>
                  </div>
                  <KeyRound className="h-4 w-4 text-[#A8B3D1]" />
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 'pin' && selectedStudent && (
          <div className="flex flex-col items-center">
            <div className="mb-4 flex w-full items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setStep('profile');
                  setPin('');
                  setError(null);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#A8B3D1] hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" /> Switch Student
              </button>
              <span className="text-xs text-[#A8B3D1]">{selectedStudent.studentNumber}</span>
            </div>

            <div
              className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl text-2xl font-bold text-white shadow-lg"
              style={{ backgroundColor: selectedStudent.avatar.primaryColor }}
            >
              {selectedStudent.displayName
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)}
            </div>
            <h2 className="text-xl font-bold text-white">{selectedStudent.displayName}</h2>
            <p className="mb-5 text-xs text-[#A8B3D1]">Enter your 4-digit Explorer PIN</p>

            {/* PIN Dots */}
            <div className="mb-5 flex gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`flex h-12 w-12 items-center justify-center rounded-xl border text-xl font-bold transition ${
                    i < pin.length
                      ? 'border-[#36D5F2] bg-[#36D5F2]/20 text-[#36D5F2]'
                      : 'border-white/15 bg-[#0B1020]'
                  }`}
                >
                  {i < pin.length ? '•' : ''}
                </div>
              ))}
            </div>

            {error && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#F16C85]/50 bg-[#F16C85]/15 px-4 py-2 text-xs text-[#F16C85]">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                {error}
              </div>
            )}

            {/* Keypad */}
            <div className="grid w-64 grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDigit(d)}
                  className="font-mono-stats h-12 cursor-pointer rounded-xl border border-white/10 bg-[#0B1020]/90 text-lg font-bold text-white transition hover:border-[#36D5F2] hover:bg-[#171D38]"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPin('');
                  setError(null);
                }}
                className="h-12 cursor-pointer rounded-xl border border-white/10 bg-[#0B1020]/60 text-xs font-semibold text-[#A8B3D1] hover:text-white"
              >
                Clear
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDigit('0')}
                className="font-mono-stats h-12 cursor-pointer rounded-xl border border-white/10 bg-[#0B1020]/90 text-lg font-bold text-white transition hover:border-[#36D5F2] hover:bg-[#171D38]"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => setPin((p) => p.slice(0, -1))}
                className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-[#0B1020]/60 text-[#A8B3D1] hover:text-white"
                aria-label="Backspace"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
