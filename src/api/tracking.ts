import { apiFetch } from '@/src/api/client';
import type { OrderTrackingResponse } from '@/src/lib/trackingStage';

export { trackingStage, type LiveTracking, type OrderTrackingResponse, type TrackingEvent } from '@/src/lib/trackingStage';

export async function fetchOrderTracking(orderId: string, email: string): Promise<OrderTrackingResponse> {
  return apiFetch<OrderTrackingResponse>('/api/track', {
    method: 'POST',
    body: { orderId: orderId.trim(), email: email.trim() },
    cache: 'no-store',
    fallbackMessage: "Couldn't load tracking right now.",
  });
}
