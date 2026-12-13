import { useState } from 'react';

export default function TodoListForm({ onCreate, disabled = false }) {
  const [name, setName] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    const value = name.trim();
    if (!value || disabled) return;
    await onCreate?.(value);
    setName('');
  };

  return (
    <form className="todo-list-form" onSubmit={submit}>
      <label className="sr-only" htmlFor="new-list-name">List name</label>
      <input
        id="new-list-name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="Name your new list"
        maxLength={160}
        required
      />
      <button className="btn btn-primary" type="submit" disabled={disabled || !name.trim()}>Create list</button>
    </form>
  );
}