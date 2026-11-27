import React, { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CustomerGuideView } from './components/CustomerGuideView';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  subscribeAdminSteps,
  subscribeGuideSettings,
  subscribePublicSteps,
} from './services/guideService';
import { DEFAULT_GUIDE_SETTINGS, type GuideSettings, type ReturnStep } from './types/guide';

function parseRoute() {
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);
  const isAdminRoute = path === '/admin' || path.startsWith('/admin/');
  const isPreview = params.get('preview') === '1';
  return { isAdminRoute, isPreview };
}

function ReturnGuideApp() {
  const { user, authReady, isAdmin } = useAuth();
  const [route, setRoute] = useState(parseRoute);

  const [settings, setSettings] = useState<GuideSettings>(DEFAULT_GUIDE_SETTINGS);
  const [publicSteps, setPublicSteps] = useState<ReturnStep[]>([]);
  const [previewAdminSteps, setPreviewAdminSteps] = useState<ReturnStep[] | undefined>(undefined);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [loadingSteps, setLoadingSteps] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseRoute());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Subscribe to public guide settings
  useEffect(() => {
    const unsub = subscribeGuideSettings(
      (next) => {
        setSettings(next);
        setLoadingSettings(false);
      },
      (err) => {
        setLoadError(err.message);
        setLoadingSettings(false);
      }
    );
    return () => unsub();
  }, []);

  // Subscribe to published steps for public view
  useEffect(() => {
    const unsub = subscribePublicSteps(
      (items) => {
        setPublicSteps(items);
        setLoadingSteps(false);
      },
      (err) => {
        setLoadError(err.message);
        setLoadingSteps(false);
      }
    );
    return () => unsub();
  }, []);

  // Subscribe to all steps (including drafts) only when authenticated admin enters preview mode
  useEffect(() => {
    if (!route.isPreview || !authReady || !user || !isAdmin) {
      setPreviewAdminSteps(undefined);
      return;
    }
    const unsub = subscribeAdminSteps(
      (items) => setPreviewAdminSteps(items),
      () => {}
    );
    return () => unsub();
  }, [authReady, isAdmin, route.isPreview, user]);

  const navigateTo = (targetPath: string) => {
    window.history.pushState({}, '', targetPath);
    setRoute(parseRoute());
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (route.isAdminRoute) {
    return (
      <AdminDashboard
        settings={settings}
        onNavigatePublic={() => navigateTo('/')}
        onPreviewGuide={() => navigateTo('/?preview=1')}
      />
    );
  }

  return (
    <CustomerGuideView
      settings={settings}
      steps={publicSteps}
      allAdminSteps={previewAdminSteps}
      loading={loadingSettings || loadingSteps}
      error={loadError}
      isPreviewMode={route.isPreview}
      canPreviewAdmin={Boolean(authReady && user && isAdmin)}
      onNavigateAdmin={() => navigateTo('/admin')}
      onExitPreview={() => navigateTo('/admin')}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ReturnGuideApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
