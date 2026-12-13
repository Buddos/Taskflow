import { useEffect } from 'react';
import { useAuth } from '../hooks/useAuth.js';
import Loader from '../components/common/Loader.jsx';

export default function ProtectedRoute({ children, navigate }) {
  const { user, loading } = useAuth();
  useEffect(() => {
    if (!loading && !user) {
      if (navigate) navigate('/login', true);
      else window.location.replace('/login');
    }
  }, [loading, user, navigate]);

  if (loading) return <Loader fullScreen label="Loading your workspace…" />;
  if (!user) return <Loader fullScreen label="Redirecting to sign in…" />;
  return children;
}