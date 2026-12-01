import { ApiError, apiFetch, apiPost, NETWORK_MESSAGE } from '@/src/api/client';
import { priceLines } from '@/src/lib/storefrontDoc';

export type QuoteLine = { code: string; size: string; qty: number };

export type QuoteRef = { id: string; token: string };

const QUOTATION_FALLBACK = 'Could not create the quotation.';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isQuotationEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

function requestBody(
  lines: QuoteLine[],
  delivery: 'email' | 'download',
  quote: QuoteRef | null,
  email?: string,
) {
  return {
    lines: priceLines(lines),
    delivery,
    ...(delivery === 'email' && email ? { email } : {}),
    ...(quote ? { quoteId: quote.id, token: quote.token } : {}),
  };
}

function attachQuote(error: ApiError, json: { code?: unknown; id?: unknown; token?: unknown }) {
  if (typeof json.code === 'string') error.code = json.code;
  if (typeof json.id === 'string') error.quoteId = json.id;
  if (typeof json.token === 'string') error.quoteToken = json.token;
  return error;
}

export function quoteRefFromError(error: unknown): QuoteRef | null {
  if (!(error instanceof ApiError) || !error.quoteId || !error.quoteToken) return null;
  return { id: error.quoteId, token: error.quoteToken };
}

function looksLikeHtml(text: string): boolean {
  const start = text.trimStart().slice(0, 32).toLowerCase();
  return start.startsWith('<!doctype') || start.startsWith('<html');
}

function filenameFromDisposition(header: string | null): string {
  const match = header?.match(/filename="([^"]+)"/);
  const name = (match?.[1] ?? 'quotation.pdf').replace(/[/\\]/g, '');
  return name || 'quotation.pdf';
}

export async function emailBagQuotation(input: {
  lines: QuoteLine[];
  email: string;
  quote: QuoteRef | null;
}): Promise<QuoteRef> {
  const json = await apiFetch<{ id?: string; token?: string }>('/api/cart/quotation', {
    method: 'POST',
    body: requestBody(input.lines, 'email', input.quote, input.email.trim().toLowerCase()),
    cache: 'no-store',
    fallbackMessage: QUOTATION_FALLBACK,
  });
  if (!json.id || !json.token) throw new ApiError(QUOTATION_FALLBACK, 502);
  return { id: json.id, token: json.token };
}

export async function downloadBagQuotation(input: {
  lines: QuoteLine[];
  quote: QuoteRef | null;
}): Promise<{ bytes: Uint8Array; filename: string; quote: QuoteRef | null }> {
  let response: Response;
  try {
    response = await apiPost(
      '/api/cart/quotation',
      requestBody(input.lines, 'download', input.quote),
      'application/pdf, application/json',
    );
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(NETWORK_MESSAGE, 0);
  }

  const type = response.headers.get('content-type') ?? '';
  if (type.includes('text/html')) {
    throw new ApiError(QUOTATION_FALLBACK, response.status === 200 ? 502 : response.status || 502, response.status === 404);
  }
  if (response.ok && type.includes('application/pdf')) {
    const id = response.headers.get('x-quote-id');
    const token = response.headers.get('x-quote-token');
    return {
      bytes: new Uint8Array(await response.arrayBuffer()),
      filename: filenameFromDisposition(response.headers.get('content-disposition')),
      quote: id && token ? { id, token } : null,
    };
  }

  const text = await response.text();
  if (looksLikeHtml(text)) {
    throw new ApiError(QUOTATION_FALLBACK, response.status === 200 ? 502 : response.status || 502, true);
  }
  let json: { error?: unknown; code?: unknown; id?: unknown; token?: unknown } = {};
  if (text) {
    try {
      json = JSON.parse(text) as typeof json;
    } catch {
      throw new ApiError(QUOTATION_FALLBACK, response.status || 502);
    }
  }
  throw attachQuote(
    new ApiError(typeof json.error === 'string' && json.error ? json.error : QUOTATION_FALLBACK, response.status || 502),
    json,
  );
}
