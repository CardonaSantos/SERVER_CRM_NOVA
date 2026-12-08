/** Lee un parámetro repetido (`?a=1&a=2`) o separado por comas (`?a=1,2`). */
export function normalizeStringArray(value: unknown): string[] {
  if (value === undefined || value === null || value === '') {
    return [];
  }

  const values = Array.isArray(value) ? value : [value];

  return [
    ...new Set(
      values
        .flatMap((item) => String(item).split(','))
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

export function normalizeNumberArray(value: unknown): number[] {
  return normalizeStringArray(value).map((item) => Number(item));
}
