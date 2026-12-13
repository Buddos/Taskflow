import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';
import TodoFilters from '../components/todos/TodoFilters.jsx';
import TodoForm from '../components/todos/TodoForm.jsx';
import TodoItem from '../components/todos/TodoItem.jsx';
import Loader from '../components/common/Loader.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { listService } from '../services/listService.js';
import { todoService } from '../services/todoService.js';

export default function TodoDetail({ listId, onNavigate }) {
  const { user, signOut } = useAuth();
  const [list, setList] = useState(null);
  const [filter, setFilter] = useState('All');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try {
      setError('');
      setList(await listService.get(listId));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [listId]);
  useEffect(() => { refresh(); }, [refresh]);

  const mutate = async (operation) => {
    try {
      setError('');
      await operation();
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };
  const visibleItems = (list?.items || []).filter((item) => (
    filter === 'All' || (filter === 'Open' && !item.is_completed) || (filter === 'Done' && item.is_completed)
  ));

  if (loading) return <Loader fullScreen label="Loading tasks…" />;
  return (
    <DashboardLayout user={user} activePath="/dashboard" onLogout={signOut}>
      <header className="app-header">
        <button className="text-button" type="button" onClick={() => onNavigate?.('/dashboard')}>← My lists</button>
        <h1>{list?.name || 'Task list'}</h1>
        <p>{list?.open_tasks || 0} open · {list?.completed_tasks || 0} completed</p>
      </header>
      {error && <p className="msg show error" role="alert">{error}</p>}
      {list && (
        <section className="page-panel">
          <TodoFilters value={filter} onChange={setFilter} />
          <TodoForm onAdd={(text) => mutate(() => todoService.create(list.id, text))} />
          <div className="task-list">
            {visibleItems.map((item) => (
              <TodoItem
                key={item.id}
                item={item}
                onToggle={() => mutate(() => todoService.update(item.id, { is_completed: !item.is_completed }))}
                onEdit={() => {
                  const text = window.prompt('Edit task:', item.text);
                  if (text?.trim()) mutate(() => todoService.update(item.id, { text: text.trim() }));
                }}
                onDelete={() => {
                  if (window.confirm(`Delete "${item.text}"?`)) mutate(() => todoService.remove(item.id));
                }}
              />
            ))}
            {!visibleItems.length && <p className="empty-detail">No matching tasks.</p>}
          </div>
        </section>
      )}
    </DashboardLayout>
  );
}