export function formatThousands(n: number | null | undefined): string {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '';
  const sign = n < 0 ? '-' : '';
  const absInt = Math.trunc(Math.abs(n));
  const formatted = String(absInt).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${formatted}`;
}

export function parseThousands(text: string): number | null {
  if (typeof text !== 'string') return null;
  const stripped = text.replace(/[\s.,]/g, '');
  if (!stripped || !/^\d+$/.test(stripped)) return null;
  const num = Number(stripped);
  if (!Number.isFinite(num)) return null;
  return Math.floor(num);
}
