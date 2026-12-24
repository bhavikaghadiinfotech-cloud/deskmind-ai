'use client';
import { createBrowserClient } from '@supabase/ssr';
export function browserDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Supabase is not configured yet. You can explore the demo instead.');
  return createBrowserClient(url, key);
}
