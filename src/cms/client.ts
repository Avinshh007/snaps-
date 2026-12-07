import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
const ready = Boolean(url && key);
export const supabase = ready ? createClient(url!, key!, {
  auth: { flowType: 'pkce' },
}) : null;

// The public site must never read with a staff JWT, even in the same browser.
export const publicSupabase = ready ? createClient(url!, key!, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'snap-stories-public' },
}) : null;

export function mediaUrl(id: string, variant: 'play' | 'original' | 'thumbnail' = 'play') {
  return '/.netlify/functions/media-delivery?' + new URLSearchParams({ id, variant: variant === 'play' ? 'original' : variant });
}
