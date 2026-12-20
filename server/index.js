import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import SpatialNode from './models/SpatialNode.js';
import GraphEdge from './models/GraphEdge.js';
import Faculty from './models/Faculty.js';
import Appointment from './models/Appointment.js';
import CleaningReport from './models/CleaningReport.js';
import Hazard from './models/Hazard.js';
import Grievance from './models/Grievance.js';
import Student from './models/Student.js';
import User from './models/User.js';
import HostelGatePass from './models/HostelGatePass.js';
import LibraryBook from './models/LibraryBook.js';
import { seedDatabaseIfEmpty } from './seed.js';
import {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  sanitizeUser,
  requireAuth,
  requireRole
} from './utils/auth.js';
import { FLOOR_ROOMS } from '../src/data/campusData.js';
import { provisionStudentAccount } from './utils/studentProvisioning.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.join(__dirname, '../dist');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;

const corsOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
  : true;

app.use(cors({ origin: corsOrigins, credentials: true }));
app.use(express.json({ limit: '5mb' }));

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    const connected = mongoose.connection.readyState === 1;
    res.json({ ok: connected, dbState: mongoose.connection.readyState, database: mongoose.connection.name });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Bootstrap spatial data publicly; return private ERP/faculty/admin datasets only when authenticated
app.get('/api/bootstrap', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const authPayload = verifyToken(token);

    const [nodeDocs, edgeDocs, hazardDocs] = await Promise.all([
      SpatialNode.find().lean(),
      GraphEdge.find().lean(),
      Hazard.find().lean()
    ]);

    const nodes = {};
    nodeDocs.forEach((n) => {
      nodes[n.id] = n;
    });

    const hazardMap = {};
    hazardDocs.forEach((h) => {
      if (h.isBlocked) {
        hazardMap[h.edgeId] = { isBlocked: true, type: h.type };
      }
    });

    const publicPayload = {
      isAuthenticated: Boolean(authPayload),
      nodes,
      edges: edgeDocs,
      rooms: FLOOR_ROOMS,
      hazards: hazardDocs.filter((h) => h.isBlocked),
      hazardMap,
      publicMapMetadata: {
        campus: 'BMSIT&M',
        complex: 'CSE Apex Academic Complex',
        floors: [0, 1],
        totalNodes: nodeDocs.length,
        activeHazardCount: Object.keys(hazardMap).length
      }
    };

    if (!authPayload) {
      return res.json(publicPayload);
    }

    const [facultyList, appointments, cleaningReports, grievances, students, gatePasses, libraryBooks] =
      await Promise.all([
        Faculty.find().lean(),
        Appointment.find().sort({ createdAt: -1 }).lean(),
        CleaningReport.find().sort({ createdAt: -1 }).lean(),
        Grievance.find().sort({ createdAt: -1 }).lean(),
        Student.find().lean(),
        HostelGatePass.find().sort({ createdAt: -1 }).lean(),
        LibraryBook.find().lean()
      ]);

    return res.json({
      ...publicPayload,
      facultyList,
      appointments,
      cleaningReports,
      grievances,
      students,
      gatePasses,
      libraryBooks
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Spatial Nodes (Admin Studio)
app.post('/api/nodes', requireAuth, requireRole('admin', 'hod'), async (req, res) => {
  try {
    const node = await SpatialNode.findOneAndUpdate(
      { id: req.body.id },
      req.body,
      { upsert: true, returnDocument: 'after' }
    ).lean();
    res.status(201).json(node);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Graph Edges (Admin Studio)
app.post('/api/edges', requireAuth, requireRole('admin', 'hod'), async (req, res) => {
  try {
    const edge = await GraphEdge.findOneAndUpdate(
      { id: req.body.id },
      req.body,
      { upsert: true, returnDocument: 'after' }
    ).lean();
    res.status(201).json(edge);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Faculty Cabin Presence
app.patch('/api/faculty/:id/status', requireAuth, requireRole('faculty', 'hod', 'admin'), async (req, res) => {
  try {
    const { status } = req.body;
    const statusMessage =
      status === 'Available'
        ? 'Available in cabin for student consultation'
        : status === 'In Meeting'
        ? 'In Department Review Meeting'
        : 'Out of station';

    const updated = await Faculty.findOneAndUpdate(
      { id: req.params.id },
      { status, statusMessage },
      { returnDocument: 'after' }
    ).lean();

    if (!updated) return res.status(404).json({ error: 'Faculty not found' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Appointments
app.post('/api/appointments', requireAuth, requireRole('student', 'admin'), async (req, res) => {
  try {
    const created = await Appointment.create(req.body);
    res.status(201).json(created.toObject());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/appointments/:id', requireAuth, requireRole('faculty', 'hod', 'admin'), async (req, res) => {
  try {
    const updated = await Appointment.findOneAndUpdate(
      { id: req.params.id },
      { status: req.body.status },
      { returnDocument: 'after' }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'Appointment not found' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Cleaning & Hazards
app.post('/api/cleaning', requireAuth, requireRole('janitorial', 'admin', 'hod'), async (req, res) => {
  try {
    const report = await CleaningReport.create(req.body);
    await Hazard.findOneAndUpdate(
      { edgeId: req.body.edgeId },
      { edgeId: req.body.edgeId, isBlocked: true, type: req.body.cleaningType },
      { upsert: true, returnDocument: 'after' }
    );
    res.status(201).json(report.toObject());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/cleaning/:id/complete', requireAuth, requireRole('janitorial', 'admin', 'hod'), async (req, res) => {
  try {
    const completedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const updated = await CleaningReport.findOneAndUpdate(
      { id: req.params.id },
      { status: 'Completed', completedAt },
      { returnDocument: 'after' }
    ).lean();

    if (!updated) return res.status(404).json({ error: 'Cleaning report not found' });
    await Hazard.deleteOne({ edgeId: updated.edgeId });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/hazards/:edgeId', requireAuth, requireRole('janitorial', 'admin', 'hod'), async (req, res) => {
  try {
    const { isBlocked, type } = req.body;
    if (isBlocked) {
      const hazard = await Hazard.findOneAndUpdate(
        { edgeId: req.params.edgeId },
        { edgeId: req.params.edgeId, isBlocked: true, type: type || 'WET_FLOOR' },
        { upsert: true, returnDocument: 'after' }
      ).lean();
      return res.json(hazard);
    } else {
      await Hazard.deleteOne({ edgeId: req.params.edgeId });
      return res.json({ edgeId: req.params.edgeId, isBlocked: false, type: null });
    }
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/hazards', requireAuth, requireRole('janitorial', 'admin', 'hod'), async (_req, res) => {
  try {
    const completedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    await Hazard.deleteMany({});
    await CleaningReport.updateMany(
      { status: 'In Progress' },
      { status: 'Completed', completedAt }
    );
    res.json({ cleared: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Grievances
app.post('/api/grievances', requireAuth, async (req, res) => {
  try {
    const created = await Grievance.create(req.body);
    res.status(201).json(created.toObject());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/grievances/:id', requireAuth, requireRole('admin', 'hod', 'janitorial'), async (req, res) => {
  try {
    const updated = await Grievance.findOneAndUpdate(
      { id: req.params.id },
      { status: req.body.status },
      { returnDocument: 'after' }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'Grievance not found' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Student Mobility Profile & Academic Updates
app.patch('/api/students/:usn/mobility', requireAuth, async (req, res) => {
  try {
    const { conditionType, notes } = req.body;
    const isImpaired = conditionType !== 'None';
    const mobilityProfile = {
      hasMobilityImpairment: isImpaired,
      conditionType,
      requiresRampOrLift: isImpaired,
      declaredAt: isImpaired ? new Date().toISOString().split('T')[0] : null,
      notes: notes || (isImpaired ? `Declared ${conditionType}` : 'Standard physical mobility (Full agility)')
    };

    const updated = await Student.findOneAndUpdate(
      { usn: req.params.usn },
      { mobilityProfile },
      { returnDocument: 'after' }
    ).lean();

    if (!updated) return res.status(404).json({ error: 'Student not found' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/students/:usn/academic', requireAuth, async (req, res) => {
  try {
    const updates = {};
    if (typeof req.body.cieMarks === 'number') {
      if (!['faculty', 'hod', 'admin'].includes(req.auth.role)) {
        return res.status(403).json({ error: 'Only faculty, HOD, or admin can update CIE marks.' });
      }
      updates.cieMarks = req.body.cieMarks;
    }
    if (req.body.notes !== undefined) updates['mobilityProfile.notes'] = req.body.notes;

    const updated = await Student.findOneAndUpdate(
      { usn: req.params.usn },
      updates,
      { returnDocument: 'after' }
    ).lean();

    if (!updated) return res.status(404).json({ error: 'Student not found' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// =========================================================================
// AUTHENTICATION & SESSION MANAGEMENT
// =========================================================================
app.post('/api/auth/login', async (req, res) => {
  try {
    const rawId = String(req.body.identifier || req.body.username || req.body.email || '').trim();
    const password = String(req.body.password || '');

    if (!rawId || !password) {
      return res.status(400).json({ error: 'Please enter your USN / Email / Staff ID and password.' });
    }

    const lowered = rawId.toLowerCase();
    const uppered = rawId.toUpperCase();
    const user = await User.findOne({
      $or: [
        { username: lowered },
        { email: lowered },
        { identifier: uppered },
        { identifier: rawId }
      ]
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid credentials. Please check your ID and password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account is deactivated. Contact System Admin.' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    const student =
      user.role === 'student'
        ? await Student.findOne({ usn: user.identifier }).lean()
        : null;

    res.json({
      token,
      user: sanitizeUser(user),
      student
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/auth/me', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.auth.sub).lean();
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Session expired or user inactive.' });
    }
    const student =
      user.role === 'student'
        ? await Student.findOne({ usn: user.identifier }).lean()
        : null;
    res.json({ user: sanitizeUser(user), student });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================================
// ADMIN STUDENT ACCOUNT PROVISIONING (SINGLE & EXCEL BULK)
// =========================================================================
app.get('/api/admin/students', requireAuth, requireRole('admin', 'hod'), async (_req, res) => {
  try {
    const [students, users] = await Promise.all([
      Student.find().sort({ createdAt: -1 }).lean(),
      User.find({ role: 'student' }).lean()
    ]);

    const userByUsn = new Map(users.map((u) => [u.identifier, u]));
    const merged = students.map((s) => {
      const account = userByUsn.get(s.usn);
      return {
        ...s,
        email: account?.email || `${s.usn.toLowerCase()}@bmsit.in`,
        hasAccount: Boolean(account),
        isActive: account ? account.isActive : false,
        lastLoginAt: account?.lastLoginAt || null,
        createdBy: account?.createdBy || 'system'
      };
    });

    res.json({ students: merged });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/students', requireAuth, requireRole('admin', 'hod'), async (req, res) => {
  try {
    const result = await provisionStudentAccount(req.body, {
      defaultPassword: req.body.password || 'student123',
      updateExisting: Boolean(req.body.overwrite),
      createdBy: req.auth.identifier
    });

    if (result.status === 'error') {
      return res.status(400).json({ error: result.error });
    }
    if (result.status === 'skipped') {
      return res.status(409).json({ error: result.error });
    }

    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/admin/students/bulk', requireAuth, requireRole('admin', 'hod'), async (req, res) => {
  try {
    const rows = Array.isArray(req.body.students) ? req.body.students : [];
    if (rows.length === 0) {
      return res.status(400).json({ error: 'No student rows provided in upload.' });
    }
    if (rows.length > 500) {
      return res.status(400).json({ error: 'Maximum 500 student rows allowed per upload batch.' });
    }

    const defaultPassword = String(req.body.defaultPassword || 'student123').trim() || 'student123';
    const updateExisting = Boolean(req.body.updateExisting);

    const summary = {
      createdCount: 0,
      updatedCount: 0,
      skippedCount: 0,
      errorCount: 0,
      errors: [],
      results: []
    };

    for (let i = 0; i < rows.length; i++) {
      const outcome = await provisionStudentAccount(rows[i], {
        defaultPassword,
        updateExisting,
        createdBy: req.auth.identifier
      });

      if (outcome.status === 'created') {
        summary.createdCount += 1;
        summary.results.push(outcome.student);
      } else if (outcome.status === 'updated') {
        summary.updatedCount += 1;
        summary.results.push(outcome.student);
      } else if (outcome.status === 'skipped') {
        summary.skippedCount += 1;
        summary.errors.push({ row: i + 1, usn: outcome.usn, message: outcome.error });
      } else {
        summary.errorCount += 1;
        summary.errors.push({ row: i + 1, usn: outcome.usn, message: outcome.error });
      }
    }

    const allStudents = await Student.find().sort({ createdAt: -1 }).lean();
    res.status(201).json({ ...summary, students: allStudents });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/admin/students/:usn/reset-password', requireAuth, requireRole('admin', 'hod'), async (req, res) => {
  try {
    const usn = req.params.usn.trim().toUpperCase();
    const newPassword = String(req.body.password || 'student123').trim();
    if (newPassword.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters.' });
    }
    const updated = await User.findOneAndUpdate(
      { identifier: usn, role: 'student' },
      { passwordHash: hashPassword(newPassword) },
      { returnDocument: 'after' }
    );
    if (!updated) return res.status(404).json({ error: 'Student account not found.' });
    res.json({ ok: true, usn, message: `Password reset for ${usn}` });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/admin/students/:usn', requireAuth, requireRole('admin', 'hod'), async (req, res) => {
  try {
    const usn = req.params.usn.trim().toUpperCase();
    await Promise.all([
      User.deleteOne({ identifier: usn, role: 'student' }),
      Student.deleteOne({ usn })
    ]);
    res.json({ deleted: true, usn });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// =========================================================================
// GEMINI CAMPUS AI COPILOT ENDPOINT
// =========================================================================
app.post('/api/ai/copilot', requireAuth, async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.json({ fallback: true, reason: 'GEMINI_API_KEY not configured' });
  }

  try {
    const { query, userRole = 'student', context = {} } = req.body;
    if (!query || !String(query).trim()) {
      return res.status(400).json({ error: 'Query is required.' });
    }

    const systemInstruction = `You are Gridlock Campus AI Copilot for BMSIT CSE Academic Complex.
Active user role: ${userRole}.
Live campus context JSON: ${JSON.stringify(context).slice(0, 6000)}
Answer concisely and helpfully using the provided live data (CIE marks, academic timetable, room reallocations, hostel gate passes, library catalog, faculty cabins, active corridor hazards, building nodes). Keep formatting clean with bullet points.`;

    const models = ['gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-2.5-flash-lite'];
    let lastReason = 'Unknown error';
    let lastDetail = '';

    for (const modelName of models) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${systemInstruction}\n\nUser Question: ${query}` }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 512 }
        })
      });

      if (response.ok) {
        const payload = await response.json();
        const answer = payload?.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join('\n');
        if (answer) {
          return res.json({
            fallback: false,
            poweredBy: modelName,
            title: '✨ Gemini Campus AI Intelligence',
            text: answer,
            badges: [
              { label: `Gemini Live (${modelName})`, color: 'purple' },
              { label: `Role: ${String(userRole).toUpperCase()}`, color: 'blue' }
            ]
          });
        }
      } else {
        lastReason = `Gemini HTTP ${response.status} (${modelName})`;
        lastDetail = (await response.text().catch(() => '')).slice(0, 200);
      }
    }

    return res.json({ fallback: true, reason: lastReason, detail: lastDetail });
  } catch (err) {
    return res.json({ fallback: true, reason: err.message });
  }
});

// =========================================================================
// DIGITAL HOSTEL GATE PASS & LIBRARY CATALOG
// =========================================================================
app.get('/api/gatepass', requireAuth, async (_req, res) => {
  try {
    const passes = await HostelGatePass.find().sort({ createdAt: -1 }).lean();
    res.json({ gatePasses: passes });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/gatepass', requireAuth, requireRole('student', 'admin'), async (req, res) => {
  try {
    const pass = await HostelGatePass.create({
      id: req.body.id || `GP-${Math.floor(4100 + Math.random() * 5800)}`,
      studentUsn: req.body.studentUsn,
      studentName: req.body.studentName,
      hostelBlock: req.body.hostelBlock || 'BMSIT Hostel Block A',
      roomNo: req.body.roomNo || 'A-204',
      reason: req.body.reason,
      departureDateTime: req.body.departureDateTime,
      returnDateTime: req.body.returnDateTime,
      parentNotified: true,
      parentStatus: 'SMS Alert Sent to Guardian',
      status: 'Pending'
    });
    res.status(201).json(pass.toObject());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/gatepass/:id', requireAuth, requireRole('hod', 'admin'), async (req, res) => {
  try {
    const { status, reviewedBy } = req.body;
    const updated = await HostelGatePass.findOneAndUpdate(
      { id: req.params.id },
      { status, reviewedBy: reviewedBy || 'Warden / Admin' },
      { returnDocument: 'after' }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'Gate pass not found' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/library', requireAuth, async (_req, res) => {
  try {
    const books = await LibraryBook.find().lean();
    res.json({ libraryBooks: books });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/library/:id/borrow', requireAuth, async (req, res) => {
  try {
    const usn = String(req.body.usn || '').trim().toUpperCase();
    const book = await LibraryBook.findOne({ id: req.params.id });
    if (!book) return res.status(404).json({ error: 'Book not found' });

    const alreadyBorrowed = book.borrowedByUsns.includes(usn);
    if (alreadyBorrowed) {
      book.borrowedByUsns = book.borrowedByUsns.filter((u) => u !== usn);
      book.availableCopies = Math.min(book.totalCopies, book.availableCopies + 1);
      if (book.borrowedByUsns.length === 0) book.dueDate = null;
    } else {
      if (book.availableCopies <= 0) {
        return res.status(409).json({ error: 'No copies currently available for checkout.' });
      }
      book.borrowedByUsns.push(usn);
      book.availableCopies -= 1;
      const due = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      book.dueDate = due.toISOString().split('T')[0];
    }

    await book.save();
    res.json(book.toObject());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Static SPA serving for single-server production deployments (e.g. Render)
if (fs.existsSync(distPath)) {
  app.use(
    express.static(distPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      }
    })
  );
  app.get('/{*splat}', (req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ error: 'API endpoint not found' });
    }
    if (req.path.startsWith('/assets/') || path.extname(req.path)) {
      return res.status(404).send('Asset not found');
    }
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(path.join(distPath, 'index.html'));
  });
}

async function startServer() {
  if (!MONGODB_URI) {
    console.error('[Gridlock API] Missing MONGODB_URI in environment variables.');
    process.exit(1);
  }

  try {
    await mongoose.connect(MONGODB_URI, {
      dbName: 'gridlock',
      serverSelectionTimeoutMS: 10000
    });
    console.log('[Gridlock API] Connected to MongoDB Atlas (database: gridlock)');
    await seedDatabaseIfEmpty();
    console.log('[Gridlock API] Seed verification complete.');

    app.listen(PORT, () => {
      console.log(`[Gridlock API] Server listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[Gridlock API] Startup error:', err.message);
    process.exit(1);
  }
}

startServer();
