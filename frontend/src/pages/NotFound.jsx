export default function NotFound() {
  return (
    <main className="loading-screen">
      <section className="page-panel" style={{ textAlign: 'center' }}>
        <h1>Page not found</h1>
        <p className="sub">The page you’re looking for doesn’t exist.</p>
        <a className="btn btn-primary" href="/">Back to TaskFlow</a>
      </section>
    </main>
  );
}