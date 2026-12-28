import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const ROLE_HOME = {
  admin: '/admin',
  receptionist: '/reception',
  doctor: '/doctor',
  lab_technician: '/laboratory',
  cashier: '/cashier',
  pharmacist: '/pharmacy',
};

export function ProtectedRoute() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center text-slate-600">
        Loading session...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const onChangePasswordPage = location.pathname === '/change-password';

  if (user?.mustChangePassword && !onChangePasswordPage) {
    return <Navigate to="/change-password" replace />;
  }

  if (!user?.mustChangePassword && onChangePasswordPage) {
    return <Navigate to={ROLE_HOME[user?.role] || '/'} replace />;
  }

  return <Outlet />;
}
