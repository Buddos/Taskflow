export default function Loader({ label = 'Loading…', fullScreen = false }) {
  return (
    <div className={fullScreen ? 'loading-screen' : 'loader'} role="status" aria-live="polite">
      <span className="loader-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}