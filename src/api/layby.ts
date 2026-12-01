import { ApiError, apiFetch, apiGetPdf } from '@/src/api/client';
import type { LaybyRow } from '@/src/lib/layby';
import { supabase } from '@/src/lib/supabase';

export type LaybyPayment = { id: string; created_at: string; kind: string; method: string; amount: number };
export type LaybyItem = { code: string; name: string; size: string; qty: number; unit_price: number };

const LOAD_ERROR = "Can't load your laybys";
const COLUMNS = 'id, order_id, status, total, paid, opened_at, final_due_at, last_payment_at, cancel_fee, refund_amount';

function row(l: LaybyRow): LaybyRow {
  return { ...l, total: Number(l.total), paid: Number(l.paid) };
}

/** RLS limits these to the signed-in customer's own laybys, as on the website. */
export async function fetchLaybys(): Promise<LaybyRow[]> {
  const { data, error } = await supabase.from('laybys').select(COLUMNS).order('opened_at', { ascending: false });
  if (error) throw new ApiError(LOAD_ERROR, 500);
  return ((data ?? []) as LaybyRow[]).map(row);
}

export async function fetchLayby(id: string): Promise<{ layby: LaybyRow; payments: LaybyPayment[]; items: LaybyItem[] } | null> {
  const { data, error } = await supabase.from('laybys').select(COLUMNS).eq('id', id.toUpperCase()).maybeSingle();
  if (error) throw new ApiError(LOAD_ERROR, 500);
  if (!data) return null;
  const layby = row(data as LaybyRow);
  const [payments, items] = await Promise.all([
    supabase.from('layby_payments').select('id, created_at, kind, method, amount').eq('layby_id', layby.id).order('created_at'),
    supabase.from('order_items').select('code, name, size, qty, unit_price').eq('order_id', layby.order_id),
  ]);
  return {
    layby,
    payments: ((payments.data ?? []) as LaybyPayment[]).map((p) => ({ ...p, amount: Number(p.amount) })),
    items: ((items.data ?? []) as LaybyItem[]).map((i) => ({ ...i, unit_price: Number(i.unit_price) })),
  };
}

export function payLayby(id: string, amount: number) {
  return apiFetch<{ paymentUrl: string; companyRef: string; amount: number }>(`/api/layby/${encodeURIComponent(id)}/pay`, {
    method: 'POST',
    auth: true,
    body: { amount },
    fallbackMessage: 'Could not start the payment.',
  });
}

export function downloadLaybyAgreement(id: string) {
  return apiGetPdf(`/api/layby/${encodeURIComponent(id)}/pdf`, "Couldn't download the agreement.");
}
