import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

import Login from './pages/Login';
import Register from './pages/Register';
import StudentDashboard from './pages/StudentDashboard';
import FacultyDashboard from './pages/FacultyDashboard';
import RubricConfig from './pages/RubricConfig';
import TeamWorkspace from './pages/TeamWorkspace';
import VivaSimulator from './pages/VivaSimulator';
import PeerReview from './pages/PeerReview';
import Accreditation from './pages/Accreditation';

// Guard authenticated routes — redirects to /login if not signed in
const PrivateRoute = ({ children }) => {
  const { currentUser } = useAuth();
  return currentUser ? children : <Navigate to="/login" replace />;
};

// Render correct dashboard based on role
const WorkspaceRouter = () => {
  const { role } = useAuth();
  if (role === 'faculty' || role === 'admin') return <FacultyDashboard />;
  return <StudentDashboard />;
};

function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          {/* Public Routes */}
          <Route path="/login"    element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Shared Protected Routes */}
          <Route path="/dashboard" element={<PrivateRoute><WorkspaceRouter /></PrivateRoute>} />
          <Route path="/rubric"    element={<PrivateRoute><RubricConfig /></PrivateRoute>} />

          {/* Student-Accessible Routes */}
          <Route path="/team"       element={<PrivateRoute><TeamWorkspace /></PrivateRoute>} />
          <Route path="/viva"       element={<PrivateRoute><VivaSimulator /></PrivateRoute>} />
          <Route path="/peer-review" element={<PrivateRoute><PeerReview /></PrivateRoute>} />

          {/* Faculty-Accessible Routes */}
          <Route path="/accreditation" element={<PrivateRoute><Accreditation /></PrivateRoute>} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
