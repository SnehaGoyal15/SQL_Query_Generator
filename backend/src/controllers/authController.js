import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { generateToken } from '../utils/generateToken.js';
import { generateOtp } from '../utils/generateOtp.js';
import { sendEmail } from '../utils/sendEmail.js';
import { normalizeRole, roles } from '../config/permissions.js';

const OTP_TTL_MS = 10 * 60 * 1000;

// Allowed roles during registration - ONLY USER and ADMIN
const ALLOWED_REGISTRATION_ROLES = new Set([roles.user, roles.admin]);

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function normalizeName(name) {
  return String(name || '').trim();
}

function deriveNameFromEmail(email) {
  const localPart = normalizeEmail(email).split('@')[0] || 'User';
  return localPart
    .split(/[._-]+/g)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ') || 'User';
}

function createOtpExpiry() {
  return new Date(Date.now() + OTP_TTL_MS);
}

function isValidRegistrationRole(role) {
  const normalized = normalizeRole(role);
  return ALLOWED_REGISTRATION_ROLES.has(normalized);
}

async function sendOtpEmail(user, subject) {
  const otp = generateOtp();
  user.otp = otp;
  user.otpExpiresAt = createOtpExpiry();
  await user.save();

  await sendEmail({
    to: user.email,
    subject,
    text: `Your verification code is ${otp}. It expires in 10 minutes.`
  });

  return otp;
}

function serializeUser(user) {
  if (!user) return null;

  return {
    id: String(user._id || user.id || ''),
    name: user.name,
    email: user.email,
    role: normalizeRole(user.role || roles.user),
    isVerified: Boolean(user.isVerified)
  };
}

export async function registerUser(req, res, next) {
  try {
    const { name, email, password, role } = req.body || {};

    if (!name || !email) {
      return res.status(400).json({
        success: false,
        message: 'Name and email are required.'
      });
    }

    // Validate role - only USER or ADMIN allowed during registration
    const requestedRole = role || roles.user;
    if (!isValidRegistrationRole(requestedRole)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role. Registration only allows: ${Array.from(ALLOWED_REGISTRATION_ROLES).join(', ')}`
      });
    }

    const normalizedEmail = normalizeEmail(email);
    let user = await User.findOne({ email: normalizedEmail });
    const isNewUser = !user;

    if (!user) {
      user = new User({
        name: normalizeName(name) || deriveNameFromEmail(normalizedEmail),
        email: normalizedEmail,
        role: normalizeRole(requestedRole),
        isVerified: false
      });
    } else {
      // Update existing user but keep their role if already set
      user.name = normalizeName(name) || user.name || deriveNameFromEmail(normalizedEmail);
      user.isVerified = false;
      // Only update role if the user doesn't have one or if it's still the default
      if (!user.role || user.role === roles.guest) {
        user.role = normalizeRole(requestedRole);
      }
    }

    if (password) {
      user.passwordHash = await bcrypt.hash(String(password), 10);
    }

    await sendOtpEmail(user, 'Your AI SQL Generator verification code');

    return res.status(isNewUser ? 201 : 200).json({
      success: true,
      message: 'Registration started. Verification code generated.',
      data: {
        email: normalizedEmail,
        role: normalizeRole(user.role || roles.user),
        name: user.name
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function loginUser(req, res, next) {
  try {
    const { email } = req.body || {};

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required.'
      });
    }

    const normalizedEmail = normalizeEmail(email);
    let user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      user = new User({
        name: deriveNameFromEmail(normalizedEmail),
        email: normalizedEmail,
        role: roles.user,
        isVerified: false
      });
    } else {
      user.name = normalizeName(user.name) || deriveNameFromEmail(normalizedEmail);
      user.role = normalizeRole(user.role || roles.user);
    }

    await sendOtpEmail(user, 'Your AI SQL Generator login code');

    return res.json({
      success: true,
      message: 'Login code sent.',
      data: {
        email: normalizedEmail,
        role: normalizeRole(user.role || roles.user)
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyOtp(req, res, next) {
  try {
    const { email, otp } = req.body || {};

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Email and OTP are required.'
      });
    }

    const normalizedEmail = normalizeEmail(email);
    const user = await User.findOne({ email: normalizedEmail });

    if (!user || String(user.otp || '').trim() !== String(otp).trim()) {
      return res.status(401).json({
        success: false,
        message: 'Invalid verification code.'
      });
    }

    if (user.otpExpiresAt && new Date(user.otpExpiresAt).getTime() < Date.now()) {
      return res.status(401).json({
        success: false,
        message: 'Verification code expired.'
      });
    }

    user.isVerified = true;
    user.otp = null;
    user.otpExpiresAt = null;
    user.role = normalizeRole(user.role || roles.user);
    await user.save();

    const token = generateToken({
      sub: String(user._id),
      email: user.email,
      role: user.role,
      name: user.name
    });

    return res.json({
      success: true,
      message: 'Verification successful.',
      data: {
        token,
        user: serializeUser(user)
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function getCurrentUser(req, res) {
  return res.json({
    success: true,
    data: req.user || null
  });
}