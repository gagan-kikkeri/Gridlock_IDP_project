import mongoose from 'mongoose';

const grievanceSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  nodeId: { type: String, required: true },
  room: { type: String, required: true },
  floor: { type: Number, required: true },
  title: { type: String, required: true },
  category: { type: String, required: true },
  status: {
    type: String,
    enum: ['Submitted', 'Under Review', 'Technician Dispatched', 'Resolved'],
    default: 'Submitted'
  },
  priority: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
  reportedBy: { type: String, required: true },
  timestamp: { type: String },
  description: { type: String, required: true }
}, { timestamps: true });

export default mongoose.model('Grievance', grievanceSchema);
