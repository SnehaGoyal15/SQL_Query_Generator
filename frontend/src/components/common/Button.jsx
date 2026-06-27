export function Button({ variant = 'primary', className = '', children, ...props }) {
  const classes = ['app-button', variant, className].filter(Boolean).join(' ');
  return (
    <button className={classes} {...props}>
      {children}
    </button>
  );
}

