import { useState } from 'react';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import { useAuth } from '../hooks/useAuth.js';

export default function Register({ onSuccess, navigate }) {
  const { register } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      await register({
        name: String(form.get('name') || '').trim(),
        email: String(form.get('email') || '').trim().toLowerCase(),
        password: String(form.get('password') || ''),
        confirm_password: String(form.get('confirm_password') || ''),
      });
      if (onSuccess) onSuccess();
      else if (navigate) navigate('/dashboard');
      else window.location.assign('/dashboard');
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
          <h1><i className="fas fa-user-plus" aria-hidden="true" /> Create account</h1>
          <p className="sub">Start organising your day in under a minute.</p>
          {error && <p className="msg show error" role="alert">{error}</p>}
          <form onSubmit={submit}>
            <Input label="Full name" id="register-name" name="name" autoComplete="name" required icon="fas fa-user" />
            <Input label="Email" id="register-email" name="email" type="email" autoComplete="email" required icon="fas fa-envelope" />
            <Input label="Password" id="register-password" name="password" type="password" autoComplete="new-password" minLength={8} required icon="fas fa-lock" />
            <Input label="Confirm password" id="register-confirm" name="confirm_password" type="password" autoComplete="new-password" required icon="fas fa-lock" />
            <Button type="submit" loading={busy}>Create account</Button>
          </form>
        </section>
      </main>
    </div>
  );
}