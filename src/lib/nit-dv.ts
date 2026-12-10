export function computeNitDv(nitRaw: string): number {
  const nit = (nitRaw || "").replace(/\D/g, "");
  if (!nit) return 0;
  const weights = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 61, 67, 71];
  let sum = 0;
  for (let i = 0; i < nit.length; i++) {
    const digit = parseInt(nit[nit.length - 1 - i], 10);
    if (!Number.isFinite(digit)) continue;
    const weight = weights[i] ?? 0;
    sum += digit * weight;
  }
  const mod = sum % 11;
  return mod > 1 ? 11 - mod : mod;
}
