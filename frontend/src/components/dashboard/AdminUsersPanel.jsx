import { useCallback, useEffect, useMemo, useState } from 'react';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import { adminService } from '../../services/adminService.js';
import './admin-users.css';

function formatJoinDate(date) {
  return new Date(date).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function AdminUsersPanel({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);

  const refreshUsers = useCallback(async () => {
    setError('');
    try {
      const result = await adminService.getUsers();
      setUsers(result.users);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUsers();
  }, [refreshUsers]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return users;
    return users.filter((user) => (
      user.display_name.toLowerCase().includes(query)
      || user.email.toLowerCase().includes(query)
      || user.username.toLowerCase().includes(query)
    ));
  }, [search, users]);

  const deleteSelectedUser = async () => {
    if (!selectedUser) return;
    setBusy(true);
    setError('');
    try {
      await adminService.deleteUser(selectedUser.id);
      setUsers((current) => current.filter((user) => user.id !== selectedUser.id));
      setSelectedUser(null);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const adminCount = users.filter((user) => user.is_admin).length;
  const activeCount = users.filter((user) => user.is_active).length;

  return (
    <section className="admin-dashboard" aria-labelledby="admin-users-heading">
      <div className="admin-welcome">
        <div>
          <div className="admin-eyebrow"><span /> Admin workspace</div>
          <h2 id="admin-users-heading">People &amp; access</h2>
          <p>Manage TaskFlow accounts and keep your community in good shape.</p>
        </div>
        <div className="admin-welcome-icon" aria-hidden="true">
          <i className="fas fa-user-shield" />
        </div>
      </div>

      <div className="admin-stats" aria-label="User summary">
        <article className="admin-stat">
          <span className="admin-stat-icon blue"><i className="fas fa-users" /></span>
          <div><span className="admin-stat-value">{users.length}</span><span className="admin-stat-label">Total users</span></div>
          <i className="fas fa-arrow-trend-up admin-stat-decoration" aria-hidden="true" />
        </article>
        <article className="admin-stat">
          <span className="admin-stat-icon green"><i className="fas fa-user-check" /></span>
          <div><span className="admin-stat-value">{activeCount}</span><span className="admin-stat-label">Active accounts</span></div>
          <i className="fas fa-circle-check admin-stat-decoration" aria-hidden="true" />
        </article>
        <article className="admin-stat">
          <span className="admin-stat-icon violet"><i className="fas fa-shield-halved" /></span>
          <div><span className="admin-stat-value">{adminCount}</span><span className="admin-stat-label">Administrators</span></div>
          <i className="fas fa-lock admin-stat-decoration" aria-hidden="true" />
        </article>
      </div>

      <div className="admin-users-card">
        <div className="admin-users-toolbar">
          <div>
            <h3>All users <span className="admin-count">{users.length}</span></h3>
            <p>Review and manage accounts in your workspace.</p>
          </div>
          <label className="admin-search">
            <i className="fas fa-magnifying-glass" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search users"
              aria-label="Search users"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} aria-label="Clear search">
                <i className="fas fa-xmark" aria-hidden="true" />
              </button>
            )}
          </label>
        </div>

        {error && <p className="admin-error" role="alert">{error}</p>}

        <div className="admin-table-scroll">
          <table className="admin-users-table">
            <thead>
              <tr><th scope="col">User</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Joined</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="admin-table-message" colSpan="5">Loading accounts…</td></tr>
              ) : error && !users.length ? (
                <tr><td className="admin-table-message" colSpan="5">
                  <span className="admin-empty-icon"><i className="fas fa-triangle-exclamation" /></span>
                  <strong>Couldn’t load accounts</strong>
                  <span>Try refreshing the page to load the user directory.</span>
                </td></tr>
              ) : filteredUsers.length ? filteredUsers.map((user) => {
                const isCurrentUser = user.id === currentUser.id;
                return (
                  <tr key={user.id}>
                    <td>
                      <div className="admin-person">
                        <span className={`admin-avatar ${user.is_admin ? 'admin-avatar-admin' : ''}`}>
                          {user.display_name.charAt(0).toUpperCase()}
                        </span>
                        <span className="admin-person-name">
                          <strong>{user.display_name}{isCurrentUser && <span className="admin-you">You</span>}</strong>
                          <span>{user.email}</span>
                        </span>
                      </div>
                    </td>
                    <td><span className={`admin-role ${user.is_admin ? 'admin-role-admin' : ''}`}>{user.is_admin ? 'Admin' : 'Member'}</span></td>
                    <td><span className={`admin-status ${user.is_active ? 'is-active' : 'is-inactive'}`}><span />{user.is_active ? 'Active' : 'Inactive'}</span></td>
                    <td className="admin-joined">{formatJoinDate(user.date_joined)}</td>
                    <td className="admin-actions">
                      <button
                        type="button"
                        className="admin-delete-button"
                        onClick={() => setSelectedUser(user)}
                        disabled={isCurrentUser}
                        aria-label={`Delete ${user.display_name}`}
                        title={isCurrentUser ? 'You cannot delete your own account' : `Delete ${user.display_name}`}
                      >
                        <i className="fas fa-trash-can" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              }) : (
                <tr><td className="admin-table-message" colSpan="5">
                  <span className="admin-empty-icon"><i className="fas fa-user-magnifying-glass" /></span>
                  <strong>{search ? 'No users found' : 'No user accounts yet'}</strong>
                  <span>{search ? 'Try another name, username, or email.' : 'Accounts will appear here when people join.'}</span>
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="admin-table-footer">
          <span>Showing <strong>{filteredUsers.length}</strong> of <strong>{users.length}</strong> accounts</span>
          <span><i className="fas fa-lock" aria-hidden="true" /> Admin access only</span>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(selectedUser)}
        title="Delete this account?"
        message={selectedUser
          ? <>{error && <span className="admin-dialog-error" role="alert">{error}</span>}You’re about to permanently delete <strong>{selectedUser.display_name}</strong> ({selectedUser.email}) and their account data. This can’t be undone.</>
          : ''}
        confirmLabel="Delete account"
        busy={busy}
        onConfirm={deleteSelectedUser}
        onCancel={() => { if (!busy) setSelectedUser(null); }}
      />
    </section>
  );
}
