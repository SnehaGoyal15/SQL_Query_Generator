import mongoose from 'mongoose';

const permissionLogSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    action: { type: String, required: true },
    resource: { type: String, default: 'sql' },
    allowed: { type: Boolean, default: false },
    metadata: { type: Object, default: {} }
  },
  { timestamps: true }
);

export default mongoose.models.PermissionLog || mongoose.model('PermissionLog', permissionLogSchema);

