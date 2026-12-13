import { useCallback, useEffect, useMemo, useState } from 'react';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';
import RecentActivity from '../components/dashboard/RecentActivity.jsx';
import StatCard from '../components/dashboard/StatCard.jsx';
import TodoListCard from '../components/todos/TodoListCard.jsx';
import TodoListForm from '../components/todos/TodoListForm.jsx';
import Loader from '../components/common/Loader.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { listService } from '../services/listService.js';

export default function Dashboard({ onNavigate }) {
  const { user, signOut } = useAuth();
  const [lists, setLists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    setError('');
    try {
      setLists(await listService.getAll());
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const totals = useMemo(() => lists.reduce((result, list) => ({
    open: result.open + list.open_tasks,
    done: result.done + list.completed_tasks,
    tasks: result.tasks + list.total_tasks,
  }), { open: 0, done: 0, tasks: 0 }), [lists]);

  const createList = async (name) => {
    try {
      await listService.create(name);
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const deleteList = async (list) => {
    if (!window.confirm(`Delete "${list.name}" and all its tasks?`)) return;
    try {
      await listService.remove(list.id);
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  if (loading) return <Loader fullScreen label="Loading your lists…" />;
  return (
    <DashboardLayout user={user} onLogout={signOut}>
      <header className="app-header"><h1>My workspace</h1><p>Keep your tasks organised and moving forward.</p></header>
      {error && <p className="msg show error" role="alert">{error}</p>}
      <section className="stats-row" aria-label="Task summary">
        <StatCard label="Active lists" value={lists.length} icon="fas fa-list-check" />
        <StatCard label="Open tasks" value={totals.open} icon="fas fa-circle-dot" tone="amber" />
        <StatCard label="Completed" value={totals.done} icon="fas fa-circle-check" tone="green" />
        <StatCard label="Overall progress" value={`${totals.tasks ? Math.round((totals.done / totals.tasks) * 100) : 0}%`} icon="fas fa-chart-simple" tone="rose" />
      </section>
      <section>
        <div className="section-head"><h2>My Lists</h2></div>
        <TodoListForm onCreate={createList} />
        <div className="lists-grid">
          {lists.map((list) => (
            <TodoListCard
              key={list.id}
              list={list}
              onOpen={(selected) => onNavigate?.(`/dashboard/lists/${selected.id}`)}
              onDelete={deleteList}
            />
          ))}
        </div>
      </section>
      <RecentActivity items={[]} />
    </DashboardLayout>
  );
}