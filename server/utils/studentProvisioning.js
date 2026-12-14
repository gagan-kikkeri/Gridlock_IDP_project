import User from '../models/User.js';
import Student from '../models/Student.js';
import { hashPassword, sanitizeUser } from './auth.js';

const CONDITION_TYPES = [
  'None',
  'Wheelchair User',
  'Temporary Leg Injury / Fracture',
  'Crutches / Sprain',
  'Reduced Mobility'
];

function buildMobilityProfile(conditionRaw, notesRaw = '') {
  const matched =
    CONDITION_TYPES.find((c) => c.toLowerCase() === String(conditionRaw || '').trim().toLowerCase()) ||
    'None';
  const isImpaired = matched !== 'None';
  return {
    hasMobilityImpairment: isImpaired,
    conditionType: matched,
    requiresRampOrLift: isImpaired,
    declaredAt: isImpaired ? new Date().toISOString().split('T')[0] : null,
    notes: notesRaw || (isImpaired ? `Declared ${matched}` : 'Standard physical mobility (Full agility)')
  };
}

/**
 * Create or update a single student User + Student record in MongoDB.
 * Shared by single-account creation and Excel bulk import endpoints.
 */
export async function provisionStudentAccount(raw, options = {}) {
  const {
    defaultPassword = 'student123',
    updateExisting = false,
    createdBy = 'SYS-ADM-01'
  } = options;

  const usn = String(raw.usn || '').trim().toUpperCase();
  const name = String(raw.name || '').trim();

  if (!usn || !name) {
    return { status: 'error', usn: usn || '(missing)', error: 'USN and Name are required.' };
  }

  const email = String(raw.email || `${usn.toLowerCase()}@bmsit.in`).trim().toLowerCase();
  const semester = Number(raw.semester) > 0 ? Number(raw.semester) : 2;
  const section = String(raw.section || 'B').trim().toUpperCase().slice(0, 4) || 'B';
  const department = String(raw.department || 'CSE').trim().toUpperCase() || 'CSE';
  const cieMarks =
    raw.cieMarks !== undefined && raw.cieMarks !== '' && !Number.isNaN(Number(raw.cieMarks))
      ? Math.max(0, Math.min(50, Number(raw.cieMarks)))
      : 42;
  const passwordPlain = String(raw.password || defaultPassword || 'student123').trim();
  const mobilityProfile = buildMobilityProfile(raw.conditionType || raw.mobilityCondition, raw.notes);

  const existingUser = await User.findOne({
    $or: [{ identifier: usn }, { username: usn.toLowerCase() }]
  });

  if (existingUser && !updateExisting) {
    return { status: 'skipped', usn, error: `Student account ${usn} already exists.` };
  }

  let savedUser;
  if (existingUser) {
    existingUser.name = name;
    existingUser.email = email;
    existingUser.semester = semester;
    existingUser.section = section;
    existingUser.department = department;
    if (raw.password && String(raw.password).trim()) {
      existingUser.passwordHash = hashPassword(String(raw.password).trim());
    }
    savedUser = await existingUser.save();
  } else {
    savedUser = await User.create({
      username: usn.toLowerCase(),
      identifier: usn,
      email,
      name,
      role: 'student',
      passwordHash: hashPassword(passwordPlain),
      department,
      semester,
      section,
      isActive: true,
      createdBy
    });
  }

  const savedStudent = await Student.findOneAndUpdate(
    { usn },
    {
      usn,
      name,
      section,
      semester,
      cieMarks,
      mobilityProfile
    },
    { upsert: true, returnDocument: 'after' }
  ).lean();

  return {
    status: existingUser ? 'updated' : 'created',
    user: sanitizeUser(savedUser),
    student: savedStudent
  };
}
