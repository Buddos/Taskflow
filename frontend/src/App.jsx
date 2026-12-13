import { useCallback, useEffect, useMemo, useState } from 'react';
import './styles/global.css';
import './styles/landing.css';
import './styles/auth.css';
import './styles/dashboard.css';
import './styles/todos.css';
import { authService } from './services/authService.js';
import { listService } from './services/listService.js';
import { todoService } from './services/todoService.js';
import About from './pages/About.jsx';
import Contact from './pages/Contact.jsx';

const backgroundImage = '/taskflow.jpeg';

function App() {
  const [page, setPage] = useState(window.location.pathname);
  const [user, setUser] = useState(null);
  const [lists, setLists] = useState([]);
  const [listDetails, setListDetails] = useState({});
  const [activeList, setActiveList] = useState(null);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('All');

  const navigate = useCallback((to, replace = false) => {
    window.history[replace ? 'replaceState' : 'pushState']({}, '', to);
    setPage(to);
    setNotice('');
  }, []);

  const refreshLists = useCallback(async () => {
    const collection = await listService.getAll();
    setLists(collection);
    const details = await Promise.all(collection.map((list) => listService.get(list.id)));
    setListDetails(Object.fromEntries(details.map((list) => [list.id, list])));
    return collection;
  }, []);

  useEffect(() => {
    const onPop = () => setPage(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    let active = true;
    async function restore() {
      const protectedPath = window.location.pathname.startsWith('/dashboard');
      try {
        const result = await authService.currentUser();
        if (!active) return;
        setUser(result.user);
        await refreshLists();
        const match = window.location.pathname.match(/^\/dashboard\/lists\/(\d+)/);
        if (match) {
          const detail = await listService.get(match[1]);
          if (active) setActiveList(detail);
        }
      } catch (error) {
        if (active && protectedPath) navigate('/login', true);
      } finally {
        if (active) setLoading(false);
      }
    }
    restore();
    return () => { active = false; };
  }, [navigate, refreshLists]);

  const totals = useMemo(() => lists.reduce((sum, list) => ({
    tasks: sum.tasks + list.total_tasks,
    open: sum.open + list.open_tasks,
    done: sum.done + list.completed_tasks,
  }), { tasks: 0, open: 0, done: 0 }), [lists]);

  const authenticate = async (event, creating) => {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    const data = new FormData(event.currentTarget);
    const email = String(data.get('email') || '').trim().toLowerCase();
    const password = String(data.get('password') || '');
    try {
      const result = creating
        ? await authService.register({
          name: String(data.get('name') || '').trim(),
          email,
          password,
          confirm_password: String(data.get('confirm') || ''),
        })
        : await authService.login({ email, password });
      setUser(result.user);
      await refreshLists();
      navigate('/dashboard');
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    try {
      await authService.logout();
      setUser(null);
      setLists([]);
      setListDetails({});
      navigate('/');
    } catch (error) {
      setNotice(error.message);
    }
  };

  const createListFromName = async (name) => {
    const cleanName = name.trim();
    if (!cleanName) {
      setNotice('List name cannot be empty.');
      return;
    }
    setBusy(true);
    try {
      await listService.create(cleanName);
      await refreshLists();
      setNotice('Your list was created.');
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  };

  const createListFromForm = async (event) => {
    event.preventDefault();
    await createListFromName(String(new FormData(event.currentTarget).get('list') || ''));
  };

  const renameList = async (list) => {
    const name = window.prompt('Rename this list:', list.name);
    if (name === null || !name.trim()) return;
    try {
      await listService.rename(list.id, name.trim());
      await refreshLists();
      setNotice('List renamed.');
    } catch (error) {
      setNotice(error.message);
    }
  };

  const deleteList = async (list) => {
    if (!window.confirm(`Delete "${list.name}" and all its tasks? This cannot be undone.`)) return;
    try {
      await listService.remove(list.id);
      await refreshLists();
      if (activeList?.id === list.id) {
        setActiveList(null);
        navigate('/dashboard');
      }
      setNotice('List deleted.');
    } catch (error) {
      setNotice(error.message);
    }
  };

  const openList = async (listId) => {
    try {
      const detail = await listService.get(listId);
      setActiveList(detail);
      setFilter('All');
      navigate(`/dashboard/lists/${listId}`);
    } catch (error) {
      setNotice(error.message);
    }
  };

  const refreshActiveList = async (listId) => {
    const detail = await listService.get(listId);
    setActiveList(detail);
    setListDetails((current) => ({ ...current, [listId]: detail }));
    await refreshLists();
  };

  const addItemToList = async (event, listId) => {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get('task') || '').trim();
    if (!text) return;
    try {
      await todoService.create(listId, text);
      await refreshActiveList(listId);
      event.currentTarget.reset();
    } catch (error) {
      setNotice(error.message);
    }
  };

  const updateItem = async (item, changes, listId) => {
    try {
      await todoService.update(item.id, changes);
      await refreshActiveList(listId);
    } catch (error) {
      setNotice(error.message);
    }
  };

  const deleteItem = async (item, listId) => {
    if (!window.confirm(`Delete "${item.text}"?`)) return;
    try {
      await todoService.remove(item.id);
      await refreshActiveList(listId);
    } catch (error) {
      setNotice(error.message);
    }
  };

  if (loading) return <main className="loading-screen" aria-live="polite">Loading your workspace…</main>;

  if (page === '/login' || page === '/register') {
    return <AuthPage creating={page === '/register'} busy={busy} notice={notice} navigate={navigate} authenticate={authenticate} />;
  }

  if (page === '/about') return <About navigate={navigate} />;
  if (page === '/contact') return <Contact navigate={navigate} />;

  if (page.startsWith('/dashboard')) {
    if (!user) return <main className="loading-screen">Redirecting to sign in…</main>;
    const detailMatch = page.match(/^\/dashboard\/lists\/(\d+)/);
    return (
      <Dashboard
        user={user}
        lists={lists}
        listDetails={listDetails}
        totals={totals}
        notice={notice}
        busy={busy}
        activeList={detailMatch && activeList?.id === Number(detailMatch[1]) ? activeList : null}
        filter={filter}
        setFilter={setFilter}
        navigate={navigate}
        signOut={signOut}
        createList={createListFromName}
        createListFromForm={createListFromForm}
        renameList={renameList}
        deleteList={deleteList}
        openList={openList}
        addItemToList={addItemToList}
        updateItem={updateItem}
        deleteItem={deleteItem}
      />
    );
  }

  return (
    <div className="landing-shell">
      <img className="bg-image" src={backgroundImage} alt="" aria-hidden="true" />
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
        <div className="hero">
          <h1>Get things done with calm, clear to-do lists.</h1>
          <p>TaskFlow helps you organise your day, track what matters, and tick off wins — all from a beautiful interface that works on phone and desktop.</p>
          <div className="cta-group">
            <a href="/register" className="btn btn-primary" onClick={(event) => { event.preventDefault(); navigate('/register'); }}><i className="fas fa-user-plus" /> Create account</a>
            <a href="/login" className="btn btn-secondary" onClick={(event) => { event.preventDefault(); navigate('/login'); }}><i className="fas fa-arrow-right-to-bracket" /> Sign in</a>
          </div>
        </div>
      </main>
      <footer><div>© 2026 TaskFlow. Built for focus.</div><div className="footer-links"><a href="/about" onClick={(event) => { event.preventDefault(); navigate('/about'); }}>About</a><a href="/contact" onClick={(event) => { event.preventDefault(); navigate('/contact'); }}>Contact</a><a href="#privacy">Privacy</a></div></footer>
    </div>
  );
}

function AuthPage({ creating, busy, notice, navigate, authenticate }) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [password, setPassword] = useState('');

  let score = 0;
  if (password.length >= 8) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  return (
    <div className="auth-shell">
      <img className="bg-image" src={backgroundImage} alt="" aria-hidden="true" />
      <div className="overlay" />
      <header className="topbar">
        <a href="/" className="logo" onClick={(event) => { event.preventDefault(); navigate('/'); }}><i className="fas fa-check-double" /> TaskFlow</a>
        <nav><a href="/" onClick={(event) => { event.preventDefault(); navigate('/'); }}>Home</a><a href="/about" onClick={(event) => { event.preventDefault(); navigate('/about'); }}>About</a><a href="/contact" onClick={(event) => { event.preventDefault(); navigate('/contact'); }}>Contact</a></nav>
      </header>
      <main>
        <div className="auth-card">
          <h1><i className={creating ? 'fas fa-user-plus' : 'fas fa-arrow-right-to-bracket'} /> {creating ? 'Create account' : 'Welcome back'}</h1>
          <p className="sub">{creating ? 'Start organising your day in under a minute.' : 'Sign in to pick up where you left off.'}</p>
          {notice && <div className="msg show error" role="alert"><i className="fas fa-exclamation-circle" /> {notice}</div>}
          <form onSubmit={(event) => authenticate(event, creating)} noValidate>
            {creating && <div className="form-group"><label htmlFor="name">Full name</label><div className="input-wrap"><i className="fas fa-user field-icon" /><input id="name" name="name" type="text" placeholder="Alex Morgan" autoComplete="name" required /></div></div>}
            <div className="form-group"><label htmlFor="email">Email</label><div className="input-wrap"><i className="fas fa-envelope field-icon" /><input id="email" name="email" type="email" placeholder="you@example.com" autoComplete="email" required /></div></div>
            <div className="form-group"><label htmlFor="password">Password</label><div className="input-wrap"><i className="fas fa-lock field-icon" /><input id="password" name="password" type={passwordVisible ? 'text' : 'password'} placeholder={creating ? 'At least 8 characters' : 'Your password'} autoComplete={creating ? 'new-password' : 'current-password'} required onChange={(event) => setPassword(event.target.value)} /><button type="button" className="toggle-pass" onClick={() => setPasswordVisible((value) => !value)} aria-label="Show password"><i className={passwordVisible ? 'fas fa-eye-slash' : 'fas fa-eye'} /></button></div>
              {creating && <><div className="strength">{[1, 2, 3, 4].map((level) => <span key={level} className={level <= score ? (score < 2 ? 'weak' : score === 2 ? 'fair' : score === 3 ? 'good' : 'strong') : ''} />)}</div><div className="strength-label">Use 8+ characters with a mix of letters and numbers.</div></>}
            </div>
            {creating && <div className="form-group"><label htmlFor="confirm">Confirm password</label><div className="input-wrap"><i className="fas fa-lock field-icon" /><input id="confirm" name="confirm" type={confirmVisible ? 'text' : 'password'} placeholder="Repeat your password" autoComplete="new-password" required /><button type="button" className="toggle-pass" onClick={() => setConfirmVisible((value) => !value)} aria-label="Show confirm password"><i className={confirmVisible ? 'fas fa-eye-slash' : 'fas fa-eye'} /></button></div></div>}
            {!creating && <div className="form-options"><label className="remember"><input type="checkbox" /> <span>Remember me</span></label><a href="#forgot">Forgot password?</a></div>}
            <button type="submit" className="btn-primary" disabled={busy}><i className={creating ? 'fas fa-user-plus' : 'fas fa-arrow-right-to-bracket'} /> {busy ? (creating ? 'Creating account…' : 'Signing in…') : (creating ? 'Create account' : 'Sign in')}</button>
          </form>
          <p className="switch-link">{creating ? 'Already have an account?' : "Don't have an account?"} <a href={creating ? '/login' : '/register'} onClick={(event) => { event.preventDefault(); navigate(creating ? '/login' : '/register'); }}>{creating ? 'Sign in' : 'Create one'}</a></p>
          {creating && <p className="terms">By creating an account you agree to our <a href="#terms">Terms</a> and <a href="#privacy">Privacy Policy</a>.</p>}
        </div>
      </main>
    </div>
  );
}

function Dashboard({
  user,
  lists,
  listDetails,
  totals,
  notice,
  busy,
  activeList,
  filter,
  setFilter,
  navigate,
  signOut,
  createList,
  renameList,
  deleteList,
  openList,
  addItemToList,
  updateItem,
  deleteItem,
}) {
  const displayName = user.display_name || user.username || user.email.split('@')[0];
  const [currentTime, setCurrentTime] = useState(() => new Date());
  useEffect(() => {
    const syncClock = () => setCurrentTime(new Date());
    const intervalId = window.setInterval(syncClock, 15_000);
    window.addEventListener('focus', syncClock);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncClock);
    };
  }, []);
  const hour = currentTime.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [readCounts, setReadCounts] = useState(null);
  const hasNotifications = totals.open > 0 || totals.done > 0;
  const hasUnreadNotifications = hasNotifications
    && (!readCounts || readCounts.open !== totals.open || readCounts.done !== totals.done);
  const notifications = lists
    .filter((list) => list.open_tasks > 0)
    .map((list) => ({
      id: list.id,
      message: `${list.open_tasks} open ${list.open_tasks === 1 ? 'task' : 'tasks'} in ${list.name}`,
    }));

  const toggleNotifications = () => {
    const opening = !notificationsOpen;
    setNotificationsOpen(opening);
    if (opening) setReadCounts({ open: totals.open, done: totals.done });
  };

  const openCreateDialog = () => {
    const name = window.prompt('Name your new list:');
    if (name) createList(name);
  };

  const editItem = async (item, listId) => {
    const text = window.prompt('Edit task:', item.text);
    if (text && text.trim()) updateItem(item, { text: text.trim() }, listId);
  };

  const detailItems = activeList?.items || [];
  const visibleItems = detailItems.filter((item) => filter === 'All'
    || (filter === 'Open' && !item.is_completed)
    || (filter === 'Done' && item.is_completed));

  return (
    <div className="dashboard-shell">
      <img className="bg-image" src={backgroundImage} alt="" aria-hidden="true" />
      <div className="app-layout">
        <aside className={mobileNavOpen ? 'sidebar mobile-open' : 'sidebar'}>
          <div className="sidebar-header">
            <a href="/dashboard" className="logo" onClick={(event) => { event.preventDefault(); navigate('/dashboard'); setMobileNavOpen(false); }}>
              <i className="fas fa-check-double" /> <span>TaskFlow</span>
            </a>
            <button
              type="button"
              className="mobile-nav-toggle"
              onClick={() => setMobileNavOpen((open) => !open)}
              aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileNavOpen}
            >
              <i className={mobileNavOpen ? 'fas fa-xmark' : 'fas fa-bars'} />
            </button>
          </div>
          <div className="nav-section-label">Workspace</div>
          <a href="/dashboard" className="nav-item active" onClick={(event) => { event.preventDefault(); navigate('/dashboard'); setMobileNavOpen(false); }}>
            <i className="fas fa-list-check" /> <span>My Lists</span>
          </a>
          <div className="nav-section-label">Account</div>
          <button type="button" className="nav-item" onClick={signOut}><i className="fas fa-arrow-right-from-bracket" /> <span>Log out</span></button>
          <div className="sidebar-footer">TaskFlow v1.0<br />Built for focus.</div>
        </aside>

        <main className="app-main">
          <div className="top-right-bar">
            <time className="system-clock" dateTime={currentTime.toISOString()} aria-label="Your local time">
              {currentTime.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
            </time>
            <div className="notification-wrap">
              <button
                type="button"
                className="btn-icon notification-button"
                title="Notifications"
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                aria-controls="notification-panel"
                onClick={toggleNotifications}
              >
                <i className="fas fa-bell" />
                {hasUnreadNotifications && <span className="notification-dot" />}
              </button>
              {notificationsOpen && (
                <section className="notification-panel" id="notification-panel" aria-live="polite">
                  <header className="notification-panel-header">
                    <h2>Notifications</h2>
                    <button type="button" onClick={() => setReadCounts({ open: totals.open, done: totals.done })}>Mark as read</button>
                  </header>
                  {notifications.length ? (
                    <ul>{notifications.map((notification) => <li key={notification.id}><i className="fas fa-circle-dot" />{notification.message}</li>)}</ul>
                  ) : (
                    <p className="notification-empty">You’re all caught up.</p>
                  )}
                  {totals.done > 0 && <p className="notification-completed">{totals.done} {totals.done === 1 ? 'task' : 'tasks'} completed across your lists.</p>}
                </section>
              )}
            </div>
            <div className="user-chip"><div className="avatar">{displayName[0]?.toUpperCase()}</div><span className="username">{displayName}</span></div>
          </div>
          <header className="app-header">
            <h1>{activeList ? activeList.name : `${greeting}, ${displayName}`}</h1>
            <p>{activeList ? `${activeList.open_tasks} open · ${activeList.completed_tasks} completed` : `You have ${totals.open} open tasks across ${lists.length} lists. Let's make progress.`}</p>
          </header>
          {notice && <p className="dashboard-notice" role="status">{notice}</p>}

          {activeList ? (
            <section className="page-panel">
              <div className="section-head">
                <button className="btn-icon" title="Back" aria-label="Back to dashboard" onClick={() => navigate('/dashboard')}><i className="fas fa-arrow-left" /></button>
                <div className="list-card-head-actions">
                  <button className="btn-icon" title="Rename" onClick={() => renameList(activeList)}><i className="fas fa-pen" /></button>
                  <button className="btn-icon" title="Delete" onClick={() => deleteList(activeList)}><i className="fas fa-trash" /></button>
                </div>
              </div>
              <div className="filter-bar" role="group" aria-label="Filter tasks">
                {['All', 'Open', 'Done'].map((value) => <button key={value} className={filter === value ? 'filter-chip active' : 'filter-chip'} onClick={() => setFilter(value)}>{value}</button>)}
              </div>
              <form className="add-task-row" onSubmit={(event) => addItemToList(event, activeList.id)}><input name="task" placeholder="Add a task…" aria-label="New task" /><button aria-label="Add task" disabled={busy}><i className="fas fa-plus" /></button></form>
              <div className="list-items detail-items">
                {visibleItems.map((item) => (
                  <div className="task-row" key={item.id}>
                    <button className={item.is_completed ? 'task-check done' : 'task-check'} aria-label={item.is_completed ? 'Mark task open' : 'Mark task done'} onClick={() => updateItem(item, { is_completed: !item.is_completed }, activeList.id)}>{item.is_completed && <i className="fas fa-check" />}</button>
                    <span className={item.is_completed ? 'task-text done' : 'task-text'}>{item.text}</span>
                    <div className="row-actions"><button title="Edit" onClick={() => editItem(item, activeList.id)}><i className="fas fa-pen" /></button><button title="Delete" onClick={() => deleteItem(item, activeList.id)}><i className="fas fa-trash-can" /></button></div>
                  </div>
                ))}
                {!visibleItems.length && <p className="empty-detail">No matching tasks.</p>}
              </div>
            </section>
          ) : (
            <>
              <section className="stats-row">
                <div className="stat-card"><div className="stat-icon"><i className="fas fa-list-check" /></div><div className="stat-info"><div className="num">{lists.length}</div><div className="label">Active lists</div></div></div>
                <div className="stat-card"><div className="stat-icon amber"><i className="fas fa-circle-dot" /></div><div className="stat-info"><div className="num">{totals.open}</div><div className="label">Open tasks</div></div></div>
                <div className="stat-card"><div className="stat-icon green"><i className="fas fa-circle-check" /></div><div className="stat-info"><div className="num">{totals.done}</div><div className="label">Completed</div></div></div>
                <div className="stat-card"><div className="stat-icon rose"><i className="fas fa-chart-simple" /></div><div className="stat-info"><div className="num">{totals.tasks ? Math.round((totals.done / totals.tasks) * 100) : 0}%</div><div className="label">Overall progress</div></div></div>
              </section>
              <div className="section-head"><h2>My Lists</h2><button className="btn-icon" title="New list" onClick={openCreateDialog} disabled={busy}><i className="fas fa-plus" /></button></div>
              <div className="lists-grid">
                {lists.map((list) => {
                  const detail = listDetails[list.id];
                  const items = detail?.items || [];
                  const percent = list.total_tasks ? Math.round((list.completed_tasks / list.total_tasks) * 100) : 0;
                  return (
                    <article className="list-card" key={list.id}>
                      <div className="list-card-head">
                        <button className="list-card-title" onClick={() => openList(list.id)}><i className="fas fa-rectangle-list" /> {list.name}</button>
                        <div className="actions"><button title="Rename" onClick={() => renameList(list)}><i className="fas fa-pen" /></button><button title="Delete" onClick={() => deleteList(list)}><i className="fas fa-trash" /></button></div>
                      </div>
                      <div className="progress-info"><span>{list.completed_tasks} of {list.total_tasks} done</span><span>{percent}%</span></div>
                      <div className="progress-bar"><div className="progress-fill" style={{ width: `${percent}%` }} /></div>
                      <div className="list-items">
                        {items.slice(0, 5).map((item) => (
                          <div className="task-row" key={item.id}>
                            <button className={item.is_completed ? 'task-check done' : 'task-check'} onClick={() => updateItem(item, { is_completed: !item.is_completed }, list.id)}>{item.is_completed && <i className="fas fa-check" />}</button>
                            <span className={item.is_completed ? 'task-text done' : 'task-text'}>{item.text}</span>
                            <div className="row-actions"><button title="Edit" onClick={() => editItem(item, list.id)}><i className="fas fa-pen" /></button><button title="Delete" onClick={() => deleteItem(item, list.id)}><i className="fas fa-trash-can" /></button></div>
                          </div>
                        ))}
                      </div>
                      <form className="add-task-row" onSubmit={(event) => addItemToList(event, list.id)}><input name="task" placeholder="Add a task…" aria-label={`Add task to ${list.name}`} /><button aria-label="Add task"><i className="fas fa-plus" /></button></form>
                    </article>
                  );
                })}
                <button className="list-card new-list-card" onClick={openCreateDialog} disabled={busy}><i className="fas fa-plus" /><span>Create a new list</span></button>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
