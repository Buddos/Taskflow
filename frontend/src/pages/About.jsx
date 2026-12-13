import PublicLayout from '../components/layout/PublicLayout.jsx';

export default function About({ navigate }) {
  return (
    <PublicLayout navigate={navigate}>
      <article className="public-card">
        <p className="public-eyebrow">About TaskFlow</p>
        <h1>Make room for focused work.</h1>
        <p className="public-lead">
          TaskFlow is a calm, straightforward place to organise the things you
          want to get done. Keep work in lists, focus on one task at a time, and
          see your progress as you go.
        </p>
        <div className="public-values">
          <section>
            <i className="fas fa-layer-group" aria-hidden="true" />
            <h2>Organised around you</h2>
            <p>Create separate lists for projects, plans, and everyday tasks.</p>
          </section>
          <section>
            <i className="fas fa-chart-line" aria-hidden="true" />
            <h2>Progress at a glance</h2>
            <p>Track open and completed tasks without losing sight of the whole.</p>
          </section>
          <section>
            <i className="fas fa-lock" aria-hidden="true" />
            <h2>Your account, your lists</h2>
            <p>Your lists are associated with your account and kept separate from other users.</p>
          </section>
        </div>
        <a
          className="btn btn-primary"
          href="/register"
          onClick={(event) => {
            event.preventDefault();
            navigate('/register');
          }}
        >
          <i className="fas fa-user-plus" aria-hidden="true" /> Get started
        </a>
      </article>
    </PublicLayout>
  );
}
