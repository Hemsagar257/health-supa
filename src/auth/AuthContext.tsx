import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { ASHA_PROFILE } from '@/shared/store/seedUnifiedData';
import { useUnifiedStore } from '@/shared/store/UnifiedStoreContext';
import type { AuthSession, UserRole } from '@/shared/types/unified';

const ACTIVE_ROLE_STORAGE_KEY = 'mhc_active_portal_role_v1';

interface AuthContextValue {
  session: AuthSession;
  authLoading: boolean;
  switchRole: (role: UserRole) => AuthSession;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readInitialRole(): UserRole {
  if (typeof window === 'undefined') return 'patient';
  try {
    if (window.location.pathname.startsWith('/asha')) {
      return 'asha';
    }
    if (window.location.pathname.startsWith('/patient')) {
      return 'patient';
    }
    const stored = window.localStorage.getItem(ACTIVE_ROLE_STORAGE_KEY);
    return stored === 'asha' ? 'asha' : 'patient';
  } catch {
    return 'patient';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { state } = useUnifiedStore();
  const [role, setRole] = useState<UserRole>(readInitialRole);

  const buildSessionForRole = useCallback(
    (targetRole: UserRole): AuthSession => {
      if (targetRole === 'asha') {
        return {
          userId: 'mhc-default-workspace',
          role: 'asha',
          name: ASHA_PROFILE.name,
          phone: ASHA_PROFILE.phone,
          ashaId: ASHA_PROFILE.id,
          workerId: ASHA_PROFILE.workerId,
        };
      }

      const defaultPatient = state.patients[0];
      return {
        userId: 'mhc-default-workspace',
        role: 'patient',
        name: defaultPatient?.fullName || 'Kavita Sharma',
        phone: defaultPatient?.phone || '+91 98765 43210',
        patientId: defaultPatient?.id || 'pat-kavita',
      };
    },
    [state.patients],
  );

  const session = useMemo(
    () => buildSessionForRole(role),
    [buildSessionForRole, role],
  );

  const switchRole = useCallback(
    (nextRole: UserRole): AuthSession => {
      setRole(nextRole);
      try {
        window.localStorage.setItem(ACTIVE_ROLE_STORAGE_KEY, nextRole);
      } catch {
        // ignore storage errors
      }
      return buildSessionForRole(nextRole);
    },
    [buildSessionForRole],
  );

  const value = useMemo(
    () => ({
      session,
      authLoading: false,
      switchRole,
    }),
    [session, switchRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
