export function normalizeEthiopianPhone(input = '') {
  const digits = String(input).replace(/\D/g, '');
  let local = digits;
  if (local.startsWith('251')) {
    local = local.slice(3);
  }
  if (local.startsWith('0')) {
    local = local.slice(1);
  }
  if (!/^[79]\d{8}$/.test(local)) {
    throw new Error('Phone must be 9 digits starting with 9 or 7 (e.g., 911223344)');
  }
  return `+251${local}`;
}
