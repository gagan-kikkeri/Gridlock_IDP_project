import mongoose from 'mongoose';

const cleaningReportSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  edgeId: { type: String, required: true },
  locationName: { type: String, required: true },
  floor: { type: Number, required: true },
  cleaningType: { type: String, required: true },
  durationMinutes: { type: String },
  notes: { type: String },
  photoUrl: { type: String },
  photoLabel: { type: String },
  startedAt: { type: String },
  completedAt: { type: String },
  janitorName: { type: String, default: 'Ramesh M' },
  status: { type: String, enum: ['In Progress', 'Completed'], default: 'In Progress' }
}, { timestamps: true });

export default mongoose.model('CleaningReport', cleaningReportSchema);
