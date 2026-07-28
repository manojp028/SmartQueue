import React, { useEffect, useState } from 'react';
import { useSocket } from '../../hooks/useSocket';
import { Bell, X } from 'lucide-react';

export const NotificationToast = () => {
  const { lastNotification } = useSocket();
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (lastNotification) {
      setToast(lastNotification);
      const timer = setTimeout(() => {
        setToast(null);
      }, 6000);
      return () => clearTimeout(timer);
    }
  }, [lastNotification]);

  if (!toast) return null;

  return (
    <div
      className="glass-card animate-float"
      style={{
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        zIndex: 1000,
        maxWidth: '380px',
        padding: '1rem 1.25rem',
        borderLeft: '4px solid var(--primary)',
        boxShadow: '0 12px 35px rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '0.75rem'
      }}
    >
      <div style={{ padding: '0.4rem', borderRadius: '8px', background: 'var(--primary-glow)', color: 'var(--primary)' }}>
        <Bell size={20} />
      </div>
      <div style={{ flex: 1 }}>
        <h4 style={{ fontSize: '0.925rem', fontWeight: 700, marginBottom: '0.2rem', color: 'var(--text-main)' }}>
          {toast.title || 'Queue Update'}
        </h4>
        <p style={{ fontSize: '0.825rem', color: 'var(--text-muted)' }}>
          {toast.message}
        </p>
      </div>
      <button
        onClick={() => setToast(null)}
        style={{ background: 'none', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', padding: '0.2rem' }}
      >
        <X size={16} />
      </button>
    </div>
  );
};
