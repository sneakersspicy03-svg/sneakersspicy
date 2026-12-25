export interface UserMetricItem {
  quantity?: unknown;
  [key: string]: unknown;
}

export interface UserMetricProfile {
  cart?: unknown;
  activity?: unknown;
  [key: string]: unknown;
}

export const getCartItems: (user: UserMetricProfile) => UserMetricItem[];
export const getActiveCartCount: (users: UserMetricProfile[]) => number;
export const getTotalCartUnits: (users: UserMetricProfile[]) => number;
export const getTotalProductViews: (users: UserMetricProfile[]) => number;