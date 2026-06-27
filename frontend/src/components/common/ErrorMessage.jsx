export function ErrorMessage({ message }) {
  if (!message) {
    return null;
  }

  return (
    <div className="app-card" style={{ borderColor: 'rgba(180, 83, 9, 0.35)', background: 'rgba(255, 247, 237, 0.88)' }}>
      <strong>Something needs attention</strong>
      <p className="muted">{message}</p>
    </div>
  );
}

