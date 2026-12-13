import { useEffect, useState } from 'react';
import { authService } from '../services/authService.js';
import { getSupabaseClient } from '../services/supabaseClient.js';

function RecoveryShell({ children, navigate }) {
  return (
    <div className="auth-shell">
      <img className="bg-image" src="/taskflow.jpeg" alt="" aria-hidden="true" />
      <div className="overlay" />
      <header className="topbar">
        <a href="/" className="logo" onClick={(event) => { event.preventDefault(); navigate('/'); }}>
          <i className="fas fa-check-double" /> TaskFlow
        </a>
        <nav>
          <a href="/" onClick={(event) => { event.preventDefault(); navigate('/'); }}>Home</a>
          <a href="/about" onClick={(event) => { event.preventDefault(); navigate('/about'); }}>About</a>
          <a href="/contact" onClick={(event) => { event.preventDefault(); navigate('/contact'); }}>Contact</a>
        </nav>
      </header>
      <main>
        <div className="auth-card recovery-card">{children}</div>
      </main>
    </div>
  );
}

export function ForgotPasswordPage({ navigate }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await authService.requestPasswordReset(email.trim().toLowerCase());
      setSent(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <RecoveryShell navigate={navigate}>
      <div className="recovery-icon"><i className="fas fa-key" aria-hidden="true" /></div>
      <h1>Forgot your password?</h1>
      <p className="sub">Enter the email address linked to your TaskFlow account and we’ll send password reset instructions.</p>
      {error && <div className="msg show error" role="alert"><i className="fas fa-exclamation-circle" /> {error}</div>}
      {sent ? (
        <div className="recovery-sent" role="status">
          <i className="fas fa-envelope-circle-check" aria-hidden="true" />
          <strong>Check your inbox</strong>
          <span>If an account exists for this email, reset instructions will be sent.</span>
          <button type="button" className="recovery-resend" onClick={() => setSent(false)}>Try another email</button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <div className="form-group">
            <label htmlFor="recovery-email">Email</label>
            <div className="input-wrap">
              <i className="fas fa-envelope field-icon" aria-hidden="true" />
              <input
                id="recovery-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
          </div>
          <button type="submit" className="btn-primary" disabled={busy}>
            <i className={busy ? 'fas fa-spinner fa-spin' : 'fas fa-paper-plane'} aria-hidden="true" />
            {busy ? 'Sending instructions…' : 'Send reset link'}
          </button>
        </form>
      )}
      <p className="switch-link"><a href="/login" onClick={(event) => { event.preventDefault(); navigate('/login'); }}>Back to sign in</a></p>
    </RecoveryShell>
  );
}

export function ResetPasswordPage({ navigate, onAuthenticated }) {
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const checkSession = async () => {
      try {
        const { data, error: sessionError } = await getSupabaseClient().auth.getSession();
        if (sessionError) throw sessionError;
        if (active) setHasSession(Boolean(data.session));
      } catch (sessionError) {
        if (active) setError(sessionError.message);
      } finally {
        if (active) setChecking(false);
      }
    };
    checkSession();
    return () => { active = false; };
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await authService.updatePassword(password);
      onAuthenticated(result.user);
      navigate(result.user.is_admin ? '/dashboard/admin' : '/dashboard', true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <RecoveryShell navigate={navigate}>
      <div className="recovery-icon"><i className="fas fa-lock" aria-hidden="true" /></div>
      <h1>Set a new password</h1>
      <p className="sub">Choose a strong password you haven’t used before.</p>
      {error && <div className="msg show error" role="alert"><i className="fas fa-exclamation-circle" /> {error}</div>}
      {checking ? (
        <p className="recovery-hint" role="status">Verifying your reset link…</p>
      ) : hasSession ? (
        <form onSubmit={submit}>
          <div className="form-group">
            <label htmlFor="new-password">New password</label>
            <div className="input-wrap">
              <i className="fas fa-lock field-icon" aria-hidden="true" />
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters"
                required
              />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="confirm-new-password">Confirm new password</label>
            <div className="input-wrap">
              <i className="fas fa-lock field-icon" aria-hidden="true" />
              <input
                id="confirm-new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Enter it again"
                required
              />
            </div>
          </div>
          <button type="submit" className="btn-primary" disabled={busy}>
            <i className={busy ? 'fas fa-spinner fa-spin' : 'fas fa-check'} aria-hidden="true" />
            {busy ? 'Updating password…' : 'Update password'}
          </button>
        </form>
      ) : (
        <div className="recovery-sent" role="status">
          <i className="fas fa-link-slash" aria-hidden="true" />
          <strong>This reset link is no longer valid</strong>
          <span>Request a new link to reset your password.</span>
          <button type="button" className="recovery-resend" onClick={() => navigate('/forgot-password')}>Request a new link</button>
        </div>
      )}
      <p className="switch-link"><a href="/login" onClick={(event) => { event.preventDefault(); navigate('/login'); }}>Back to sign in</a></p>
    </RecoveryShell>
  );
}
