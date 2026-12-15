import React, { createContext, useContext, useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged 
} from 'firebase/auth';
import axios from 'axios';

// Firebase client config (keys will be read from environment variables)
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "dummy-api-key",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "dummy-auth-domain",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "cloud-capstone-31490",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "dummy-storage-bucket",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "dummy-sender-id",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "dummy-app-id"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Set axios token interceptor
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user);
        const token = await user.getIdToken();
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        
        // Fetch extended user profile from backend Firestore sync
        try {
          const res = await axios.get('/api/auth/profile');
          setUserProfile(res.data.data);
        } catch (err) {
          console.error("Failed to load user profile, syncing profile...");
        }
      } else {
        setCurrentUser(null);
        setUserProfile(null);
        delete axios.defaults.headers.common['Authorization'];
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // Login action
  const login = (email, password) => {
    return signInWithEmailAndPassword(auth, email, password);
  };

  // Register action + sync Firestore metadata profile
  const register = async (email, password, name, role, department) => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // Sync profile to backend Firestore database
    await axios.post('/api/auth/sync', {
      uid: user.uid,
      email,
      name,
      role, // 'student' | 'faculty'
      department
    });

    // Manually refresh token to include updated claims (if any) or fetch profile
    const token = await user.getIdToken(true);
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    const res = await axios.get('/api/auth/profile');
    setUserProfile(res.data.data);
    
    return user;
  };

  // Logout action
  const logout = () => {
    return signOut(auth);
  };

  const value = {
    currentUser,
    userProfile,
    login,
    register,
    logout,
    role: userProfile?.role || null,
    department: userProfile?.department || null
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
