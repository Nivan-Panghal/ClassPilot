'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { signOut } from '@/app/auth-actions';

export function SignOutButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <button type="button" className="btn secondary" disabled={pending} onClick={() => start(async () => {
    await signOut();
    router.replace('/login');
    router.refresh();
  })}>{pending ? 'Signing out…' : 'Sign out'}</button>;
}
