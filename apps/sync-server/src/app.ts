import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import cors from 'cors';
import type { SyncPushRequest, TypingGameMode } from '@quasar/shared-contracts';
import type { QuasarCloudStore } from './store.js';

interface SessionInfo {
  teacherId: string;
  schoolId: string;
  name: string;
  email: string;
}

export function createSyncApp(store: QuasarCloudStore) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '4mb' }));

  const activeTokens = new Map<string, SessionInfo>();

  const requireTeacher = (req: Request, res: Response): SessionInfo | null => {
    const auth = req.headers.authorization;
    const token = auth?.startsWith('Bearer ') ? auth.slice(7) : null;
    if (!token || !activeTokens.has(token)) {
      res.status(401).json({ error: 'Unauthorized teacher session' });
      return null;
    }
    return activeTokens.get(token)!;
  };

  app.get('/api/v1/health', (_req, res) => {
    res.json({ status: 'ok', service: 'quasar-sync-api', serverTimeUtc: new Date().toISOString() });
  });

  // -------- DESKTOP OFFLINE-FIRST SYNC ENDPOINTS --------

  app.post('/api/v1/sync/push', (req, res) => {
    try {
      const body = req.body as SyncPushRequest;
      if (!body.schoolCode || !body.deviceId || !Array.isArray(body.events)) {
        res.status(400).json({ error: 'Invalid sync payload' });
        return;
      }
      const outcome = store.ingestSyncEvents({
        schoolCode: body.schoolCode,
        deviceId: body.deviceId,
        clientWallTimeUtc: body.clientWallTimeUtc ?? new Date().toISOString(),
        events: body.events,
      });
      res.json(outcome);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Sync failed' });
    }
  });

  app.get('/api/v1/sync/pull', (req, res) => {
    try {
      const schoolCode = String(req.query.schoolCode ?? 'QSR-001');
      const snapshot = store.getPullSnapshot(schoolCode);
      res.json(snapshot);
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'School not found' });
    }
  });

  // -------- TEACHER COMMAND CENTRE ENDPOINTS --------

  app.post('/api/v1/auth/teacher/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password required' });
      return;
    }
    const auth = store.authenticateTeacher(email, password);
    if (!auth.ok || !auth.teacher || !auth.school) {
      res.status(401).json({ error: 'Invalid teacher credentials' });
      return;
    }
    const token = crypto.randomBytes(24).toString('hex');
    activeTokens.set(token, {
      teacherId: auth.teacher.id,
      schoolId: auth.teacher.schoolId,
      name: auth.teacher.name,
      email: auth.teacher.email,
    });
    res.json({ token, teacher: auth.teacher, school: auth.school });
  });

  app.get('/api/v1/teacher/dashboard', (req, res) => {
    const session = requireTeacher(req, res);
    if (!session) return;
    res.json(store.getTeacherDashboard(session.schoolId));
  });

  app.post('/api/v1/teacher/classes', (req, res) => {
    const session = requireTeacher(req, res);
    if (!session) return;
    const { className, academicSession, term } = req.body as {
      className?: string;
      academicSession?: string;
      term?: string;
    };
    if (!className?.trim()) {
      res.status(400).json({ error: 'Class name is required' });
      return;
    }
    const created = store.createClass({
      schoolId: session.schoolId,
      className,
      academicSession: academicSession ?? '2026/2027',
      term: term ?? 'First Term',
    });
    res.status(201).json(created);
  });

  app.delete('/api/v1/teacher/classes/:id', (req, res) => {
    const session = requireTeacher(req, res);
    if (!session) return;
    const deleted = store.deleteClass(session.schoolId, req.params.id);
    res.json({ deleted });
  });

  app.patch('/api/v1/teacher/classes/:id/focus-lock', (req, res) => {
    const session = requireTeacher(req, res);
    if (!session) return;
    const { active, worldSlug } = req.body as { active?: boolean; worldSlug?: string | null };
    store.setClassFocusLock(session.schoolId, req.params.id, Boolean(active), worldSlug ?? 'typing_speedway');
    res.json({ ok: true, active: Boolean(active) });
  });

  app.post('/api/v1/teacher/students', (req, res) => {
    const session = requireTeacher(req, res);
    if (!session) return;
    const { classId, displayName, gradeLevel, base } = req.body as {
      classId?: string;
      displayName?: string;
      gradeLevel?: string;
      base?: 'boy' | 'girl';
    };
    if (!classId || !displayName?.trim()) {
      res.status(400).json({ error: 'classId and displayName are required' });
      return;
    }
    const created = store.createStudent({
      schoolId: session.schoolId,
      classId,
      displayName,
      gradeLevel: gradeLevel ?? 'JSS 2',
      base,
    });
    res.status(201).json(created);
  });

  app.post('/api/v1/teacher/students/:id/reset-pin', (req, res) => {
    const session = requireTeacher(req, res);
    if (!session) return;
    const generatedPin = store.resetStudentPin(session.schoolId, req.params.id);
    res.json({ studentId: req.params.id, generatedPin });
  });

  app.post('/api/v1/teacher/assignments', (req, res) => {
    const session = requireTeacher(req, res);
    if (!session) return;
    const body = req.body as {
      classId?: string;
      title?: string;
      instructions?: string;
      mode?: TypingGameMode;
      difficulty?: 'beginner' | 'intermediate' | 'advanced';
      targetWpm?: number;
      targetAccuracy?: number;
      forgivingPunctuation?: boolean;
      deadline?: string;
    };
    if (!body.classId || !body.title?.trim()) {
      res.status(400).json({ error: 'classId and title are required' });
      return;
    }
    const created = store.createAssignment({
      schoolId: session.schoolId,
      teacherId: session.teacherId,
      classId: body.classId,
      title: body.title,
      instructions: body.instructions ?? 'Complete this Typing Speedway mission carefully.',
      mode: body.mode ?? 'sentence_race',
      difficulty: body.difficulty ?? 'intermediate',
      targetWpm: Number(body.targetWpm ?? 25),
      targetAccuracy: Number(body.targetAccuracy ?? 92),
      forgivingPunctuation: Boolean(body.forgivingPunctuation),
      deadline: body.deadline ?? '2026-12-30',
    });
    res.status(201).json(created);
  });

  app.get('/api/v1/teacher/reports/csv', (req, res) => {
    const session = requireTeacher(req, res);
    if (!session) return;
    const csv = store.exportClassCsv(session.schoolId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="quasar-class-report.csv"');
    res.send(csv);
  });

  return app;
}
