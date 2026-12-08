import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { getApiError } from '../api/client';
import AuthShell3D from '../components/AuthShell3D';
import { useAuth } from '../hooks/useAuth';

export default function RegisterPage() {
  const { register, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorState, setErrorState] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/discover" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorState(null);
    setSubmitting(true);

    try {
      await register({ name, email, password });
      navigate('/discover', { replace: true });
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
          Create your account
        </h1>
        <p className="mt-1.5 text-sm text-[#9a9a9a]">
          Discover internships, save roles to your board, and research teams.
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
            <label htmlFor="register-name" className="block text-[13px] font-medium text-[#d4d4d4]">
              Full name
            </label>
            <input
              id="register-name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aarav Sharma"
              className="ir-input mt-1.5 w-full px-3.5 py-2.5"
            />
          </div>

          <div>
            <label htmlFor="register-email" className="block text-[13px] font-medium text-[#d4d4d4]">
              Email
            </label>
            <input
              id="register-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aarav@university.edu"
              className="ir-input mt-1.5 w-full px-3.5 py-2.5"
            />
          </div>

          <div>
            <label htmlFor="register-password" className="block text-[13px] font-medium text-[#d4d4d4]">
              Password
            </label>
            <input
              id="register-password"
              type="password"
              required
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="ir-input mt-1.5 w-full px-3.5 py-2.5"
            />
            <p className="mt-1.5 text-[13px] text-[#9a9a9a]">8–72 characters.</p>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="ir-btn-primary w-full"
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#9a9a9a]">
          Already registered?{' '}
          <Link to="/login" className="font-medium text-[#dafa9c] underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
    </AuthShell3D>
  );
}
