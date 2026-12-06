import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/auth/AuthContext';
import { ProtectedRoute } from '@/auth/ProtectedRoute';
import { AshaPortalApp } from '@/asha-portal/AshaPortalApp';
import { LanguageProvider } from '@/asha-portal/i18n/LanguageContext';
import { PregnancyPortalApp } from '@/pregnancy-portal/PregnancyPortalApp';
import { UnifiedStoreProvider } from '@/shared/store/UnifiedStoreContext';

const RootRedirect: React.FC = () => {
  const { session } = useAuth();
  return <Navigate to={session.role === 'asha' ? '/asha' : '/patient'} replace />;
};

export function App() {
  return (
    <UnifiedStoreProvider>
      <AuthProvider>
        <LanguageProvider>
          <BrowserRouter>
            <Routes>
              <Route
                path="/patient/*"
                element={
                  <ProtectedRoute allowedRole="patient">
                    <PregnancyPortalApp />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/asha/*"
                element={
                  <ProtectedRoute allowedRole="asha">
                    <AshaPortalApp />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<RootRedirect />} />
            </Routes>
          </BrowserRouter>
        </LanguageProvider>
      </AuthProvider>
    </UnifiedStoreProvider>
  );
}

export default App;
