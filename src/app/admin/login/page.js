'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Lock, ShieldAlert } from 'lucide-react';
import VedhaLogo from '@/components/shared/VedhaLogo';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { setLocalDevAdminActive } from '@/lib/inventory/service';

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlError = searchParams.get('error');
  const redirectTarget = searchParams.get('redirect') || '/admin';

  const supabaseReady = isSupabaseConfigured();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(
    urlError === 'unauthorized'
      ? 'This account is not listed in public.admin_users. Contact an existing administrator.'
      : ''
  );

  const handleSupabaseLogin = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        throw new Error('Supabase client is not configured.');
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        throw new Error(error.message || 'Authentication failed.');
      }

      const userId = data?.user?.id;
      if (!userId) {
        throw new Error('Unable to verify user session.');
      }

      const { data: adminRecord, error: adminErr } = await supabase
        .from('admin_users')
        .select('user_id')
        .eq('user_id', userId)
        .maybeSingle();

      if (adminErr || !adminRecord) {
        await supabase.auth.signOut();
        throw new Error('Access denied: account is not authorized as a VEDHA JEWELZ administrator.');
      }

      router.push(redirectTarget.startsWith('/admin') ? redirectTarget : '/admin');
      router.refresh();
    } catch (err) {
      setErrorMessage(err?.message || 'Sign-in failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEnterLocalDevSandbox = () => {
    if (supabaseReady) return;
    setLocalDevAdminActive(true);
    router.push('/admin');
  };

  return (
    <div className="min-h-dvh bg-[#12050D] text-[#F5EFE6] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.16em] uppercase text-[#F5EFE6]/75 hover:text-[#C9A227]"
          >
            <ArrowLeft className="h-4 w-4 text-[#C9A227]" aria-hidden="true" />
            Return to Catalogue
          </Link>
        </div>

        <div className="bg-[#F5EFE6] text-[#210817] border border-[#C9A227] p-6 sm:p-8 shadow-2xl">
          <div className="flex flex-col items-center text-center border-b border-[#DFD5C5] pb-6 mb-6">
            <VedhaLogo size="md" className="border-none bg-transparent px-0 py-0" />
            <p className="mt-4 text-[11px] font-semibold tracking-[0.22em] uppercase text-[#C9A227]">
              INVENTORY MANAGEMENT
            </p>
            <h1 className="font-serif-display text-2xl sm:text-3xl font-medium text-[#210817] mt-1">
              Authorized Staff Access
            </h1>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mb-5 bg-[#210817] text-[#F5EFE6] border border-[#C9A227] p-3.5 text-xs flex items-start gap-2.5"
            >
              <ShieldAlert className="h-4 w-4 text-[#C9A227] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {supabaseReady ? (
            <form onSubmit={handleSupabaseLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-semibold tracking-[0.14em] uppercase text-[#210817]/75 mb-1.5"
                >
                  Admin Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@vedhajewelz.com"
                  className="h-12 w-full bg-[#FAF6F0] border border-[#210817]/25 px-3.5 text-sm text-[#210817] focus:border-[#C9A227] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-semibold tracking-[0.14em] uppercase text-[#210817]/75 mb-1.5"
                >
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 w-full bg-[#FAF6F0] border border-[#210817]/25 px-3.5 text-sm text-[#210817] focus:border-[#C9A227] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[48px] bg-[#210817] text-[#F5EFE6] border border-[#C9A227] text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#471E37] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="h-4 w-4 text-[#C9A227]" aria-hidden="true" />
                {isSubmitting ? 'Verifying Session...' : 'Sign In to Admin Portal'}
              </button>
            </form>
          ) : (
            <div className="space-y-4 text-sm text-[#210817]/85">
              <div className="bg-[#FAF6F0] border border-[#C9A227]/60 p-4 text-xs space-y-2">
                <p className="font-bold uppercase tracking-[0.14em] text-[#210817]">
                  Supabase Not Configured Yet
                </p>
                <p>
                  To enable live authentication and shared inventory storage:
                </p>
                <ol className="list-decimal pl-4 space-y-1">
                  <li>
                    Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
                    <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in <code>.env.local</code>.
                  </li>
                  <li>
                    Execute <code>supabase/migrations/001_initial_schema.sql</code> in Supabase SQL Editor.
                  </li>
                  <li>
                    Create an Auth user and insert their UUID into <code>public.admin_users</code>.
                  </li>
                </ol>
              </div>

              <button
                type="button"
                onClick={handleEnterLocalDevSandbox}
                className="w-full min-h-[48px] bg-[#210817] text-[#F5EFE6] border border-[#C9A227] text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#471E37] transition-colors cursor-pointer"
              >
                Open Temporary Local Dev Sandbox
              </button>
              <p className="text-[11px] text-center text-[#210817]/60">
                Local dev sandbox stores test records in this browser only and disables automatically once Supabase credentials are configured.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#12050D] text-[#F5EFE6] flex items-center justify-center text-sm">
          Loading Admin Portal...
        </div>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}
