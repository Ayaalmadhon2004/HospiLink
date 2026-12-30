import type { ReactNode } from 'react';
import { AuthShell } from './AuthShell';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** Shared shell for the public auth pages (forgot / reset password, verify email). */
export const AuthCard = ({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) => {
  useDocumentTitle(title);
  return (
  <AuthShell>
    <h1 className="lg:sr-only text-lg font-bold text-gray-900 mb-6">HospiLink</h1>
    <h2 className="text-2xl font-semibold text-gray-900 mb-1">{title}</h2>
    {subtitle && <p className="text-gray-500 text-sm mb-6">{subtitle}</p>}
    {children}
  </AuthShell>
  );
};

export const AuthMessage = ({ kind, children }: { kind: 'error' | 'success'; children: ReactNode }) => (
  <div
    role={kind === 'error' ? 'alert' : 'status'}
    className={
      kind === 'error'
        ? 'bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg mb-4'
        : 'bg-green-50 border border-green-200 text-green-700 text-sm px-4 py-3 rounded-lg mb-4'
    }
  >
    {children}
  </div>
);

export const authInputClass =
  'w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none';
export const authButtonClass =
  'w-full bg-teal-700 text-white py-2.5 rounded-lg hover:bg-teal-800 transition disabled:opacity-50 disabled:cursor-not-allowed font-medium';
