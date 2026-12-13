import PublicLayout from '../components/layout/PublicLayout.jsx';

const contactEmail = 'taskflow@gmail.com';

export default function Contact({ navigate }) {
  const submit = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') || '').trim();
    const email = String(form.get('email') || '').trim();
    const message = String(form.get('message') || '').trim();
    const subject = `TaskFlow message from ${name}`;
    const body = `From: ${name}\nEmail: ${email}\n\n${message}`;
    window.location.href = `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <PublicLayout navigate={navigate}>
      <article className="public-card contact-card">
        <p className="public-eyebrow">Contact</p>
        <h1>We’d be glad to hear from you.</h1>
        <p className="public-lead">
          Have a question or feedback about TaskFlow? Send us a note and we’ll
          get back to you.
        </p>
        <a className="contact-email" href={`mailto:${contactEmail}`}>
          <i className="fas fa-envelope" aria-hidden="true" /> {contactEmail}
        </a>
        <form className="contact-form" onSubmit={submit}>
          <div className="contact-form-row">
            <div className="form-group">
              <label htmlFor="contact-name">Your name</label>
              <input id="contact-name" name="name" autoComplete="name" maxLength={150} required />
            </div>
            <div className="form-group">
              <label htmlFor="contact-email">Your email</label>
              <input id="contact-email" name="email" type="email" autoComplete="email" maxLength={254} required />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="contact-message">Message</label>
            <textarea id="contact-message" name="message" rows="6" maxLength={5000} required />
          </div>
          <button className="btn btn-primary" type="submit">
            <i className="fas fa-paper-plane" aria-hidden="true" /> Open email draft
          </button>
          <p className="contact-note">This opens your default email application; your message is not sent or stored by the website.</p>
        </form>
      </article>
    </PublicLayout>
  );
}
