import mongoose from 'mongoose';

const graphEdgeSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  u: { type: String, required: true },
  v: { type: String, required: true },
  distance: { type: Number, required: true },
  corridor: { type: String, required: true },
  canHaveHazard: { type: Boolean, default: false },
  isVertical: { type: Boolean, default: false },
  transitType: { type: String }
}, { timestamps: true });

export default mongoose.model('GraphEdge', graphEdgeSchema);
