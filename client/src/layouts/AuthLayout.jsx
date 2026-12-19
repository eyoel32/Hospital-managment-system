import { Outlet } from 'react-router-dom';

export function AuthLayout() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-slate-900">Hospital Management System</h1>
          <p className="mt-1 text-sm text-slate-500">Staff Portal</p>
        </div>
        <Outlet />
      </div>
    </div>
  );
}
