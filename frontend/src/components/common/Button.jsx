export default function Button({
  children,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  const classes = ['btn', `btn-${variant}`, className].filter(Boolean).join(' ');
  return (
    <button className={classes} type={type} disabled={disabled || loading} {...props}>
      {icon && <i className={icon} aria-hidden="true" />}
      {loading ? 'Please wait…' : children}
    </button>
  );
}