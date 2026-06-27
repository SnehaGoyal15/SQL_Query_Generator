import React from 'react';

const ROLE_COLORS = {
  GUEST: 'bg-gray-100 text-gray-600',
  USER: 'bg-blue-100 text-blue-700',
  STUDENT: 'bg-green-100 text-green-700',
  EMPLOYEE: 'bg-purple-100 text-purple-700',
  MANAGER: 'bg-yellow-100 text-yellow-700',
  ADMIN: 'bg-red-100 text-red-700',
  SUPER_ADMIN: 'bg-pink-100 text-pink-700'
};

const ROLE_LABELS = {
  GUEST: 'Guest',
  USER: 'User',
  STUDENT: 'Student',
  EMPLOYEE: 'Employee',
  MANAGER: 'Manager',
  ADMIN: 'Admin',
  SUPER_ADMIN: 'Super Admin'
};

export function RoleBadge({ role, className = '', showLabel = true }) {
  const normalizedRole = String(role || 'GUEST').toUpperCase();
  const colorClass = ROLE_COLORS[normalizedRole] || ROLE_COLORS.GUEST;
  const label = ROLE_LABELS[normalizedRole] || normalizedRole;

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${colorClass} ${className}`}>
      {showLabel ? label : normalizedRole}
    </span>
  );
}