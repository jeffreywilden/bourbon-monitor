// Carrier detection from tracking-number format, and links to public tracking pages.
const enc = encodeURIComponent;

export const CARRIERS = {
  UPS: (n) => `https://www.ups.com/track?tracknum=${enc(n)}`,
  FedEx: (n) => `https://www.fedex.com/fedextrack/?trknbr=${enc(n)}`,
  USPS: (n) => `https://tools.usps.com/go/TrackConfirmAction?tLabels=${enc(n)}`,
  DHL: (n) => `https://www.dhl.com/us-en/home/tracking/tracking-express.html?tracking-id=${enc(n)}`,
  Other: (n) => `https://www.google.com/search?q=${enc(n + ' tracking')}`,
};

export const cleanTracking = (raw) => String(raw || '').replace(/[\s-]/g, '').toUpperCase();

export function detectCarrier(raw) {
  const n = cleanTracking(raw);
  if (!n) return '';
  if (/^1Z[0-9A-Z]{16}$/.test(n)) return 'UPS';
  if (/^(9[1-5]\d{18,24})$/.test(n) || /^[A-Z]{2}\d{9}US$/.test(n)) return 'USPS';
  if (/^(\d{12}|\d{15}|\d{20})$/.test(n)) return 'FedEx';
  if (/^\d{22}$/.test(n)) return 'USPS';
  if (/^\d{10}$/.test(n)) return 'DHL';
  return '';
}

export const trackingUrl = (carrier, number) => (CARRIERS[carrier] || CARRIERS.Other)(cleanTracking(number));
