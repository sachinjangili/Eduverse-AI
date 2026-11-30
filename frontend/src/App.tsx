import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Dashboard } from './pages/Dashboard';
import { Library } from './pages/Library';
import { DocumentViewer } from './pages/DocumentViewer';
import { LearningStudio } from './pages/LearningStudio';
import { TutorChat } from './pages/TutorChat';
import { VirtualClassroom } from './pages/VirtualClassroom';
import { QuizCenter } from './pages/QuizCenter';
import { MasteryDashboard } from './pages/MasteryDashboard';
import { TeacherDashboard } from './pages/TeacherDashboard';
import { Profile } from './pages/Profile';
import { Loader2 } from 'lucide-react';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Authentication Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Protected Application Routes */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="library" element={<Library />} />
            <Route path="viewer" element={<DocumentViewer />} />
            <Route path="studio" element={<LearningStudio />} />
            <Route path="tutor" element={<TutorChat />} />
            <Route path="classroom" element={<VirtualClassroom />} />
            <Route path="quizzes" element={<QuizCenter />} />
            <Route path="mastery" element={<MasteryDashboard />} />
            <Route path="teacher" element={<TeacherDashboard />} />
            <Route path="profile" element={<Profile />} />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
