import React, { useEffect } from 'react';
import type { UserRole } from '@/shared/types/unified';
import { useAuth } from './AuthContext';

interface ProtectedRouteProps {
  allowedRole: UserRole;
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRole,
  children,
}) => {
  const { session, switchRole } = useAuth();

  useEffect(() => {
    if (session.role !== allowedRole) {
      switchRole(allowedRole);
    }
  }, [allowedRole, session.role, switchRole]);

  return <>{children}</>;
};
