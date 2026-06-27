export function Card({ className = '', children, ...props }) {
  return (
    <section className={['app-card', className].filter(Boolean).join(' ')} {...props}>
      {children}
    </section>
  );
}

