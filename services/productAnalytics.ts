import type { UserProfile } from '../services/authService';

export interface PopularProduct {
  id: string;
  name: string;
  imageUrl: string;
  uniqueViewers: number;
  totalViews: number;
  totalSeconds: number;
  imageClicks: number;
  score: number;
  tier: 'S' | 'A' | 'B' | 'C';
}

export const toMetricNumber = (value: unknown): number => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
};

const getTier = (score: number): PopularProduct['tier'] => {
  if (score >= 100) return 'S';
  if (score >= 50) return 'A';
  if (score >= 20) return 'B';
  return 'C';
};

export const buildPopularity = (users: UserProfile[]): PopularProduct[] => {
  const products = new Map<string, Omit<PopularProduct, 'score' | 'tier'>>();

  const getOrCreate = (id: string, engagement?: Record<string, unknown>) => {
    let product = products.get(id);
    if (!product) {
      product = {
        id,
        name: String(engagement?.productName || id),
        imageUrl: String(engagement?.imageUrl || ''),
        uniqueViewers: 0,
        totalViews: 0,
        totalSeconds: 0,
        imageClicks: 0
      };
      products.set(id, product);
    } else {
      if (engagement?.productName) product.name = String(engagement.productName);
      if (engagement?.imageUrl) product.imageUrl = String(engagement.imageUrl);
    }
    return product;
  };

  users.forEach(user => {
    const activity = (user as { activity?: unknown }).activity;
    const activityObject = activity && typeof activity === 'object' ? activity as Record<string, unknown> : {};
    const engagements = activityObject.productEngagement && typeof activityObject.productEngagement === 'object'
      ? activityObject.productEngagement as Record<string, Record<string, unknown>>
      : {};
    const recentlyViewed = new Set(Array.isArray(activityObject.recentlyViewed) ? activityObject.recentlyViewed.filter((id): id is string => typeof id === 'string') : []);
    const trackedProductIds = new Set<string>();

    Object.entries(engagements).forEach(([id, engagement]) => {
      if (!engagement || typeof engagement !== 'object') return;
      trackedProductIds.add(id);
      const product = getOrCreate(id, engagement);
      const views = toMetricNumber(engagement.views);
      if (views > 0 || recentlyViewed.has(id)) product.uniqueViewers += 1;
      product.totalViews += views || (recentlyViewed.has(id) ? 1 : 0);
      product.totalSeconds += toMetricNumber(engagement.totalSeconds);
      product.imageClicks += toMetricNumber(engagement.imageClicks);
    });

    recentlyViewed.forEach(id => {
      if (trackedProductIds.has(id)) return;
      const product = getOrCreate(id);
      product.uniqueViewers += 1;
      product.totalViews += 1;
      trackedProductIds.add(id);
    });
  });

  return Array.from(products.values())
    .map(product => {
      const score = (product.uniqueViewers * 10) + (product.imageClicks * 3) + (product.totalSeconds / 15);
      return { ...product, score, tier: getTier(score) };
    })
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
};