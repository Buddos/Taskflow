import { useState } from 'react';

export default function TodoForm({ onAdd, disabled = false, placeholder = 'Add a task…' }) {
  const [text, setText] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    const value = text.trim();
    if (!value || disabled) return;
    await onAdd?.(value);
    setText('');
  };

  return (
    <form className="add-task-row" onSubmit={submit}>
      <input
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={placeholder}
        aria-label="New task"
        maxLength={500}
        required
      />
      <button type="submit" aria-label="Add task" disabled={disabled || !text.trim()}>
        <i className="fas fa-plus" aria-hidden="true" />
      </button>
    </form>
  );
}