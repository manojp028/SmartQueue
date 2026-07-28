import React from 'react';
import { Navbar } from '../common/Navbar';
import { NotificationToast } from '../common/NotificationToast';

export const MainLayout = ({ children }) => {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar />
      <main style={{ flex: 1, maxWidth: '1280px', width: '100%', margin: '0 auto', padding: '2rem 1.5rem' }}>
        {children}
      </main>
      <NotificationToast />
      <footer style={{ borderTop: '1px solid var(--border-color)', padding: '1.5rem', textAlign: 'center', fontSize: '0.825rem', color: 'var(--text-dim)' }}>
        SmartQueue Engine © {new Date().getFullYear()} — Production Digital Queue Management System
      </footer>
    </div>
  );
};
