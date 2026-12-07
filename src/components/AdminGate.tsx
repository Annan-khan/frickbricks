'use client';

import React, { useEffect, useState } from 'react';
import AdminLoginForm from './AdminLoginForm';
import AdminDashboard from './AdminDashboard';

export default function AdminGate() {
  const [unlocked, setUnlocked] = useState(false);

  // Clear any prior admin cookie on every fresh visit or reload of /admin
  useEffect(() => {
    fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
  }, []);

  if (!unlocked) {
    return <AdminLoginForm onSuccess={() => setUnlocked(true)} />;
  }

  return <AdminDashboard onLock={() => setUnlocked(false)} />;
}
