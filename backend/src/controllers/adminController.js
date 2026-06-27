import User from '../models/User.js';
import { normalizeRole, rolePermissions, roles } from '../config/permissions.js';

// All roles that can be assigned by admin
const ALLOWED_ROLE_UPDATES = new Set([
  roles.user,
  roles.employee,
  roles.student,
  roles.manager,
  roles.admin,
  roles.superAdmin
]);

function serializeUser(user) {
  if (!user) return null;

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
  try {
    const [users, verifiedUsers, pendingUsers] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isVerified: true }),
      User.countDocuments({ isVerified: false })
    ]);

    // Count users by role
    const roleCounts = {};
    for (const role of Object.values(roles)) {
      roleCounts[role] = await User.countDocuments({ role });
    }

    return res.json({
      success: true,
      data: {
        users,
        verifiedUsers,
        pendingUsers,
        roleCounts,
        totalRoles: Object.keys(rolePermissions).length
      }
    });
  } catch (error) {
    console.error('[admin] stats error:', error);
    return res.status(500).json({
      success: false,
      message: error?.message || 'Unable to fetch admin stats.'
    });
  }
}

export async function listUsers(_req, res) {
  try {
    const users = await User.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.json({
      success: true,
      data: users.map(serializeUser)
    });
  } catch (error) {
    console.error('[admin] list users error:', error);
    return res.status(500).json({
      success: false,
      message: error?.message || 'Unable to load users.'
    });
  }
}

export async function updateUserRole(req, res) {
  try {
    const { id } = req.params;
    const { role } = req.body || {};

    if (!role) {
      return res.status(400).json({
        success: false,
        message: 'Role is required.'
      });
    }

    const normalizedRole = normalizeRole(role);

    if (!ALLOWED_ROLE_UPDATES.has(normalizedRole)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role. Allowed roles: ${Array.from(ALLOWED_ROLE_UPDATES).join(', ')}`
      });
    }

    // Prevent admin from demoting themselves
    const currentUser = await User.findById(id);
    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    // Check if the user is trying to change their own role
    const requestingUserId = req.user?.sub || req.user?.id;
    if (requestingUserId && String(currentUser._id) === String(requestingUserId)) {
      return res.status(403).json({
        success: false,
        message: 'You cannot change your own role.'
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      id,
      { $set: { role: normalizedRole } },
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
  } catch (error) {
    console.error('[admin] update role error:', error);
    return res.status(500).json({
      success: false,
      message: error?.message || 'Unable to update user role.'
    });
  }
}

export async function updateSchema(req, res) {
  try {
    // This is a stub - can be expanded for schema management
    return res.json({
      success: true,
      message: 'Schema update endpoint scaffolded.',
      data: {
        schema: req.body?.schema || null
      }
    });
  } catch (error) {
    console.error('[admin] update schema error:', error);
    return res.status(500).json({
      success: false,
      message: error?.message || 'Unable to update schema.'
    });
  }
}

// Additional helper - get user by ID
export async function getUserById(req, res) {
  try {
    const { id } = req.params;
    const user = await User.findById(id).lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    return res.json({
      success: true,
      data: serializeUser(user)
    });
  } catch (error) {
    console.error('[admin] get user error:', error);
    return res.status(500).json({
      success: false,
      message: error?.message || 'Unable to load user.'
    });
  }
}