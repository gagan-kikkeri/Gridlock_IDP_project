import mongoose from 'mongoose';

const libraryBookSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  isbn: { type: String, required: true },
  title: { type: String, required: true },
  author: { type: String, required: true },
  category: { type: String, default: 'Computer Science' },
  shelf: { type: String, required: true },
  nodeId: { type: String, default: 'N_LIBRARY' },
  totalCopies: { type: Number, default: 5 },
  availableCopies: { type: Number, default: 3 },
  borrowedByUsns: { type: [String], default: [] },
  dueDate: { type: String, default: null }
}, { timestamps: true });

export default mongoose.model('LibraryBook', libraryBookSchema);
