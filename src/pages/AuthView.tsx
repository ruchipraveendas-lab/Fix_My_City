import { useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck, User } from 'lucide-react';
import type { AppRoute } from '../types';
import {
  bootstrapAdmin,
  getSetupStatus,
  loginUser,
  registerCitizen,
} from '../services/api';
import { useAuth } from '../context/AuthContext';

interface AuthViewProps {
  initialMode?: 'citizen-login' | 'citizen-register' | 'admin';
  onSuccess: (nextRoute: AppRoute) => void;
}

export function AuthView({ initialMode = 'citizen-login', onSuccess }: AuthViewProps) {
  const { setSession } = useAuth();
  const [tab, setTab] = useState<'citizen-login' | 'citizen-register' | 'admin'>(initialMode);
  const [setupStatus, setSetupStatus] = useState<{
    envConfigured: boolean;
    adminClaimed: boolean;
  } | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialMode);
  }, [initialMode]);

  useEffect(() => {
    let active = true;
    getSetupStatus()
      .then((res) => {
        if (active) setSetupStatus(res);
      })
      .catch(() => {
        if (active) setSetupStatus({ envConfigured: false, adminClaimed: true });
      });
    return () => {
      active = false;
    };
  }, []);

  const resetFeedback = () => {
    setError(null);
  };

  const isFirstRunAdminSetup =
    tab === 'admin' && setupStatus !== null && !setupStatus.adminClaimed;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (tab === 'citizen-register') {
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        const res = await registerCitizen({ name, email, password, phone });
        setSession(res.token, res.user);
        onSuccess('mine');
      } else if (isFirstRunAdminSetup) {
        if (password.length < 8) {
          throw new Error('Admin password must be at least 8 characters.');
        }
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        const res = await bootstrapAdmin({ name, email, password });
        setSetupStatus({ envConfigured: false, adminClaimed: true });
        setSession(res.token, res.user);
        onSuccess('admin');
      } else {
        const res = await loginUser({ email, password });
        setSession(res.token, res.user);
        if (res.user.role === 'admin') {
          onSuccess('admin');
        } else {
          onSuccess('mine');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <div className="mb-8 text-center">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
          {tab === 'admin'
            ? isFirstRunAdminSetup
              ? 'Set up administrator account'
              : 'Municipal Admin Portal'
            : tab === 'citizen-register'
              ? 'Create a citizen account'
              : 'Sign in to FixMyCity'}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {tab === 'admin'
            ? isFirstRunAdminSetup
              ? 'No administrator account exists yet. Create the initial admin credential to manage departments and complaints.'
              : 'Sign in to review complaints, assign departments, and monitor city resolution rates.'
            : 'Report local issues with photos and track updates across every municipal department.'}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Segmented mode selector */}
        <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 p-1.5 gap-1">
          <button
            type="button"
            onClick={() => {
              setTab('citizen-login');
              resetFeedback();
            }}
            className={`py-2 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'citizen-login'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Citizen Login
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('citizen-register');
              resetFeedback();
            }}
            className={`py-2 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'citizen-register'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Register
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('admin');
              resetFeedback();
            }}
            className={`py-2 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'admin'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Admin Portal
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          {isFirstRunAdminSetup && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900 leading-relaxed flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-blue-700" />
              <span>
                First-run setup: this form securely hashes your chosen password on the server and
                locks automatically once claimed.
              </span>
            </div>
          )}

          {(tab === 'citizen-register' || isFirstRunAdminSetup) && (
            <div>
              <label htmlFor="auth-name" className="block text-sm font-medium text-slate-800 mb-1.5">
                Full name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isFirstRunAdminSetup ? 'City Operations Lead' : 'Ruchi Das'}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-slate-800 mb-1.5">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={tab === 'admin' ? 'admin@fixmycity.gov' : 'name@example.com'}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          {tab === 'citizen-register' && (
            <div>
              <label htmlFor="auth-phone" className="block text-sm font-medium text-slate-800 mb-1.5">
                Phone number <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="auth-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 010 4920"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-password"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              autoComplete={
                tab === 'citizen-register' || isFirstRunAdminSetup
                  ? 'new-password'
                  : 'current-password'
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isFirstRunAdminSetup ? 'Minimum 8 characters' : 'Enter password'}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          {isFirstRunAdminSetup && (
            <div>
              <label
                htmlFor="auth-confirm"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Confirm password
              </label>
              <input
                id="auth-confirm"
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter admin password"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loading
              ? 'Please wait...'
              : tab === 'citizen-register'
                ? 'Create Citizen Account'
                : isFirstRunAdminSetup
                  ? 'Claim Admin Account & Enter'
                  : tab === 'admin'
                    ? 'Sign In to Admin Portal'
                    : 'Sign In'}
          </button>
        </form>

        <div className="px-6 sm:px-8 py-4 bg-slate-50 border-t border-slate-200 flex items-center gap-2 text-xs text-slate-500">
          {tab === 'admin' ? (
            <>
              <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Role-protected access. Citizens cannot view or modify admin controls.</span>
            </>
          ) : (
            <>
              <User className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Your session stays in memory and your complaints remain private to you.</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
