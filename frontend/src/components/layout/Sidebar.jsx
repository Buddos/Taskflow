import { useState } from 'react';

const links = [
  { href: '/dashboard', label: 'My Lists', icon: 'fas fa-list-check' },
  { href: '/dashboard/lists', label: 'All tasks', icon: 'fas fa-check-double' },
];

export default function Sidebar({ activePath = '/dashboard', onLogout }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`.trim()}>
      <div className="sidebar-header">
        <a className="logo" href="/dashboard">
          <i className="fas fa-check-double" aria-hidden="true" /> <span>TaskFlow</span>
        </a>
        <button
          className="mobile-nav-toggle"
          type="button"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((open) => !open)}
        >
          <i className={mobileOpen ? 'fas fa-xmark' : 'fas fa-bars'} aria-hidden="true" />
        </button>
      </div>
      <div className="nav-section-label">Workspace</div>
      {links.map((link) => (
        <a
          className={`nav-item ${activePath === link.href ? 'active' : ''}`.trim()}
          href={link.href}
          key={link.href}
          aria-current={activePath === link.href ? 'page' : undefined}
          onClick={() => setMobileOpen(false)}
        >
          <i className={link.icon} aria-hidden="true" /> <span>{link.label}</span>
        </a>
      ))}
      <div className="nav-section-label">Account</div>
      <button className="nav-item" type="button" onClick={onLogout}>
        <i className="fas fa-arrow-right-from-bracket" aria-hidden="true" /> <span>Log out</span>
      </button>
      <div className="sidebar-footer">TaskFlow v1.0<br />Built for focus.</div>
    </aside>
  );
}