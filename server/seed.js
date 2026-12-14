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
import { hashPassword } from './utils/auth.js';
import {
  SPATIAL_NODES,
  GRAPH_EDGES,
  FACULTY_ROSTER,
  INITIAL_APPOINTMENTS,
  REGISTERED_STUDENTS,
  FACULTY_CLASS_ROSTER,
  INITIAL_GRIEVANCES,
  INITIAL_GATE_PASSES,
  LIBRARY_CATALOG
} from '../src/data/campusData.js';

export async function seedDatabaseIfEmpty() {
  const [
    nodeCount,
    edgeCount,
    facultyCount,
    appointmentCount,
    cleaningCount,
    hazardCount,
    grievanceCount,
    studentCount,
    gatePassCount,
    libraryCount
  ] = await Promise.all([
    SpatialNode.countDocuments(),
    GraphEdge.countDocuments(),
    Faculty.countDocuments(),
    Appointment.countDocuments(),
    CleaningReport.countDocuments(),
    Hazard.countDocuments(),
    Grievance.countDocuments(),
    Student.countDocuments(),
    HostelGatePass.countDocuments(),
    LibraryBook.countDocuments()
  ]);

  if (nodeCount === 0) {
    await SpatialNode.insertMany(Object.values(SPATIAL_NODES));
  }

  if (edgeCount === 0) {
    await GraphEdge.insertMany(GRAPH_EDGES);
  }

  if (facultyCount === 0) {
    await Faculty.insertMany(FACULTY_ROSTER);
  }

  if (appointmentCount === 0) {
    await Appointment.insertMany(INITIAL_APPOINTMENTS);
  }

  if (cleaningCount === 0) {
    await CleaningReport.create({
      id: 'CLN-801',
      edgeId: 'e-gf-06',
      locationName: 'Ground Central Corridor West',
      floor: 0,
      cleaningType: 'Deep Mopping & Wet Floor',
      durationMinutes: '25',
      notes: 'Detergent mopping in progress. High slipping risk. Cones placed.',
      photoUrl: 'https://images.unsplash.com/photo-1584820927498-cfe5211fd8bf?w=400&auto=format&fit=crop&q=80',
      photoLabel: 'Wet Floor Warning Cones Placed',
      startedAt: '10:15 AM',
      janitorName: 'Ramesh M',
      status: 'In Progress'
    });
  }

  if (hazardCount === 0) {
    await Hazard.create({
      edgeId: 'e-gf-06',
      isBlocked: true,
      type: 'Deep Mopping & Wet Floor'
    });
  }

  if (grievanceCount === 0) {
    await Grievance.insertMany(INITIAL_GRIEVANCES);
  }

  if (studentCount === 0) {
    const mergedStudents = FACULTY_CLASS_ROSTER.map((rosterItem) => {
      const reg = REGISTERED_STUDENTS.find((s) => s.usn === rosterItem.usn);
      return {
        usn: rosterItem.usn,
        name: rosterItem.name,
        section: reg?.section || 'B',
        semester: reg?.semester || 2,
        cieMarks: rosterItem.cieMarks,
        mobilityProfile: reg?.mobilityProfile || {
          hasMobilityImpairment: false,
          conditionType: 'None',
          requiresRampOrLift: false,
          declaredAt: null,
          notes: 'Standard physical mobility (Full agility)'
        }
      };
    });
    await Student.insertMany(mergedStudents);
  }

  if (gatePassCount === 0) {
    await HostelGatePass.insertMany(INITIAL_GATE_PASSES);
  }

  if (libraryCount === 0) {
    await LibraryBook.insertMany(LIBRARY_CATALOG);
  }

  // Ensure default staff + student login accounts exist
  const staffAccounts = [
    {
      username: 'admin',
      identifier: 'SYS-ADM-01',
      email: 'admin@bmsit.in',
      name: 'SuperAdmin',
      role: 'admin',
      passwordHash: hashPassword('admin123'),
      department: 'IT & Administration'
    },
    {
      username: 'hod',
      identifier: 'CSE-HOD-01',
      email: 'hod.cse@bmsit.in',
      name: 'Dr. Harish Kumar N',
      role: 'hod',
      passwordHash: hashPassword('hod123'),
      department: 'CSE'
    },
    {
      username: 'faculty',
      identifier: 'CSE-FAC-08',
      email: 'rajesh.k@bmsit.in',
      name: 'Prof. Rajesh K',
      role: 'faculty',
      passwordHash: hashPassword('faculty123'),
      department: 'CSE'
    },
    {
      username: 'janitor',
      identifier: 'FAC-JAN-04',
      email: 'ramesh.m@bmsit.in',
      name: 'Ramesh M',
      role: 'janitorial',
      passwordHash: hashPassword('janitor123'),
      department: 'Facilities & Safety'
    }
  ];

  for (const staff of staffAccounts) {
    await User.updateOne(
      { identifier: staff.identifier },
      { $setOnInsert: staff },
      { upsert: true }
    );
  }

  const allStudents = await Student.find().lean();
  const defaultStudentHash = hashPassword('student123');
  for (const st of allStudents) {
    const email =
      st.usn === '26UG1BYCS0588-T'
        ? 'gagan.gagn.kikkeri@gmail.com'
        : `${st.usn.toLowerCase()}@bmsit.in`;
    await User.updateOne(
      { identifier: st.usn },
      {
        $setOnInsert: {
          username: st.usn.toLowerCase(),
          identifier: st.usn,
          email,
          name: st.name,
          role: 'student',
          passwordHash: defaultStudentHash,
          department: 'CSE',
          semester: st.semester || 2,
          section: st.section || 'B',
          createdBy: 'system'
        }
      },
      { upsert: true }
    );
  }
}
