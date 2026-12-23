export interface NormalizedShoeSize {
  key: string;
  label: string;
}

export interface SizeDistributionItem extends NormalizedShoeSize {
  count: number;
  percentage: number;
}

export function normalizeShoeSize(value: unknown): NormalizedShoeSize | null;
export function areSizesEquivalent(left: unknown, right: unknown): boolean;
export function buildSizeDistribution(values: unknown[]): SizeDistributionItem[];