import { money, fmtDate, toast, isIOS } from './util.js';
import { totals, bottleLabel, bottleValue } from './model.js';

/** Compact plain-text summary of a trade, suitable for a text message. */
export function tradeSummary(t, theirName, myName) {
  const me = myName?.trim() || 'Me';
  const them = theirName || 'Friend';
  const tt = totals(t);
  const lines = [`🥃 Bourbon trade · ${fmtDate(t.tradeDate)}`, `${me} ⇄ ${them} · ${t.status}`, ''];

  const side = (who, bottles, cashHere) => {
    lines.push(`${who} sends:`);
    bottles.forEach((b) => lines.push(`• ${bottleLabel(b)}${Number(b.value) ? ` — ${money(bottleValue(b))}` : ''}`));
    if (cashHere) lines.push(`• Cash — ${money(tt.cash)}`);
    if (!bottles.length && !cashHere) lines.push('• (nothing)');
  };
  side(me, t.bottlesOut, tt.cash && t.cash.direction === 'out');
  side(them, t.bottlesIn, tt.cash && t.cash.direction === 'in');

  if (tt.give || tt.get) lines.push('', `Value: ${money(tt.give)} ⇄ ${money(tt.get)}`);

  if (t.shipments?.length) {
    lines.push('', 'Tracking:');
    t.shipments.forEach((s) =>
      lines.push(`${s.direction === 'out' ? `${me} → ${them}` : `${them} → ${me}`}: ${s.carrier ? s.carrier + ' ' : ''}${s.trackingNumber}`)
    );
  }
  if (t.notes) lines.push('', `Notes: ${t.notes}`);
  return lines.join('\n');
}

/** Opens the iOS share sheet; falls back to copying to the clipboard. */
export async function shareText(text) {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied to clipboard');
  } catch {
    toast('Sharing isn’t available here');
  }
}

/** sms: link that opens Messages with the number and text filled in. */
export function smsHref(phone, body) {
  const num = String(phone || '').replace(/[^\d+]/g, '');
  return `sms:${num}${isIOS ? '&' : '?'}body=${encodeURIComponent(body)}`;
}
