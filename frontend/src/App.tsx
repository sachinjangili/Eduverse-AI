import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Dashboard } from './pages/Dashboard';
import { Loader2 } from 'lucide-react';

const Library = lazy(() => import('./pages/Library').then(module => ({ default: module.Library })));
const DocumentViewer = lazy(() => import('./pages/DocumentViewer').then(module => ({ default: module.DocumentViewer })));
const LearningStudio = lazy(() => import('./pages/LearningStudio').then(module => ({ default: module.LearningStudio })));
const TutorChat = lazy(() => import('./pages/TutorChat').then(module => ({ default: module.TutorChat })));
const VirtualClassroom = lazy(() => import('./pages/VirtualClassroom').then(module => ({ default: module.VirtualClassroom })));
const QuizCenter = lazy(() => import('./pages/QuizCenter').then(module => ({ default: module.QuizCenter })));
const MasteryDashboard = lazy(() => import('./pages/MasteryDashboard').then(module => ({ default: module.MasteryDashboard })));
const TeacherDashboard = lazy(() => import('./pages/TeacherDashboard').then(module => ({ default: module.TeacherDashboard })));
const Profile = lazy(() => import('./pages/Profile').then(module => ({ default: module.Profile })));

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
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-slate-50"><Loader2 className="w-8 h-8 animate-spin text-indigo-600" aria-label="Loading page" /></div>}>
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
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
