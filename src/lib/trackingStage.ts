export type TrackingEvent = {
  at: string;
  description: string;
  location?: string;
};

export type LiveTracking = {
  status: 'pre-transit' | 'transit' | 'delivered' | 'failure' | 'unknown';
  description: string;
  eta?: string;
  destination?: string;
  events: TrackingEvent[];
};

export type OrderTrackingResponse = {
  id: string;
  status: string;
  createdAt: string;
  dueAt: string | null;
  pickup: boolean;
  courier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  live: LiveTracking | null;
};

/** Maps order + live DHL status into 1..4 progress segments (Ordered, Shipped, In Transit, Delivered). */
export function trackingStage(status: string | null | undefined, live: LiveTracking | null | undefined): number {
  const s = (status ?? '').toLowerCase();
  if (s === 'delivered' || live?.status === 'delivered') return 4;
  if (live?.status === 'transit') return 3;
  if (s === 'shipped' || live?.status === 'pre-transit') return 2;
  return 1;
}
