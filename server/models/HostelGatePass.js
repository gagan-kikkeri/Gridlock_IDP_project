import mongoose from 'mongoose';

const hostelGatePassSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  studentUsn: { type: String, required: true },
  studentName: { type: String, required: true },
  hostelBlock: { type: String, default: 'BMSIT Boys/Girls Hostel Block A' },
  roomNo: { type: String, default: 'A-204' },
  reason: { type: String, required: true },
  departureDateTime: { type: String, required: true },
  returnDateTime: { type: String, required: true },
  parentNotified: { type: Boolean, default: true },
  parentStatus: { type: String, default: 'SMS Alert Sent to Guardian' },
  status: {
    type: String,
    enum: ['Pending', 'Approved', 'Rejected'],
    default: 'Pending'
  },
  reviewedBy: { type: String, default: null }
}, { timestamps: true });

export default mongoose.model('HostelGatePass', hostelGatePassSchema);
