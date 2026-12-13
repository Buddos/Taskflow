import TodoForm from './TodoForm.jsx';
import TodoItem from './TodoItem.jsx';

export default function TodoListCard({
  list,
  items = [],
  onOpen,
  onRename,
  onDelete,
  onAddTask,
  onToggleTask,
  onEditTask,
  onDeleteTask,
  disabled = false,
}) {
  const total = list.total_tasks ?? items.length;
  const completed = list.completed_tasks ?? items.filter((item) => item.is_completed).length;
  const progress = total ? Math.round((completed / total) * 100) : 0;
  return (
    <article className="list-card">
      <div className="list-card-head">
        <button className="list-card-title" type="button" onClick={() => onOpen?.(list)}>
          <i className="fas fa-rectangle-list" aria-hidden="true" /> {list.name}
        </button>
        <div className="actions">
          <button type="button" title={`Rename ${list.name}`} onClick={() => onRename?.(list)} disabled={disabled}>
            <i className="fas fa-pen" aria-hidden="true" />
          </button>
          <button type="button" title={`Delete ${list.name}`} onClick={() => onDelete?.(list)} disabled={disabled}>
            <i className="fas fa-trash" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="progress-info"><span>{completed} of {total} done</span><span>{progress}%</span></div>
      <div className="progress-bar" aria-label={`${progress}% complete`}>
        <div className="progress-fill" style={{ width: `${progress}%` }} />
      </div>
      <div className="list-items">
        {items.slice(0, 5).map((item) => (
          <TodoItem
            key={item.id}
            item={item}
            onToggle={onToggleTask}
            onEdit={onEditTask}
            onDelete={onDeleteTask}
            disabled={disabled}
          />
        ))}
      </div>
      {onAddTask && <TodoForm onAdd={(text) => onAddTask(list, text)} disabled={disabled} />}
    </article>
  );
}