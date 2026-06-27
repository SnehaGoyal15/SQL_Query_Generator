import jwt from 'jsonwebtoken';

export function generateToken(payload) {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    return Buffer.from(JSON.stringify(payload)).toString('base64url');
  }

  return jwt.sign(payload, secret, { expiresIn: '7d' });
}

export function decodeToken(token) {
  const secret = process.env.JWT_SECRET;

  if (!token) {
    return null;
  }

  if (!secret) {
    try {
      return JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
    } catch {
      return null;
    }
  }

  try {
    return jwt.verify(token, secret);
  } catch {
    return null;
  }
}

