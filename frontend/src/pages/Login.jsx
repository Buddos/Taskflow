import { useState } from 'react';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import { useAuth } from '../hooks/useAuth.js';

export default function Login({ onSuccess, navigate }) {
  const { signIn } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      const user = await signIn({
        email: String(form.get('email') || '').trim().toLowerCase(),
        password: String(form.get('password') || ''),
      });
      if (onSuccess) onSuccess();
      else if (navigate) navigate(user.is_admin ? '/dashboard/admin' : '/dashboard');
      else window.location.assign(user.is_admin ? '/dashboard/admin' : '/dashboard');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <header className="topbar"><a className="logo" href="/">TaskFlow</a></header>
      <main>
        <section className="auth-card">
          <h1><i className="fas fa-arrow-right-to-bracket" aria-hidden="true" /> Welcome back</h1>
          <p className="sub">Sign in to pick up where you left off.</p>
          {error && <p className="msg show error" role="alert">{error}</p>}
          <form onSubmit={submit}>
            <Input label="Email" id="login-email" name="email" type="email" autoComplete="email" required icon="fas fa-envelope" />
            <Input label="Password" id="login-password" name="password" type="password" autoComplete="current-password" required icon="fas fa-lock" />
            <p className="switch-link"><a href="/forgot-password" onClick={(event) => { if (navigate) { event.preventDefault(); navigate('/forgot-password'); } }}>Forgot password?</a></p>
            <Button type="submit" loading={busy}>Sign in</Button>
          </form>
          <p className="switch-link">Don’t have an account? <a href="/register">Create one</a></p>
        </section>
      </main>
    </div>
  );
}