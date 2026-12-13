export default function PublicLayout({ children, navigate }) {
  const follow = (path) => (event) => {
    event.preventDefault();
    navigate(path);
  };

  return (
    <div className="landing-shell public-shell">
      <img className="bg-image" src="/taskflow.jpeg" alt="" aria-hidden="true" />
      <div className="overlay" />
      <header className="topbar">
        <a href="/" className="logo" onClick={follow('/')}>
          <i className="fas fa-check-double" aria-hidden="true" /> TaskFlow
        </a>
        <nav aria-label="Main navigation">
          <a href="/" onClick={follow('/')}>Home</a>
          <a href="/about" onClick={follow('/about')}>About</a>
          <a href="/contact" onClick={follow('/contact')}>Contact</a>
        </nav>
      </header>
      <main className="public-page-main">{children}</main>
      <footer>
        <div>© 2026 TaskFlow. Built for focus.</div>
        <div className="footer-links">
          <a href="/about" onClick={follow('/about')}>About</a>
          <a href="/contact" onClick={follow('/contact')}>Contact</a>
        </div>
      </footer>
    </div>
  );
}
