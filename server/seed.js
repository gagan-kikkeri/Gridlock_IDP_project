import SpatialNode from './models/SpatialNode.js';
import GraphEdge from './models/GraphEdge.js';
import Faculty from './models/Faculty.js';
import Appointment from './models/Appointment.js';
import CleaningReport from './models/CleaningReport.js';
import Hazard from './models/Hazard.js';
import Grievance from './models/Grievance.js';
import Student from './models/Student.js';
import {
  SPATIAL_NODES,
  GRAPH_EDGES,
  FACULTY_ROSTER,
  INITIAL_APPOINTMENTS,
  REGISTERED_STUDENTS,
  FACULTY_CLASS_ROSTER,
  INITIAL_GRIEVANCES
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
    studentCount
  ] = await Promise.all([
    SpatialNode.countDocuments(),
    GraphEdge.countDocuments(),
    Faculty.countDocuments(),
    Appointment.countDocuments(),
    CleaningReport.countDocuments(),
    Hazard.countDocuments(),
    Grievance.countDocuments(),
    Student.countDocuments()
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
        attendancePct: rosterItem.attendancePct,
        cieMarks: rosterItem.cieMarks,
        presentToday: rosterItem.presentToday,
        isShortage: !!rosterItem.isShortage,
        isCondoned: false,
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
}
