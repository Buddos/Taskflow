export default function Input({ id, label, icon, error, className = '', ...props }) {
  const inputId = id || props.name;
  return (
    <div className={`form-group ${className}`.trim()}>
      {label && <label htmlFor={inputId}>{label}</label>}
      <div className="input-wrap">
        {icon && <i className={`${icon} field-icon`} aria-hidden="true" />}
        <input
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          {...props}
        />
      </div>
      {error && <p className="field-error show" id={`${inputId}-error`} role="alert">{error}</p>}
    </div>
  );
}