import mongoose from 'mongoose';

const databaseStateSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    databaseKey: { type: String, required: true, index: true },
    databaseName: { type: String, default: '' },
    tables: [
      {
        name: { type: String, required: true },
        columns: { type: [String], default: [] }
      }
    ],
    relationships: [
      {
        fromTable: { type: String },
        fromColumns: { type: [String] },
        toTable: { type: String },
        toColumns: { type: [String] },
        rawSql: { type: String }
      }
    ]
  },
  { timestamps: true }
);

// Compound index for user + database lookups
databaseStateSchema.index({ userId: 1, databaseKey: 1 }, { unique: true });

export default mongoose.models.DatabaseState || mongoose.model('DatabaseState', databaseStateSchema);