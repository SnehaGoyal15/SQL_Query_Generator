import React from 'react';

const ALL_ROLES = [
  { value: 'USER', label: 'User' },
  { value: 'STUDENT', label: 'Student' },
  { value: 'EMPLOYEE', label: 'Employee' },
  { value: 'MANAGER', label: 'Manager' },
  { value: 'ADMIN', label: 'Admin' },
  { value: 'SUPER_ADMIN', label: 'Super Admin' }
];

const REGISTRATION_ROLES = [
  { value: 'USER', label: 'User' },
  { value: 'ADMIN', label: 'Admin' }
];

export function RoleSelector({ 
  value, 
  onChange, 
  mode = 'admin', // 'admin' or 'registration'
  className = '',
  disabled = false,
  label = 'Role'
}) {
  const roles = mode === 'registration' ? REGISTRATION_ROLES : ALL_ROLES;

  return (
    <div className="stack">
      {label ? <span className="badge">{label}</span> : null}
      <select
        className={`app-select ${className}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      >
        {roles.map((role) => (
          <option key={role.value} value={role.value}>
            {role.label}
          </option>
        ))}
      </select>
      {mode === 'registration' ? (
        <small className="muted">
          Choose User for standard access or Admin for elevated privileges.
        </small>
      ) : null}
    </div>
  );
}