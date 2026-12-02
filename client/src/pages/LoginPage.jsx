import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Library, Mail, Lock, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login({ email, password });
      showToast('Welcome back to BookTrack!');
      navigate('/dashboard');
    } catch (err) {
      showToast(err.message || 'Invalid credentials.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream-50 flex flex-col justify-center px-4 py-10">
      <div className="max-w-md w-full mx-auto">
        <div className="text-center mb-6">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-forest-900 text-saffron-300 flex items-center justify-center shadow-card">
            <Library className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest-900 mt-4">
            BookTrack
          </h1>
          <p className="text-xs sm:text-sm text-charcoal-muted mt-1">
            Every Book. Every Sale. Every Record.
          </p>
        </div>

        <div className="bg-white border border-surface-border rounded-3xl p-6 sm:p-8 shadow-card">
          <h2 className="text-lg font-bold text-charcoal">Seller Sign In</h2>
          <p className="text-xs text-charcoal-muted mt-1">
            Access your private book stall inventory and daily sales.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-charcoal mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-charcoal-light absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seller@yourstall.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-surface-border text-sm focus:outline-none focus:ring-2 focus:ring-forest-600/20 focus:border-forest-600"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-charcoal">Password</label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-forest-700 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-charcoal-light absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-surface-border text-sm focus:outline-none focus:ring-2 focus:ring-forest-600/20 focus:border-forest-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-forest-800 hover:bg-forest-900 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition"
            >
              <span>{submitting ? 'Signing in...' : 'Sign In to Dashboard'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-center text-xs text-charcoal-muted mt-6">
            New book seller?{' '}
            <Link to="/register" className="font-bold text-forest-800 hover:underline">
              Create your stall account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
