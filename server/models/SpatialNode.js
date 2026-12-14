import mongoose from 'mongoose';

const spatialNodeSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  floor: { type: Number, required: true },
  x: { type: Number, required: true },
  y: { type: Number, required: true },
  label: { type: String, required: true },
  qr: { type: String, required: true },
  type: { type: String, required: true },
  connectsTo: { type: String },
  description: { type: String },
  details: { type: String }
}, { timestamps: true });

export default mongoose.model('SpatialNode', spatialNodeSchema);
