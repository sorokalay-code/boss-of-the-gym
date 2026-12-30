const kgFormat = new Intl.NumberFormat("ru", { maximumFractionDigits: 3 });
const dateFormat = new Intl.DateTimeFormat("ru", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function kgText(grams: number | null): string {
  return grams === null ? "" : kgFormat.format(grams / 1000).replace(/\s/g, "");
}

export function parseKg(input: string): number | undefined {
  const value = input.trim();
  if (!/^\d+(?:[.,]\d{1,3})?$/.test(value)) return;
  const [whole, fraction = ""] = value.split(/[.,]/);
  const grams = Number(whole) * 1000 + Number(fraction.padEnd(3, "0"));
  if (Number.isSafeInteger(grams) && grams <= 2_000_000) return grams;
}

export function formatDate(value: string) {
  return dateFormat.format(new Date(value));
}
