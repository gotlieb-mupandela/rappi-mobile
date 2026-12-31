import { apiFetch } from '@/src/api/client';

export type StockNotifyResult = {
  ok: true;
  email: string;
  alreadySubscribed?: boolean;
  confirmationSent?: boolean;
};

export async function subscribeStockNotification(body: {
  email?: string;
  productCode: string;
  productName: string;
  size?: string;
}): Promise<StockNotifyResult> {
  return apiFetch<StockNotifyResult>('/api/stock-notifications', {
    method: 'POST',
    auth: 'optional',
    body,
    cache: 'no-store',
    fallbackMessage: "Couldn't save your alert. Try again.",
  });
}
