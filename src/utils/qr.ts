export const DEFAULT_PUBLIC_BASE_URL = 'https://aiet-campus-nav.web.app';

export function normalizeBaseUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_PUBLIC_BASE_URL;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function buildQRDeepLink(baseUrl: string, nodeId: string): string {
  const clean = normalizeBaseUrl(baseUrl);
  return `${clean}/?start=${encodeURIComponent(nodeId)}`;
}

export type ParsedQRPayload =
  | { kind: 'node'; value: string }
  | { kind: 'anchor_code'; value: string }
  | { kind: 'empty'; value: '' };

/**
 * Parses a scanned QR string, supporting:
 * - Full deep-link URLs: https://domain/?start=NODE_ID
 * - Relative query strings: ?start=NODE_ID
 * - Direct anchor codes: AIET-QR-IOS-01
 * - Direct navigation node IDs: node-ios-corr
 */
export function parseQRPayload(raw: string): ParsedQRPayload {
  const trimmed = raw.trim();
  if (!trimmed) return { kind: 'empty', value: '' };

  if (trimmed.includes('start=')) {
    try {
      const url = trimmed.startsWith('http')
        ? new URL(trimmed)
        : new URL(trimmed.startsWith('?') ? `https://placeholder.local/${trimmed}` : `https://placeholder.local/?${trimmed}`);
      const startParam = url.searchParams.get('start');
      if (startParam && startParam.trim()) {
        return { kind: 'node', value: startParam.trim() };
      }
    } catch {
      const match = trimmed.match(/[?&]start=([^&]+)/i);
      if (match?.[1]) {
        return { kind: 'node', value: decodeURIComponent(match[1].trim()) };
      }
    }
  }

  if (
    trimmed.toLowerCase().startsWith('node-') ||
    trimmed.toLowerCase().startsWith('real-node-')
  ) {
    return { kind: 'node', value: trimmed };
  }

  return { kind: 'anchor_code', value: trimmed.toUpperCase() };
}
