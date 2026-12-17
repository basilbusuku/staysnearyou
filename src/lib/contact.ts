export function contactNumber(value: string) {
  const clean = value.trim().replace(/[\s().-]/g, "");
  if (/^0?[17]\d{8}$/.test(clean)) return "254" + clean.slice(-9);
  if (/^\+?254[17]\d{8}$/.test(clean)) return clean.slice(-12);
  if (/^\+[1-9]\d{7,14}$/.test(clean) && !clean.startsWith("+254"))
    return clean.slice(1);
  return null;
}
