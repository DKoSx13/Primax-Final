// Exact display of Prisma decimal strings; do not coerce financial/inventory values to Number.
const kinds = { OPENING_BALANCE:'Saldo inicial', RESERVE:'Reserva', DISPENSE:'Despacho', LEGACY_DISPENSE:'Despacho histórico', RELEASE:'Liberación de reserva', ADJUST_IN:'Ajuste de entrada', ADJUST_OUT:'Ajuste de salida' };
export const movementKindLabel = kind => kinds[kind] || (kind ? `Movimiento desconocido (${kind})` : 'Sin tipo');
export function formatLiters(value) {
  if (value == null) return '—';
  const raw = String(value);
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(raw);
  if (!match) return raw;
  const [, sign, digits, fraction] = match;
  const firstGroup = digits.length % 3 || 3;
  const groups = [digits.slice(0, firstGroup)];
  for (let index = firstGroup; index < digits.length; index += 3) {
    groups.push(digits.slice(index, index + 3));
  }
  return sign + groups.join(' ') + (fraction === undefined ? '' : ',' + fraction);
}
