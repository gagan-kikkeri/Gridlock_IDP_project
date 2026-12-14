import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

import SpatialNode from './models/SpatialNode.js';
import GraphEdge from './models/GraphEdge.js';
import Faculty from './models/Faculty.js';
import Appointment from './models/Appointment.js';
import CleaningReport from './models/CleaningReport.js';
import Hazard from './models/Hazard.js';
import Grievance from './models/Grievance.js';
import Student from './models/Student.js';
import { seedDatabaseIfEmpty } from './seed.js';

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;

app.use(cors());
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

// Bootstrap all spatial & ERP data for frontend cockpit
app.get('/api/bootstrap', async (_req, res) => {
  try {
    const [nodeDocs, edgeDocs, facultyList, appointments, cleaningReports, hazardDocs, grievances, students] =
      await Promise.all([
        SpatialNode.find().lean(),
        GraphEdge.find().lean(),
        Faculty.find().lean(),
        Appointment.find().sort({ createdAt: -1 }).lean(),
        CleaningReport.find().sort({ createdAt: -1 }).lean(),
        Hazard.find().lean(),
        Grievance.find().sort({ createdAt: -1 }).lean(),
        Student.find().lean()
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

    res.json({
      nodes,
      edges: edgeDocs,
      facultyList,
      appointments,
      cleaningReports,
      hazardMap,
      grievances,
      students
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Spatial Nodes (Admin Studio)
app.post('/api/nodes', async (req, res) => {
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
app.post('/api/edges', async (req, res) => {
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
app.patch('/api/faculty/:id/status', async (req, res) => {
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
app.post('/api/appointments', async (req, res) => {
  try {
    const created = await Appointment.create(req.body);
    res.status(201).json(created.toObject());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/appointments/:id', async (req, res) => {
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
app.post('/api/cleaning', async (req, res) => {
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

app.patch('/api/cleaning/:id/complete', async (req, res) => {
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

app.put('/api/hazards/:edgeId', async (req, res) => {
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

app.delete('/api/hazards', async (_req, res) => {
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
app.post('/api/grievances', async (req, res) => {
  try {
    const created = await Grievance.create(req.body);
    res.status(201).json(created.toObject());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/grievances/:id', async (req, res) => {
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
app.patch('/api/students/:usn/mobility', async (req, res) => {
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

app.patch('/api/students/:usn/academic', async (req, res) => {
  try {
    const updates = {};
    if (typeof req.body.presentToday === 'boolean') updates.presentToday = req.body.presentToday;
    if (typeof req.body.cieMarks === 'number') updates.cieMarks = req.body.cieMarks;
    if (typeof req.body.isCondoned === 'boolean') updates.isCondoned = req.body.isCondoned;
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
