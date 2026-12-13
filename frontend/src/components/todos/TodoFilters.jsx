const filters = ['All', 'Open', 'Done'];

export default function TodoFilters({ value = 'All', onChange }) {
  return (
    <div className="task-filters" role="group" aria-label="Filter tasks">
      {filters.map((filter) => (
        <button
          className={`filter-button ${value === filter ? 'active' : ''}`.trim()}
          type="button"
          key={filter}
          aria-pressed={value === filter}
          onClick={() => onChange?.(filter)}
        >
          {filter}
        </button>
      ))}
    </div>
  );
}