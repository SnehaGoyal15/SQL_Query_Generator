import mongoose from 'mongoose';

const databaseSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: { type: String, default: '' },
    tables: { type: Array, default: [] },
    createdBy: { type: String, default: null }
  },
  { timestamps: true }
);

export default mongoose.models.DatabaseSchema || mongoose.model('DatabaseSchema', databaseSchema);

