import mongoose from 'mongoose';

const appointmentSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  studentName: { type: String, required: true },
  studentUsn: { type: String, required: true },
  facultyId: { type: String, required: true },
  facultyName: { type: String, required: true },
  cabinName: { type: String, required: true },
  slot: { type: String, required: true },
  agenda: { type: String, required: true },
  status: { type: String, enum: ['Pending', 'Accepted', 'Rejected'], default: 'Pending' },
  timestamp: { type: String }
}, { timestamps: true });

export default mongoose.model('Appointment', appointmentSchema);
