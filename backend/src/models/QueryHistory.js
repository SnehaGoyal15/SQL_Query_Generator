import mongoose from 'mongoose';

const queryHistorySchema = new mongoose.Schema(
  {
    userId: { type: String, index: true },
    prompt: { type: String, required: true },
    generatedSQL: { type: String, default: '' },  // Changed: not required
    executedSQL: { type: String, default: '' },
    explanation: { type: String, default: '' },
    operationType: { type: String, default: 'SELECT' },
    executionStatus: { type: String, default: 'draft' },
    executionTimeMs: { type: Number, default: null },
    executionSummary: { type: String, default: '' },
    database: { type: String, default: '' },
    dialect: { type: String, default: '' },
    status: { type: String, default: 'draft' },
    refused: { type: Boolean, default: false },
    refusalReason: { type: String, default: '' },
    metadata: { type: Object, default: {} }
  },
  { timestamps: true }
);

export default mongoose.models.QueryHistory || mongoose.model('QueryHistory', queryHistorySchema);