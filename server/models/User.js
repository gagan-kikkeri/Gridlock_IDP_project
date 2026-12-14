import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, lowercase: true, trim: true },
  identifier: { type: String, required: true, unique: true, trim: true },
  email: { type: String, default: '', lowercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  role: {
    type: String,
    enum: ['student', 'faculty', 'hod', 'janitorial', 'admin'],
    default: 'student'
  },
  passwordHash: { type: String, required: true },
  department: { type: String, default: 'CSE' },
  semester: { type: Number, default: 2 },
  section: { type: String, default: 'B' },
  isActive: { type: Boolean, default: true },
  createdBy: { type: String, default: 'system' },
  lastLoginAt: { type: Date, default: null }
}, { timestamps: true });

userSchema.index({ email: 1 });

export default mongoose.model('User', userSchema);
