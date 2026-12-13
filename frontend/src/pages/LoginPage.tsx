import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { ErrorBanner } from '../components/Feedback';
import { loginWithApi } from '../services/api';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'coordinator' | 'analyst' | 'admin'>('coordinator');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid organizational email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    const result = await loginWithApi(email.trim(), password);
    setLoading(false);

    if (result.ok && result.user) {
      localStorage.setItem(
        'anna_setu_session',
        JSON.stringify({
          email: result.user.email,
          role: result.user.role,
          signedInAt: new Date().toISOString(),
          mode: 'jwt-api',
        })
      );
      navigate('/command-centre');
      return;
    }

    if (result.error && !result.error.toLowerCase().includes('network') && !result.error.toLowerCase().includes('fetch')) {
      setError(result.error);
      return;
    }

    // Backend offline fallback for UI exploration
    localStorage.setItem(
      'anna_setu_session',
      JSON.stringify({
        email: email.trim(),
        role,
        signedInAt: new Date().toISOString(),
        mode: 'local-offline',
      })
    );
    navigate('/command-centre');
  };

  return (
    <div className="mx-auto flex max-w-md px-4 py-14 sm:px-6">
      <div className="card-surface w-full p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F2744] text-white">
            <Lock className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#0F2744]">Secure Operator Login</h1>
            <p className="text-xs text-slate-500">ANNA-SETU Humanitarian Operations</p>
          </div>
        </div>

        <div className="mt-5 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
          <div className="flex items-center gap-1.5 font-semibold">
            <ShieldCheck className="h-4 w-4 text-sky-700" />
            Development Access Notice
          </div>
          <p className="mt-1">
            Role-based JWT authentication is scheduled for the backend auth phase.
            Validated credentials here initialize a local operator session.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {error && <ErrorBanner message={error} />}

          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700">
              Organization Email
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="coordinator@relief-org.org"
              className="input-field mt-1.5"
              required
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="input-field mt-1.5"
              required
            />
          </div>

          <div>
            <label htmlFor="login-role" className="block text-xs font-semibold text-slate-700">
              Operational Role
            </label>
            <select
              id="login-role"
              value={role}
              onChange={(e) => setRole(e.target.value as 'coordinator' | 'analyst' | 'admin')}
              className="input-field mt-1.5"
            >
              <option value="coordinator">Field Relief Coordinator</option>
              <option value="analyst">Mathematical &amp; Optimization Analyst</option>
              <option value="admin">Operations Administrator</option>
            </select>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
            {loading ? 'Verifying Session...' : 'Sign In to Command Centre'}
          </button>
        </form>
      </div>
    </div>
  );
};
