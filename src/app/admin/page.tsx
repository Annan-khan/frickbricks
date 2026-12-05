import React, { Suspense } from 'react';
import { isAdminAuthenticated } from '@/lib/admin-auth';
import AdminDashboard from '@/components/AdminDashboard';
import AdminLoginForm from '@/components/AdminLoginForm';

async function AdminGate() {
  const authed = await isAdminAuthenticated();
  return authed ? <AdminDashboard /> : <AdminLoginForm />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-16 flex items-center justify-center bg-white">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#d91e18]"></div>
        </div>
      }
    >
      <AdminGate />
    </Suspense>
  );
}
