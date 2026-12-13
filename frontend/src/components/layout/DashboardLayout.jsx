import Navbar from './Navbar.jsx';
import Sidebar from './Sidebar.jsx';

export default function DashboardLayout({ children, user, activePath = '/dashboard', onLogout }) {
  return (
    <div className="dashboard-shell">
      <div className="app-layout">
        <Sidebar activePath={activePath} onLogout={onLogout} />
        <main className="app-main">
          <Navbar user={user} />
          {children}
        </main>
      </div>
    </div>
  );
}