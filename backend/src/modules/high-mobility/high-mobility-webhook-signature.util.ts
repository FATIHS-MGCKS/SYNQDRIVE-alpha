/**
 * HM webhook signature headers (NC-03).
 * Official: `X-HM-Signature-256`; legacy SynqDrive routes also accepted `x-hm-signature`.
 */
export function resolveHmWebhookSignatureHeader(
  headers: Record<string, string | string[] | undefined>,
): string | undefined {
  const pick = (name: string): string | undefined => {
    const raw = headers[name] ?? headers[name.toLowerCase()];
    if (Array.isArray(raw)) return raw[0];
    return raw;
  };
  return pick('x-hm-signature-256') ?? pick('x-hm-signature');
}

export function resolveHmWebhookDeliveryId(
  headers: Record<string, string | string[] | undefined>,
): string | undefined {
  const raw = headers['x-hm-delivery'] ?? headers['X-HM-Delivery'];
  if (Array.isArray(raw)) return raw[0];
  return raw;
}