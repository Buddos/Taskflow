import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';
import TodoListCard from '../components/todos/TodoListCard.jsx';
import TodoListForm from '../components/todos/TodoListForm.jsx';
import Loader from '../components/common/Loader.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { listService } from '../services/listService.js';

export default function TodoLists({ onNavigate }) {
  const { user, signOut } = useAuth();
  const [lists, setLists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try {
      setError('');
      setLists(await listService.getAll());
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const createList = async (name) => {
    try {
      await listService.create(name);
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };
  const renameList = async (list) => {
    const name = window.prompt('Rename this list:', list.name);
    if (!name?.trim()) return;
    try {
      await listService.rename(list.id, name.trim());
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
    <DashboardLayout user={user} activePath="/dashboard/lists" onLogout={signOut}>
      <header className="app-header"><h1>My Lists</h1><p>Organise tasks into focused lists.</p></header>
      {error && <p className="msg show error" role="alert">{error}</p>}
      <TodoListForm onCreate={createList} />
      <div className="lists-grid">
        {lists.map((list) => (
          <TodoListCard
            key={list.id}
            list={list}
            onOpen={(selected) => onNavigate?.(`/dashboard/lists/${selected.id}`)}
            onRename={renameList}
            onDelete={deleteList}
          />
        ))}
        {!lists.length && <p className="empty-detail">No lists yet. Create one to get started.</p>}
      </div>
    </DashboardLayout>
  );
}