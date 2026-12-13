export default function RecentActivity({ items = [] }) {
  return (
    <section className="page-panel" aria-labelledby="recent-activity-title">
      <div className="section-head"><h2 id="recent-activity-title">Recent activity</h2></div>
      {items.length ? (
        <ul className="activity-list" style={{ listStyle: 'none', padding: 0 }}>
          {items.map((item) => (
            <li key={item.id} className="profile-field">
              <i className={item.icon || 'fas fa-circle-check'} aria-hidden="true" />
              <span>{item.text}</span>
              {item.date && <time dateTime={item.date}>{new Date(item.date).toLocaleDateString()}</time>}
            </li>
          ))}
        </ul>
      ) : <p className="empty-detail">Your recent task activity will appear here.</p>}
    </section>
  );
}