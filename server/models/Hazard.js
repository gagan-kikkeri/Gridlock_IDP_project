import mongoose from 'mongoose';

const hazardSchema = new mongoose.Schema({
  edgeId: { type: String, required: true, unique: true },
  isBlocked: { type: Boolean, default: true },
  type: { type: String, default: null }
}, { timestamps: true });

export default mongoose.model('Hazard', hazardSchema);
