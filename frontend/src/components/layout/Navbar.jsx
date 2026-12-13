import { useEffect, useState } from 'react';

export default function Navbar({ user }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const name = user?.display_name || user?.username || user?.email?.split('@')[0] || 'Account';
  return (
    <div className="top-right-bar">
      <time className="system-clock" dateTime={now.toISOString()}>
        {now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
      </time>
      <div className="user-chip">
        <div className="avatar" aria-hidden="true">{name.charAt(0).toUpperCase()}</div>
        <span className="username">{name}</span>
      </div>
    </div>
  );
}