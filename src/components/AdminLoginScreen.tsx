import { useState } from 'react';
import { ArrowLeft, KeyRound, Lock } from 'lucide-react';
import { verifyAdminPassword } from '../lib/store';

interface AdminLoginScreenProps {
  onBack: () => void;
  onSuccess: () => void;
}

export function AdminLoginScreen({ onBack, onSuccess }: AdminLoginScreenProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!verifyAdminPassword(password)) {
      setError('Incorrect admin password. Please try again.');
      return;
    }
    onSuccess();
  };

  return (
    <div className="min-h-screen bg-[#FAF5EE] text-[#24140D] flex flex-col justify-center p-4 sm:p-8">
      <div className="max-w-md w-full mx-auto">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[44px] px-3 -ml-3 text-sm font-medium text-[#6B4A38] hover:text-[#24140D]"
        >
          <ArrowLeft className="w-4 h-4" />
          Return to Café Game
        </button>

        <div className="mt-4 bg-white border border-[#E6D6C3] rounded-3xl p-6 sm:p-8 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[#24140D] flex items-center justify-center mb-5">
            <Lock className="w-6 h-6 text-[#D49A3A]" />
          </div>

          <h1 className="font-display text-2xl font-bold text-[#24140D]">Café Owner Admin</h1>
          <p className="mt-1.5 text-sm text-[#6B4A38]">
            Enter the owner password to manage game settings, discount offers, and counter redemptions.
          </p>

          {error && (
            <div className="mt-4 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-password" className="block text-xs font-semibold text-[#5C3A28] mb-1.5">
                Admin Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#8B6A56] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[#DFCBB5] bg-white text-sm text-[#24140D] focus:outline-none focus:ring-2 focus:ring-[#D49A3A]"
                  required
                  autoFocus
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-[#D49A3A] hover:bg-[#C58A2B] text-[#24140D] font-bold text-sm transition-colors"
            >
              Unlock Admin Dashboard
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
