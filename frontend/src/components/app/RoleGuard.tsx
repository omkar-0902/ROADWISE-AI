import React from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { canAccessRoute, getRoleHomePath } from '../../auth/rbac';

interface RoleGuardProps {
  children: React.ReactNode;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({ children }) => {
  const { session, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-soft flex items-center justify-center p-[24px]">
        <div className="w-full max-w-[360px] space-y-[12px]">
          <div className="h-[18px] w-[140px] app-skeleton rounded-tag" />
          <div className="h-[12px] w-full app-skeleton rounded-tag" />
        </div>
      </div>
    );
  }

  if (!session || !session.accessToken) {
    return <Navigate to="/sign-in" state={{ from: location.pathname }} replace />;
  }

  if (!canAccessRoute(session.user.role, location.pathname)) {
    const homePath = getRoleHomePath(session.user.role);
    return (
      <div className="max-w-[520px] mx-auto my-[48px] border border-outline bg-surface p-[28px] text-center space-y-[14px]">
        <div className="w-[40px] h-[40px] mx-auto border border-outline bg-surface-soft rounded flex items-center justify-center text-on-surface-secondary">
          <ShieldOff className="w-[20px] h-[20px]" />
        </div>
        <h1 className="font-display text-[22px] font-medium text-on-surface">
          Access Denied
        </h1>
        <p className="text-[14px] text-on-surface-secondary">
          Your current role does not have permission to view this page.
        </p>
        <button
          type="button"
          onClick={() => navigate(homePath, { replace: true })}
          className="px-[16px] py-[9px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Go to Home
        </button>
      </div>
    );
  }

  return <>{children}</>;
};
