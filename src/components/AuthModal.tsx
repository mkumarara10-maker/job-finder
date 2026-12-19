import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

interface AuthModalProps {
  open: boolean;
  recoveryMode?: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

type AuthMode = 'signin' | 'signup' | 'reset' | 'recovery';

export function AuthModal({ open, recoveryMode = false, onClose, onSuccess }: AuthModalProps) {
  const { signIn, signUp, resendConfirmation, resetPassword, updatePassword, clearPasswordRecovery } = useAuth();
  const [mode, setMode] = useState<AuthMode>(recoveryMode ? 'recovery' : 'signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [canResend, setCanResend] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    if (recoveryMode) {
      setMode('recovery');
    } else if (!open) {
      setMode('signin');
    }
  }, [recoveryMode, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mode === 'recovery') clearPasswordRecovery();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, mode, onClose, clearPasswordRecovery]);

  useEffect(() => {
    if (!open) {
      setError(null);
      setInfoMessage(null);
      setCanResend(false);
      setPassword('');
      setConfirmPassword('');
    }
  }, [open]);

  if (!open) return null;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setInfoMessage(null);
    setCanResend(false);
  };

  const handleClose = () => {
    if (mode === 'recovery') clearPasswordRecovery();
    onClose();
  };

  const handleResend = async () => {
    if (!email.trim()) {
      setError('Enter your email address first so we can resend the confirmation link.');
      return;
    }
    setResending(true);
    setError(null);
    setInfoMessage(null);
    try {
      const res = await resendConfirmation(email);
      if (res.error) {
        setError(res.error);
      } else {
        setInfoMessage('Confirmation email sent again. Check your inbox and spam folder.');
      }
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setCanResend(false);

    setSubmitting(true);
    try {
      if (mode === 'recovery') {
        if (password.length < 6) {
          setError('New password must be at least 6 characters.');
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          return;
        }
        const res = await updatePassword(password);
        if (res.error) {
          setError(res.error);
        } else {
          onSuccess('Password updated successfully.');
          onClose();
        }
        return;
      }

      if (!email.trim()) {
        setError('Please enter your email address.');
        return;
      }

      if (mode === 'reset') {
        const res = await resetPassword(email);
        if (res.error) {
          setError(res.error);
        } else {
          setInfoMessage('Check your email for a password reset link.');
        }
        return;
      }

      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }

      if (mode === 'signin') {
        const res = await signIn(email, password);
        if (res.error) {
          setError(res.error);
          if (res.error.toLowerCase().includes('confirm your email')) {
            setCanResend(true);
          }
        } else {
          onSuccess('Signed in to VITGETJOB.');
          onClose();
        }
      } else {
        if (!fullName.trim()) {
          setError('Please enter your full name.');
          return;
        }
        const res = await signUp(email, password, fullName);
        if (res.error) {
          setError(res.error);
        } else if (res.needsConfirmation) {
          setCanResend(true);
          setInfoMessage(
            'Account created. Check your inbox to confirm your email before signing in.'
          );
        } else {
          onSuccess('Account created. Welcome to VITGETJOB.');
          onClose();
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="auth-modal-title"
              className="font-display text-2xl font-semibold tracking-tight text-zinc-900"
            >
              {mode === 'signin'
                ? 'Sign in'
                : mode === 'signup'
                  ? 'Create student account'
                  : mode === 'recovery'
                    ? 'Set a new password'
                    : 'Reset password'}
            </h2>
            <p className="mt-1.5 text-sm text-zinc-600">
              {mode === 'signin'
                ? 'Access your saved opportunities, applications, and resume.'
                : mode === 'signup'
                  ? 'Save roles, track applications, and store your resume securely.'
                  : mode === 'recovery'
                    ? 'Choose a new password for your VITGETJOB account.'
                    : 'We will send a password recovery link to your email.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block text-sm font-medium text-zinc-800">
                Full name
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Aarav Sharma"
                className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
                required
              />
            </div>
          )}

          {mode !== 'recovery' && (
            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-zinc-800">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@vitstudent.ac.in"
                className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
                required
              />
            </div>
          )}

          {mode !== 'reset' && (
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="auth-password" className="block text-sm font-medium text-zinc-800">
                  {mode === 'recovery' ? 'New password' : 'Password'}
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="text-xs font-medium text-blue-700 hover:text-blue-800"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
                required
              />
            </div>
          )}

          {mode === 'recovery' && (
            <div>
              <label htmlFor="auth-confirm-password" className="block text-sm font-medium text-zinc-800">
                Confirm new password
              </label>
              <input
                id="auth-confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
                required
              />
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          )}

          {infoMessage && (
            <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {infoMessage}
            </p>
          )}

          {canResend && (
            <button
              type="button"
              disabled={resending}
              onClick={() => void handleResend()}
              className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 disabled:opacity-60"
            >
              {resending ? 'Sending link...' : 'Resend confirmation email'}
            </button>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign in'
                : mode === 'signup'
                  ? 'Create account'
                  : mode === 'recovery'
                    ? 'Update password'
                    : 'Send reset link'}
          </button>
        </form>

        {mode !== 'recovery' && (
          <div className="mt-6 border-t border-zinc-100 pt-4 text-center text-sm text-zinc-600">
            {mode === 'signin' ? (
              <p>
                New to VITGETJOB?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-medium text-zinc-900 underline underline-offset-4 hover:text-blue-700"
                >
                  Create an account
                </button>
              </p>
            ) : (
              <p>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="font-medium text-zinc-900 underline underline-offset-4 hover:text-blue-700"
                >
                  Sign in
                </button>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
