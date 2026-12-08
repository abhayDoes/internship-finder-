import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { getApiError } from '../api/client';
import AuthShell3D from '../components/AuthShell3D';
import { useAuth } from '../hooks/useAuth';

export default function LoginPage() {
  const { login, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/discover';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorState, setErrorState] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isLoading && isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorState(null);
    setSubmitting(true);

    try {
      await login({ email, password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setErrorState(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell3D>
      <div className="mb-6">
        <img
          src="/launchpad-logo.jpg"
          alt="Launchpad logo"
          className="h-12 w-12 rounded-[12px] object-cover border border-white/15"
        />
        <h1 className="mt-5 text-2xl font-medium tracking-[-0.03em] text-white">
          Sign in to Launchpad
        </h1>
        <p className="mt-1.5 text-sm text-[#9a9a9a]">
          Open your synced internship board and saved applications.
        </p>
      </div>

      {errorState && (
        <div
          role="alert"
          className="mb-5 rounded-[8px] border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          <p className="font-medium">{errorState.message}</p>
          {errorState.errors.length > 0 && (
            <ul className="mt-1.5 list-disc pl-4 text-xs text-rose-300 space-y-0.5">
              {errorState.errors.map((item, idx) => (
                <li key={`${item.field}-${idx}`}>{item.message}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-[13px] font-medium text-[#d4d4d4]">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@university.edu"
            className="ir-input mt-1.5 w-full px-3.5 py-2.5"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="block text-[13px] font-medium text-[#d4d4d4]">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="ir-input mt-1.5 w-full px-3.5 py-2.5"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="ir-btn-primary w-full"
        >
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-[#9a9a9a]">
        No account yet?{' '}
        <Link to="/register" className="font-medium text-[#dafa9c] underline-offset-4 hover:underline">
          Create account
        </Link>
      </p>
    </AuthShell3D>
  );
}
