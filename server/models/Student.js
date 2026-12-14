import mongoose from 'mongoose';

const mobilityProfileSchema = new mongoose.Schema({
  hasMobilityImpairment: { type: Boolean, default: false },
  conditionType: { type: String, default: 'None' },
  requiresRampOrLift: { type: Boolean, default: false },
  declaredAt: { type: String, default: null },
  notes: { type: String, default: 'Standard physical mobility (Full agility)' }
}, { _id: false });

const studentSchema = new mongoose.Schema({
  usn: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  section: { type: String, default: 'B' },
  semester: { type: Number, default: 2 },
  attendancePct: { type: Number, default: 85.0 },
  cieMarks: { type: Number, default: 42 },
  presentToday: { type: Boolean, default: true },
  isShortage: { type: Boolean, default: false },
  isCondoned: { type: Boolean, default: false },
  mobilityProfile: { type: mobilityProfileSchema, default: () => ({}) }
}, { timestamps: true });

export default mongoose.model('Student', studentSchema);
