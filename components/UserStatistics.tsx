import React, { useEffect, useMemo, useState } from 'react';
import { UserProfile, getUserRole, readPreferredShoeSize } from '../services/authService';
import { buildPopularity, toMetricNumber } from '../services/productAnalytics';
import type { PopularProduct } from '../services/productAnalytics';
import { userService } from '../services/userService';
import { buildSizeDistribution } from '../services/sizeUtils.js';
import { getActiveCartCount, getCartItems, getTotalCartUnits, getTotalProductViews } from '../services/userMetrics.js';

interface AdminUsersDashboardProps {
  isAdmin: boolean;
}

interface PreferenceStat {
  key: string;
  label: string;
  count: number;
  percent: number;
}

const normalizeValues = (value: unknown): { key: string; label: string }[] => {
  const entries = Array.isArray(value) ? value : typeof value === 'string' ? [value] : [];
  const uniqueValues = new Map<string, string>();

  entries
    .flatMap(entry => typeof entry === 'string' ? entry.split(',') : [])
    .map(entry => entry.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .forEach(entry => {
      const key = entry.toLowerCase();
      if (!uniqueValues.has(key)) uniqueValues.set(key, entry);
    });

  return Array.from(uniqueValues, ([key, label]) => ({ key, label }));
};

const formatLabel = (value: string): string => value
  .split(' ')
  .map(word => ['us', 'eu', 'uk'].includes(word.toLowerCase())
    ? word.toUpperCase()
    : word ? `${word.charAt(0).toUpperCase()}${word.slice(1)}` : word)
  .join(' ');

const getStats = (users: UserProfile[], getValues: (user: UserProfile) => unknown): PreferenceStat[] => {
  const counts = new Map<string, { label: string; count: number }>();

  users.forEach(user => {
    normalizeValues(getValues(user)).forEach(({ key, label }) => {
      const current = counts.get(key);
      counts.set(key, { label: current?.label || label, count: (current?.count || 0) + 1 });
    });
  });

  return Array.from(counts, ([key, { label, count }]) => ({
    key,
    label: formatLabel(label),
    count,
    percent: users.length ? Math.round((count / users.length) * 100) : 0
  })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
};

const getUserPhone = (user: UserProfile): string =>
  String((user as { phone?: unknown; phoneNumber?: unknown }).phone || (user as { phoneNumber?: unknown }).phoneNumber || '');

const timestampMillis = (value: unknown): number => {
  if (value && typeof value === 'object') {
    const timestamp = value as { toMillis?: () => number; seconds?: number };
    if (typeof timestamp.toMillis === 'function') return timestamp.toMillis();
    if (typeof timestamp.seconds === 'number') return timestamp.seconds * 1000;
  }
  const milliseconds = typeof value === 'number' ? value : Date.parse(String(value || ''));
  return Number.isFinite(milliseconds) ? milliseconds : 0;
};

const formatDuration = (value: number): string => {
  const seconds = Math.max(0, Math.round(value));
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes} min ${seconds % 60} s` : `${seconds} s`;
};

const tierStyles: Record<PopularProduct['tier'], string> = {
  S: 'border-amber-400/40 bg-amber-400/15 text-amber-300',
  A: 'border-violet-400/40 bg-violet-400/15 text-violet-300',
  B: 'border-sky-400/40 bg-sky-400/15 text-sky-300',
  C: 'border-zinc-500/40 bg-zinc-500/15 text-zinc-300'
};

interface RecentProduct {
  id: string;
  name: string;
  imageUrl: string;
  views: number;
  lastViewedAt?: unknown;
}

const getRecentlyViewed = (user: UserProfile): RecentProduct[] => {
  const activity = (user as { activity?: unknown }).activity;
  const activityObject = activity && typeof activity === 'object' ? activity as Record<string, unknown> : {};
  const engagements = activityObject.productEngagement && typeof activityObject.productEngagement === 'object'
    ? activityObject.productEngagement as Record<string, Record<string, unknown>>
    : {};
  const recentIds = Array.isArray(activityObject.recentlyViewed)
    ? [...activityObject.recentlyViewed].reverse().filter((id): id is string => typeof id === 'string')
    : [];
  const trackedIds = Object.entries(engagements)
    .sort(([, a], [, b]) => timestampMillis(b.lastViewedAt) - timestampMillis(a.lastViewedAt))
    .map(([id]) => id);
  const ids = Array.from(new Set([...recentIds, ...trackedIds]));

  return ids.slice(0, 10).map(id => {
    const engagement = engagements[id];
    return {
      id,
      name: String(engagement?.productName || id),
      imageUrl: String(engagement?.imageUrl || ''),
      views: toMetricNumber(engagement?.views),
      lastViewedAt: engagement?.lastViewedAt
    };
  });
};

const csvValue = (value: unknown): string => {
  let text = String(value ?? '');
  if (/^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

const UserStatistics: React.FC<AdminUsersDashboardProps> = ({ isAdmin }) => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState('');
  const [activeCartOnly, setActiveCartOnly] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [isTierListOpen, setIsTierListOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!isAdmin) {
      setUsers([]);
      setIsLoading(false);
      return;
    }

    let isCurrent = true;
    let unsubscribe: (() => void) | null = null;
    setIsLoading(true);
    setError(null);
    userService.subscribeToAllUsers(
      result => {
        if (isCurrent) {
          setUsers(result);
          setIsLoading(false);
          setError(null);
        }
      },
      loadError => {
        if (isCurrent) {
          setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar la lista de usuarios.');
          setIsLoading(false);
        }
      }
    )
      .then(stopListening => {
        if (isCurrent) unsubscribe = stopListening;
        else stopListening();
      })
      .catch(loadError => {
        if (isCurrent) {
          setUsers([]);
          setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar la lista de usuarios.');
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
      unsubscribe?.();
    };
  }, [isAdmin, reloadKey]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();

    return users.filter(user => {
      if (activeCartOnly && getCartItems(user).length === 0) return false;
      if (!term) return true;
      const brands = normalizeValues(user.preferredBrands).map(brand => brand.label).join(' ');
      const size = readPreferredShoeSize(user);
      return [user.displayName, user.email, getUserPhone(user), brands, size]
        .some(value => String(value || '').toLowerCase().includes(term));
    });
  }, [users, search, activeCartOnly]);

  const brandStats = useMemo(() => getStats(users, user => user.preferredBrands).slice(0, 10), [users]);
  const sizeDistribution = useMemo(
    () => buildSizeDistribution(users.map(user => readPreferredShoeSize(user))),
    [users]
  );
  const sizeStats = useMemo(() => sizeDistribution.map(size => ({
    key: size.key,
    label: size.label,
    count: size.count,
    percent: size.percentage
  })), [sizeDistribution]);
  const productPopularity = useMemo(() => buildPopularity(users), [users]);
  const activeCarts = getActiveCartCount(users);
  const cartUnits = getTotalCartUnits(users);
  const viewedProducts = getTotalProductViews(users);
  const selectedUserRecentProducts = selectedUser ? getRecentlyViewed(selectedUser) : [];

  if (!isAdmin) return null;

  const handleExport = () => {
    const headers = ['Nombre', 'Correo', 'Teléfono', 'Marcas preferidas', 'Talla', 'Items en carrito', 'Rol'];
    const rows = filteredUsers.map(user => [
      user.displayName,
      user.email,
      getUserPhone(user),
      normalizeValues(user.preferredBrands).map(brand => brand.label).join(', '),
      readPreferredShoeSize(user),
      getCartItems(user).reduce((sum, item) => sum + Number(item.quantity || 0), 0),
      getUserRole(user)
    ]);
    const csv = [headers, ...rows].map(row => row.map(csvValue).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'usuarios-sneakers-spicy.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const statList = (title: string, stats: PreferenceStat[]) => (
    <section className="rounded-2xl border border-white/10 bg-zinc-900/50 p-5 md:p-6">
      <h4 className="mb-5 text-sm font-black uppercase tracking-wider text-white">{title}</h4>
      {stats.length ? (
        <div className="space-y-4">
          {stats.map(stat => (
            <div key={stat.key}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                <span className="truncate font-bold text-zinc-200">{stat.label}</span>
                <span className="shrink-0 text-zinc-400">{stat.percent}% · {stat.count} {stat.count === 1 ? 'usuario' : 'usuarios'}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-black/70">
                <div className="h-full rounded-full bg-red-600 transition-all" style={{ width: `${stat.percent}%` }} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-zinc-500">Todavía no hay datos para mostrar.</p>
      )}
    </section>
  );

  const kpis: { label: string; value: number; action?: () => void; active?: boolean }[] = [
    { label: 'Usuarios registrados', value: users.length },
    { label: 'Carritos activos', value: activeCarts, action: () => setActiveCartOnly(value => !value), active: activeCartOnly },
    { label: 'Productos vistos', value: viewedProducts, action: () => setIsTierListOpen(true) },
    { label: 'Unidades en carritos', value: cartUnits }
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-8 pb-12 animate-fade-in">
      <div className="flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-red-500">Administración</p>
          <h2 className="mt-2 text-2xl font-black italic uppercase tracking-tight md:text-3xl">Usuarios &amp; Estadísticas</h2>
          <p className="mt-2 text-xs text-zinc-500">Preferencias agregadas y perfiles registrados.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Buscar nombre, correo, marca o talla…"
            aria-label="Buscar usuarios por nombre, correo, marca o talla"
            className="min-w-0 rounded-xl border border-white/10 bg-black px-4 py-3 text-xs text-white outline-none focus:border-red-500 sm:w-80"
          />
          <button
            type="button"
            onClick={handleExport}
            disabled={isLoading || filteredUsers.length === 0}
            className="rounded-xl bg-red-600 px-4 py-3 text-[10px] font-black uppercase tracking-wider text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Descargar CSV
          </button>
        </div>
      </div>

      {isLoading ? (
        <p role="status" className="rounded-2xl border border-white/10 bg-zinc-900/40 p-8 text-center text-sm font-bold text-zinc-400">Cargando usuarios…</p>
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-red-900/60 bg-red-950/30 p-6 text-sm text-red-200">
          <p>{error}</p>
          <button type="button" onClick={() => setReloadKey(value => value + 1)} className="mt-4 rounded-lg border border-red-500/40 px-4 py-2 text-[10px] font-black uppercase tracking-wider hover:bg-red-900/40">
            Reintentar
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {kpis.map(kpi => {
              const content = (
                <>
                  <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">{kpi.label}</p>
                  <p className="mt-3 text-3xl font-black italic text-white md:text-4xl">{kpi.value}</p>
                  {kpi.action && <p className="mt-2 text-[9px] font-bold uppercase tracking-wider text-zinc-500">{kpi.label === 'Carritos activos' ? 'Ver usuarios' : 'Abrir Tier List'} ↗</p>}
                </>
              );
              const cardClass = `rounded-2xl border border-white/10 bg-zinc-900/50 p-4 text-left md:p-6 ${kpi.action ? 'cursor-pointer transition hover:border-red-500/60 hover:bg-zinc-800/70 focus:outline-none focus:ring-2 focus:ring-red-500' : ''} ${kpi.active ? 'border-red-500/60 bg-red-950/20' : ''}`;

              return kpi.action ? (
                <button key={kpi.label} type="button" onClick={kpi.action} aria-pressed={kpi.label === 'Carritos activos' ? activeCartOnly : undefined} className={cardClass}>
                  {content}
                </button>
              ) : (
                <div key={kpi.label} className={cardClass}>{content}</div>
              );
            })}
          </div>

          {activeCartOnly && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/20 bg-red-950/20 px-4 py-3">
              <p className="text-xs font-bold text-red-200">Filtro activo: usuarios con productos en el carrito.</p>
              <button type="button" onClick={() => setActiveCartOnly(false)} className="rounded-lg border border-red-500/30 px-3 py-2 text-[9px] font-black uppercase tracking-wider text-red-200 hover:bg-red-900/30">
                Quitar filtro ×
              </button>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            {statList('Top marcas preferidas', brandStats)}
            {statList('Distribución de tallas', sizeStats)}
          </div>

          <section className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/40">
            <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
              <h3 className="text-sm font-black uppercase tracking-wider">Lista de usuarios</h3>
              <span className="text-[10px] font-bold text-zinc-500">{filteredUsers.length} resultados</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-xs">
                <thead className="bg-black/40 text-[9px] uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="px-4 py-3">Nombre</th>
                    <th className="px-4 py-3">Correo</th>
                    <th className="px-4 py-3">Teléfono</th>
                    <th className="px-4 py-3">Marcas preferidas</th>
                    <th className="px-4 py-3">Talla</th>
                    <th className="px-4 py-3">Items en carrito</th>
                    <th className="px-4 py-3">Rol</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredUsers.map(user => (
                    <tr
                      key={user.uid}
                      role="button"
                      tabIndex={0}
                      aria-label={`Ver detalle de ${user.displayName || user.email || 'usuario'}`}
                      onClick={() => setSelectedUser(user)}
                      onKeyDown={event => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setSelectedUser(user);
                        }
                      }}
                      className="cursor-pointer text-zinc-300 hover:bg-white/[0.03] focus:outline-none focus:bg-white/[0.06]"
                    >
                      <td className="px-4 py-3 font-bold text-white">{user.displayName || 'Sin nombre'}</td>
                      <td className="px-4 py-3">{user.email || '—'}</td>
                      <td className="px-4 py-3">{getUserPhone(user) || '—'}</td>
                      <td className="max-w-xs truncate px-4 py-3">{normalizeValues(user.preferredBrands).map(brand => brand.label).join(', ') || '—'}</td>
                      <td className="px-4 py-3">{readPreferredShoeSize(user) || '—'}</td>
                      <td className="px-4 py-3">{getCartItems(user).reduce((sum, item) => sum + Number(item.quantity || 0), 0)}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-1 text-[9px] font-black uppercase ${getUserRole(user) === 'admin' ? 'bg-red-950 text-red-300' : 'bg-zinc-800 text-zinc-400'}`}>
                          {getUserRole(user)}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {!filteredUsers.length && (
                    <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-zinc-500">{users.length ? 'No hay usuarios que coincidan con la búsqueda.' : 'Todavía no hay usuarios registrados.'}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {selectedUser && (
        <div className="fixed inset-0 z-[220] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm" onClick={() => setSelectedUser(null)}>
          <section role="dialog" aria-modal="true" aria-labelledby="user-detail-title" onClick={event => event.stopPropagation()} className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-zinc-950 shadow-2xl">
            <header className="flex items-start justify-between gap-4 border-b border-white/10 p-5 md:p-7">
              <div className="flex min-w-0 items-center gap-4">
                {selectedUser.photoURL ? (
                  <img src={selectedUser.photoURL} alt="" className="h-14 w-14 rounded-full object-cover" />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-800 text-lg font-black text-zinc-400">{(selectedUser.displayName || 'U').charAt(0).toUpperCase()}</div>
                )}
                <div className="min-w-0">
                  <p className="text-[9px] font-black uppercase tracking-[0.25em] text-red-500">Detalle del usuario</p>
                  <h3 id="user-detail-title" className="mt-1 truncate text-xl font-black text-white">{selectedUser.displayName || 'Sin nombre'}</h3>
                  <p className="truncate text-xs text-zinc-400">{selectedUser.email || 'Sin correo'}</p>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedUser(null)} aria-label="Cerrar detalle de usuario" className="rounded-full border border-white/10 p-2 text-zinc-400 hover:bg-white/10 hover:text-white">×</button>
            </header>

            <div className="overflow-y-auto p-5 md:p-7">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl bg-black/50 p-4"><p className="text-[9px] font-black uppercase text-zinc-500">Teléfono</p><p className="mt-2 text-sm font-bold text-white">{getUserPhone(selectedUser) || '—'}</p></div>
                <div className="rounded-xl bg-black/50 p-4"><p className="text-[9px] font-black uppercase text-zinc-500">Talla habitual</p><p className="mt-2 text-sm font-bold text-white">{readPreferredShoeSize(selectedUser) || '—'}</p></div>
                <div className="rounded-xl bg-black/50 p-4 sm:col-span-2"><p className="text-[9px] font-black uppercase text-zinc-500">Marcas preferidas</p><p className="mt-2 text-sm font-bold text-white">{normalizeValues(selectedUser.preferredBrands).map(brand => brand.label).join(', ') || '—'}</p></div>
              </div>

              <section className="mt-7">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h4 className="text-sm font-black uppercase tracking-wider text-white">Productos en el carrito</h4>
                  <span className="text-[10px] font-bold text-zinc-500">{getCartItems(selectedUser).length} productos</span>
                </div>
                {getCartItems(selectedUser).length ? (
                  <div className="space-y-3">
                    {getCartItems(selectedUser).map((item, index) => (
                      <article key={`${item.id}-${item.selectedSize}-${index}`} className="flex items-center gap-4 rounded-2xl border border-white/5 bg-black/40 p-3">
                        {item.image ? <img src={String(item.image)} alt={String(item.name || '')} className="h-16 w-16 rounded-xl bg-zinc-900 object-cover" /> : <div className="h-16 w-16 rounded-xl bg-zinc-900" />}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-black uppercase text-white">{String(item.name || '')}</p>
                          <p className="mt-1 text-[10px] text-zinc-400">Talla {String(item.selectedSize)} · Cantidad {String(item.quantity)}</p>
                        </div>
                        <p className="shrink-0 text-xs font-black text-red-400">RD${Number(item.price || 0).toLocaleString('es-DO')}</p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-white/5 bg-black/30 p-5 text-center text-xs text-zinc-500">Este usuario no tiene productos en el carrito.</p>
                )}
              </section>

              <section className="mt-7">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h4 className="text-sm font-black uppercase tracking-wider text-white">Productos vistos recientemente</h4>
                  <span className="text-[10px] font-bold text-zinc-500">Últimos {selectedUserRecentProducts.length}</span>
                </div>
                {selectedUserRecentProducts.length ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {selectedUserRecentProducts.map(product => (
                      <article key={product.id} className="flex items-center gap-3 rounded-2xl border border-white/5 bg-black/40 p-3">
                        {product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="h-14 w-14 rounded-xl bg-zinc-900 object-cover" /> : <div className="h-14 w-14 rounded-xl bg-zinc-900" />}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">{product.name}</p>
                          <p className="mt-1 text-[10px] text-zinc-500">{product.views ? `${product.views} vistas` : 'Vista registrada'}{timestampMillis(product.lastViewedAt) ? ` · ${new Date(timestampMillis(product.lastViewedAt)).toLocaleString('es')}` : ''}</p>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-white/5 bg-black/30 p-5 text-center text-xs text-zinc-500">Todavía no hay productos vistos registrados.</p>
                )}
              </section>
            </div>
          </section>
        </div>
      )}

      {isTierListOpen && (
        <div className="fixed inset-0 z-[220] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm" onClick={() => setIsTierListOpen(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby="popularity-title" onClick={event => event.stopPropagation()} className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-zinc-950 shadow-2xl">
            <header className="flex items-start justify-between gap-4 border-b border-white/10 p-5 md:p-7">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.25em] text-red-500">Analítica de catálogo</p>
                <h3 id="popularity-title" className="mt-1 text-xl font-black uppercase text-white md:text-2xl">Tier List de Popularidad</h3>
                <p className="mt-2 text-[10px] text-zinc-500">Score = personas únicas × 10 + clics en imágenes × 3 + segundos vistos ÷ 15</p>
              </div>
              <button type="button" onClick={() => setIsTierListOpen(false)} aria-label="Cerrar tier list" className="rounded-full border border-white/10 p-2 text-zinc-400 hover:bg-white/10 hover:text-white">×</button>
            </header>

            <div className="overflow-y-auto p-5 md:p-7">
              <div className="mb-5 flex flex-wrap gap-2 text-[9px] font-black uppercase">
                {(['S', 'A', 'B', 'C'] as const).map(tier => <span key={tier} className={`rounded-full border px-3 py-1.5 ${tierStyles[tier]}`}>Tier {tier}{tier === 'S' ? ' · 100+' : tier === 'A' ? ' · 50–99' : tier === 'B' ? ' · 20–49' : ' · <20'}</span>)}
              </div>
              {productPopularity.length ? (
                <div className="space-y-3">
                  {productPopularity.map((product, index) => (
                    <article key={product.id} className="flex flex-col gap-4 rounded-2xl border border-white/5 bg-black/40 p-4 sm:flex-row sm:items-center">
                      <span className="w-8 shrink-0 text-lg font-black italic text-zinc-600">#{index + 1}</span>
                      {product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="h-16 w-16 shrink-0 rounded-xl bg-zinc-900 object-cover" /> : <div className="h-16 w-16 shrink-0 rounded-xl bg-zinc-900" />}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="truncate text-sm font-black uppercase text-white">{product.name}</h4>
                          <span className={`rounded-full border px-2.5 py-1 text-[9px] font-black ${tierStyles[product.tier]}`}>Tier {product.tier}</span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-zinc-400">
                          <span>{product.uniqueViewers} {product.uniqueViewers === 1 ? 'persona' : 'personas'} únicas</span>
                          <span>{formatDuration(product.totalSeconds)} total · {formatDuration(product.uniqueViewers ? product.totalSeconds / product.uniqueViewers : 0)} promedio</span>
                          <span>{product.imageClicks} clics en imágenes</span>
                        </div>
                      </div>
                      <div className="shrink-0 text-left sm:text-right">
                        <p className="text-[9px] font-black uppercase tracking-wider text-zinc-500">Score</p>
                        <p className="text-xl font-black italic text-red-400">{product.score.toFixed(1)}</p>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-white/5 bg-black/30 p-10 text-center text-sm text-zinc-500">Aún no hay vistas de productos registradas.</p>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default UserStatistics;