import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Home } from './pages/Home';
import { TrackComplaint } from './pages/TrackComplaint';
import { ReportIssue } from './pages/ReportIssue';
import { MyComplaints } from './pages/MyComplaints';
import { AdminDashboard } from './pages/AdminDashboard';
import { AuthView } from './pages/AuthView';
import type { AppRoute } from './types';

function parseHash(): { route: AppRoute; trackCode: string } {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash.startsWith('track=')) {
    return { route: 'track', trackCode: decodeURIComponent(hash.slice(6)) };
  }
  const allowed: AppRoute[] = ['home', 'track', 'report', 'mine', 'admin', 'auth'];
  if (allowed.includes(hash as AppRoute)) {
    return { route: hash as AppRoute, trackCode: '' };
  }
  return { route: 'home', trackCode: '' };
}

function AppShell() {
  const initial = parseHash();
  const [route, setRoute] = useState<AppRoute>(initial.route);
  const [trackCode, setTrackCode] = useState<string>(initial.trackCode);
  const [authInitialMode, setAuthInitialMode] = useState<
    'citizen-login' | 'citizen-register' | 'admin'
  >('citizen-login');
  const [zipState, setZipState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');

  const handleDownloadZip = useCallback(async () => {
    setZipState('loading');
    try {
      const response = await fetch('/fixmycity-source.zip');
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = 'fixmycity-source.zip';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      setZipState('done');
      setTimeout(() => setZipState('idle'), 3000);
    } catch {
      setZipState('error');
      setTimeout(() => setZipState('idle'), 3500);
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHash();
      setRoute(next.route);
      if (next.trackCode) setTrackCode(next.trackCode);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    if (nextRoute === 'auth') {
      setAuthInitialMode('citizen-login');
    }
    setRoute(nextRoute);
    window.location.hash = nextRoute === 'home' ? '' : nextRoute;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToTrack = useCallback((code: string) => {
    setTrackCode(code);
    setRoute('track');
    window.location.hash = `track=${encodeURIComponent(code)}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar activeRoute={route} onNavigate={navigate} />

      <main className="flex-1">
        {route === 'home' && (
          <Home onNavigate={navigate} onTrackCode={navigateToTrack} />
        )}
        {route === 'track' && (
          <TrackComplaint initialCode={trackCode} onNavigate={navigate} />
        )}
        {route === 'report' && (
          <ReportIssue onNavigate={navigate} onTrackCode={navigateToTrack} />
        )}
        {route === 'mine' && <MyComplaints onNavigate={navigate} />}
        {route === 'admin' && <AdminDashboard onNavigate={navigate} />}
        {route === 'auth' && (
          <AuthView
            initialMode={authInitialMode}
            onSuccess={(next) => navigate(next)}
          />
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p className="font-display text-base font-bold text-slate-900">FixMyCity</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Report. Track. Resolve. Public issue reporting and municipal dispatch.
            </p>
          </div>
          <nav className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => navigate('track')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Track Issue
            </button>
            <button
              type="button"
              onClick={() => navigate('report')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Report Issue
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthInitialMode('admin');
                setRoute('auth');
                window.location.hash = 'auth';
              }}
              className="hover:text-slate-900 cursor-pointer"
            >
              Admin Portal
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadZip()}
              disabled={zipState === 'loading'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 text-white font-medium hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              {zipState === 'loading'
                ? 'Preparing ZIP...'
                : zipState === 'done'
                  ? 'ZIP Downloaded'
                  : zipState === 'error'
                    ? 'Retry Download'
                    : 'Download Source ZIP'}
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
