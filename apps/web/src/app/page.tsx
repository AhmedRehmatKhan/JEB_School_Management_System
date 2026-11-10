import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/lib/env';

export default async function HomePage() {
  const hasServiceKey = Boolean(
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  const missingVariables = [
    !SUPABASE_URL && 'NEXT_PUBLIC_SUPABASE_URL',
    !SUPABASE_PUBLISHABLE_KEY && 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    !hasServiceKey && 'SUPABASE_SECRET_KEY',
  ].filter((name): name is string => Boolean(name));

  if (missingVariables.length > 0) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper-100 px-5 py-12">
        <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-7 shadow-lift sm:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brass-600">
            JEB OS setup
          </p>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-slate-900">
            Deployment needs Supabase settings
          </h1>
          <p className="mt-4 text-sm leading-6 text-slate-600">
            The site is running, but it cannot connect to Supabase yet. Add these variables in
            Vercel under <strong>Project Settings → Environment Variables</strong>, then redeploy.
          </p>
          <ul className="mt-5 space-y-2 rounded-xl bg-paper-50 p-4 font-mono text-sm text-slate-800">
            {missingVariables.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
          <p className="mt-5 text-sm leading-6 text-slate-500">
            Copy the project URL and publishable key from Supabase Project Settings → API Keys. Keep{' '}
            <code className="font-semibold text-slate-700">SUPABASE_SECRET_KEY</code> server-only;
            never add the <code className="font-semibold text-slate-700">NEXT_PUBLIC_</code> prefix
            to it.
          </p>
        </section>
      </main>
    );
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (data?.claims) {
    redirect('/dashboard');
  }

  redirect('/login');
}
