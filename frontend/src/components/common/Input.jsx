export function Input({ label, hint, className = '', ...props }) {
  return (
    <label className="stack">
      {label ? <span className="badge">{label}</span> : null}
      <input className={['app-input', className].filter(Boolean).join(' ')} {...props} />
      {hint ? <small className="muted">{hint}</small> : null}
    </label>
  );
}

