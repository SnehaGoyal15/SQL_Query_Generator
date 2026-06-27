import User from '../models/User.js';
import { normalizeRole, rolePermissions, roles } from '../config/permissions.js';

const ALLOWED_ROLE_UPDATES = new Set([
  roles.user,
  roles.employee,
  roles.student,
  roles.manager,
  roles.admin,
  roles.superAdmin,
  roles.dataAnalyst
]);

function serializeUser(user) {
  if (!user) {
    return null;
  }

  return {
    id: String(user._id || user.id || ''),
    name: user.name,
    email: user.email,
    role: normalizeRole(user.role || roles.user),
    isVerified: Boolean(user.isVerified),
    createdAt: user.createdAt || null,
    updatedAt: user.updatedAt || null
  };
}

export async function getAdminStats(_req, res) {
  const [users, verifiedUsers, pendingUsers] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isVerified: true }),
    User.countDocuments({ isVerified: false })
  ]);

  return res.json({
    success: true,
    data: {
      users,
      verifiedUsers,
      pendingUsers,
      roles: Object.keys(rolePermissions).length,
      pendingSchemaUpdates: 0
    }
  });
}

export async function listUsers(_req, res) {
  const users = await User.find().sort({ createdAt: -1 }).limit(100).lean();

  return res.json({
    success: true,
    data: users.map(serializeUser)
  });
}

export async function updateUserRole(req, res) {
  const nextRole = normalizeRole(req.body?.role);

  if (!ALLOWED_ROLE_UPDATES.has(nextRole)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid role.'
    });
  }

  const updatedUser = await User.findByIdAndUpdate(
    req.params.id,
    { $set: { role: nextRole } },
    { new: true, runValidators: true }
  );

  if (!updatedUser) {
    return res.status(404).json({
      success: false,
      message: 'User not found.'
    });
  }

  return res.json({
    success: true,
    message: 'Role updated successfully.',
    data: serializeUser(updatedUser)
  });
}

export function updateSchema(req, res) {
  return res.json({
    success: true,
    message: 'Schema update endpoint scaffolded.',
    data: {
      schema: req.body?.schema || null
    }
  });
}
