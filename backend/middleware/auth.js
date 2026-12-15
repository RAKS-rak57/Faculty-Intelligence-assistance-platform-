const { auth, db } = require('../config/firebase');

/**
 * Middleware to verify Firebase JWT ID token and load user role/metadata from Firestore.
 */
const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: No token provided' });
  }

  const token = authHeader.split(' ')[1];

  try {
    // 1. Verify token with Firebase Authentication
    const decodedToken = await auth.verifyIdToken(token);
    
    // 2. Fetch user profile from Firestore
    const userDoc = await db.collection('users').doc(decodedToken.uid).get();
    
    if (!userDoc.exists) {
      // In case user exists in Firebase Auth but profile isn't synced in Firestore yet
      req.user = {
        uid: decodedToken.uid,
        email: decodedToken.email,
        name: decodedToken.name || '',
        role: 'student', // Default fallback
        department: 'General'
      };
    } else {
      const userData = userDoc.data();
      req.user = {
        uid: decodedToken.uid,
        email: decodedToken.email,
        name: userData.name || decodedToken.name || '',
        role: userData.role || 'student',
        department: userData.department || 'General'
      };
    }

    next();
  } catch (error) {
    console.error("Token verification error:", error);
    return res.status(403).json({ error: 'Unauthorized: Invalid token' });
  }
};

/**
 * Middleware to authorize specific roles.
 * @param {Array<string>} roles - Allowed roles (e.g. ['admin', 'faculty'])
 */
const authorizeRoles = (roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Access denied' });
    }
    next();
  };
};

module.exports = {
  verifyToken,
  authorizeRoles
};
