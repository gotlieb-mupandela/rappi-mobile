import type { CreatorDashboard } from '@/src/lib/creator';
import { supabase } from '@/src/lib/supabase';

export async function fetchCreatorDashboard(): Promise<CreatorDashboard | null> {
  const { data, error } = await supabase.rpc('my_creator_dashboard');
  if (error) throw new Error("Can't load your creator link right now.");
  if (!data || typeof data !== 'object') return null;
  return data as unknown as CreatorDashboard;
}

export async function checkCreatorSlugAvailable(slug: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('creator_slug_available', { p_slug: slug });
  if (error) throw new Error("Couldn't check link availability.");
  return data === true;
}

export type ClaimResult =
  | { ok: true }
  | { ok: false; code: 'taken' | 'confirm_email' | 'exists' | 'failed' };

export async function claimCreatorLink(slug: string): Promise<ClaimResult> {
  const { error } = await supabase.rpc('claim_creator_link', { p_slug: slug });
  if (!error) return { ok: true };
  if (error.code === '23505') return { ok: false, code: 'taken' };
  if (error.code === '42501') return { ok: false, code: 'confirm_email' };
  if (error.code === 'P0002') return { ok: false, code: 'exists' };
  return { ok: false, code: 'failed' };
}

export type RenameResult =
  | { ok: true }
  | { ok: false; code: 'taken' | 'confirm_email' | 'missing' | 'failed' };

export async function renameCreatorLink(slug: string): Promise<RenameResult> {
  const { error } = await supabase.rpc('rename_my_creator_link', { p_slug: slug });
  if (!error) return { ok: true };
  if (error.code === '23505') return { ok: false, code: 'taken' };
  if (error.code === '42501') return { ok: false, code: 'confirm_email' };
  if (error.code === 'P0002') return { ok: false, code: 'missing' };
  return { ok: false, code: 'failed' };
}
