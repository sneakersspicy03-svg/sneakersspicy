const metricNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
};

export const getCartItems = (user) => {
  const cart = user && typeof user === 'object' ? user.cart : null;
  return Array.isArray(cart) ? cart.filter(item => metricNumber(item?.quantity) > 0) : [];
};

export const getActiveCartCount = (users) =>
  users.filter(user => getCartItems(user).length > 0).length;

export const getTotalCartUnits = (users) =>
  users.reduce((total, user) => total + getCartItems(user).reduce((sum, item) => sum + metricNumber(item.quantity), 0), 0);

export const getTotalProductViews = (users) => users.reduce((total, user) => {
  const activity = user && typeof user === 'object' && user.activity && typeof user.activity === 'object'
    ? user.activity
    : {};
  const engagements = activity.productEngagement && typeof activity.productEngagement === 'object'
    ? activity.productEngagement
    : {};
  const recentlyViewed = new Set(Array.isArray(activity.recentlyViewed)
    ? activity.recentlyViewed.filter(id => typeof id === 'string')
    : []);
  const trackedIds = new Set();

  let userViews = 0;
  Object.entries(engagements).forEach(([id, engagement]) => {
    if (!engagement || typeof engagement !== 'object') return;
    trackedIds.add(id);
    const views = metricNumber(engagement.views);
    userViews += views || (recentlyViewed.has(id) ? 1 : 0);
  });
  recentlyViewed.forEach(id => {
    if (!trackedIds.has(id)) userViews += 1;
  });
  return total + userViews;
}, 0);