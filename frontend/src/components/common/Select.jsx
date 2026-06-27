export function Select({ label, hint, className = '', children, ...props }) {
  return (
    <label className="stack">
      {label ? <span className="badge">{label}</span> : null}
      <select className={['app-select', className].filter(Boolean).join(' ')} {...props}>
        {children}
      </select>
      {hint ? <small className="muted">{hint}</small> : null}
    </label>
  );
}

