const SIZE_SYSTEMS = {
  US: 'US',
  USA: 'US',
  EU: 'EU',
  EUR: 'EU',
  CM: 'CM',
  JP: 'JP',
};

export const normalizeShoeSize = (value) => {
  if (value === null || value === undefined || String(value).trim() === '') return null;

  const rawSize = String(value).normalize('NFKC').trim().replace(/(\d),(\d)/g, '$1.$2').replace(/\s+/g, ' ');
  const match = /^(?:(US|USA|EU|EUR|CM|JP)\s*)?(\d+(?:\.\d+)?)\s*(US|USA|EU|EUR|CM|JP)?$/i.exec(rawSize);

  if (match) {
    const prefixSystem = match[1]?.toUpperCase();
    const suffixSystem = match[3]?.toUpperCase();
    if (prefixSystem && suffixSystem && SIZE_SYSTEMS[prefixSystem] !== SIZE_SYSTEMS[suffixSystem]) return null;

    const system = SIZE_SYSTEMS[suffixSystem || prefixSystem || 'US'];
    const numericSize = Number(match[2]).toString();
    return { key: `${system}:${numericSize}`, label: `${numericSize} ${system}` };
  }

  const label = rawSize.toUpperCase();
  const key = `TEXT:${label.normalize('NFKC').toLowerCase()}`;
  return { key, label };
};

export const areSizesEquivalent = (left, right) => {
  const normalizedLeft = normalizeShoeSize(left);
  const normalizedRight = normalizeShoeSize(right);
  return Boolean(normalizedLeft && normalizedRight && normalizedLeft.key === normalizedRight.key);
};

export const buildSizeDistribution = (values) => {
  const counts = new Map();

  values.forEach((value) => {
    const normalized = normalizeShoeSize(value);
    if (!normalized) return;

    const current = counts.get(normalized.key);
    counts.set(normalized.key, {
      key: normalized.key,
      label: current?.label || normalized.label,
      count: (current?.count || 0) + 1,
    });
  });

  const total = Array.from(counts.values()).reduce((sum, size) => sum + size.count, 0);
  return Array.from(counts.values())
    .map((size) => ({
      ...size,
      percentage: total ? Math.round((size.count / total) * 1000) / 10 : 0,
    }))
    .sort((left, right) => left.label.localeCompare(right.label, undefined, { numeric: true, sensitivity: 'base' }));
};