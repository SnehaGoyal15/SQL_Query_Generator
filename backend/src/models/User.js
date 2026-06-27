import mongoose from 'mongoose';

const ALLOWED_ROLES = new Set(['GUEST', 'USER', 'EMPLOYEE', 'STUDENT', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']);

function normalizeRole(role) {
  const cleaned = String(role || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (!cleaned) return 'USER';
  if (cleaned === 'SUPERADMIN') return 'SUPER_ADMIN';
  if (ALLOWED_ROLES.has(cleaned)) return cleaned;
  return 'USER';
}

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: null },
    role: { type: String, default: 'USER', set: normalizeRole },
    isVerified: { type: Boolean, default: false },
    otp: { type: String, default: null },
    otpExpiresAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model('User', userSchema);