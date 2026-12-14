import mongoose from 'mongoose';

const facultySchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  designation: { type: String, required: true },
  department: { type: String, required: true },
  cabinNodeId: { type: String, required: true },
  cabinName: { type: String, required: true },
  status: { type: String, enum: ['Available', 'In Meeting', 'On Leave'], default: 'Available' },
  statusMessage: { type: String },
  specialization: { type: String },
  availableSlots: [{ type: String }],
  email: { type: String },
  avatar: { type: String },
  nextClass: {
    room: String,
    subject: String,
    time: String,
    targetNode: String
  }
}, { timestamps: true });

export default mongoose.model('Faculty', facultySchema);
