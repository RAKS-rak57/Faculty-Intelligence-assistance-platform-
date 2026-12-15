const { db } = require('../config/firebase');

/**
 * Syncs user data from Firebase client-side registration into Firestore with roles & department.
 */
const syncProfile = async (req, res) => {
  const { uid, email, name, role, department } = req.body;

  if (!uid || !email || !role || !department) {
    return res.status(400).json({ error: 'Missing required profile fields' });
  }

  try {
    const userRef = db.collection('users').doc(uid);
    const userDoc = await userRef.get();

    // If profile already exists, just return it
    if (userDoc.exists) {
      return res.json({ success: true, message: 'Profile already exists', data: userDoc.data() });
    }

    const newProfile = {
      uid,
      name: name || '',
      email,
      role, // 'student' | 'faculty' | 'admin'
      department,
      createdAt: new Date().toISOString()
    };

    await userRef.set(newProfile);

    res.status(201).json({
      success: true,
      message: 'Profile synced successfully',
      data: newProfile
    });
  } catch (error) {
    console.error("Sync profile error:", error);
    res.status(500).json({ error: 'Failed to sync user profile' });
  }
};

/**
 * Gets the profile of the current logged-in user.
 */
const getProfile = async (req, res) => {
  try {
    const userDoc = await db.collection('users').doc(req.user.uid).get();
    if (!userDoc.exists) {
      return res.status(404).json({ error: 'User profile not found' });
    }
    res.json({ success: true, data: userDoc.data() });
  } catch (error) {
    console.error("Get profile error:", error);
    res.status(500).json({ error: 'Failed to retrieve profile' });
  }
};

module.exports = {
  syncProfile,
  getProfile
};
