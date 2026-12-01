import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Hammer, ShieldCheck, ArrowLeft, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export function AdminLoginPage() {
  const { admin, loadingAdmin, loginAdmin } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { showToast } = useToast();
  const navigate = useNavigate();

  if (!loadingAdmin && admin) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await loginAdmin(identifier, password);
      showToast('Signed in to Shop Administrator Console.');
      navigate('/admin');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="w-14 h-14 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center mx-auto shadow-lg">
            <Hammer className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-white mt-4 tracking-tight">
            TOOLTRACK Admin Portal
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Protected single-owner hardware shop management console
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-7">
          <div className="flex items-center gap-2 pb-4 mb-5 border-b border-slate-100">
            <ShieldCheck className="w-5 h-5 text-amber-500" />
            <h2 className="font-bold text-slate-900">Administrator Sign In</h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Username or Email
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin or admin@tooltrack.local"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter administrator password"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              {submitting ? 'Verifying...' : 'Sign In to Dashboard'}
            </button>
          </form>

          <div className="mt-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <div className="font-semibold">Academic Prototype Demo Owner:</div>
            <div className="mt-1 font-mono">Username: admin &nbsp;|&nbsp; Password: admin123</div>
          </div>
        </div>

        <div className="text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Customer Landing Page
          </Link>
        </div>
      </div>
    </div>
  );
}
