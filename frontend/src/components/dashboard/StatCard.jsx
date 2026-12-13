export default function StatCard({ label, value, icon, tone = '' }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${tone}`.trim()}>
        <i className={icon || 'fas fa-chart-simple'} aria-hidden="true" />
      </div>
      <div className="stat-info">
        <div className="num">{value}</div>
        <div className="label">{label}</div>
      </div>
    </article>
  );
}