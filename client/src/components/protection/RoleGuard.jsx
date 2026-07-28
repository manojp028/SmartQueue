import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export const RoleGuard = ({ allowedRoles = [], children }) => {
  const { user } = useAuth();

  if (!user || !allowedRoles.includes(user.role)) {
    return (
      <div style={{ padding: '3rem 1.5rem', textAlign: 'center', maxWidth: '600px', margin: '4rem auto' }} className="glass-card">
        <h2 style={{ color: 'var(--danger)', marginBottom: '1rem' }}>403 - Forbidden Access</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
          Your account role (<strong style={{ textTransform: 'capitalize', color: 'var(--text-main)' }}>{user?.role || 'Guest'}</strong>) does not have authorization to access this dashboard.
        </p>
        <a href="/" className="btn btn-primary">Return to Home</a>
      </div>
    );
  }

  return children;
};
