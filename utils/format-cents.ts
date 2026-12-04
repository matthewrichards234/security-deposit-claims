export function formatCents(cents: number) {
  const negative = cents < 0;
  const absolute = Math.abs(cents);
  const dollars = Math.floor(absolute / 100).toLocaleString("en-US");
  const remainder = String(absolute % 100).padStart(2, "0");

  return `${negative ? "-" : ""}$${dollars}.${remainder}`;
}
