export default function TodoItem({ item, onToggle, onEdit, onDelete, disabled = false }) {
  return (
    <div className={`task-row ${item.is_completed ? 'completed' : ''}`.trim()}>
      <input
        type="checkbox"
        checked={Boolean(item.is_completed)}
        onChange={() => onToggle?.(item)}
        disabled={disabled}
        aria-label={item.is_completed ? 'Mark task open' : 'Mark task done'}
      />
      <span className="task-text">{item.text}</span>
      <div className="list-actions">
        <button className="text-button" type="button" onClick={() => onEdit?.(item)} disabled={disabled}>Edit</button>
        <button className="text-button danger-link" type="button" onClick={() => onDelete?.(item)} disabled={disabled}>Delete</button>
      </div>
    </div>
  );
}