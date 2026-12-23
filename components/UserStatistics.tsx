import React, { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../services/syncService';
import { getUserRole, readPreferredShoeSize, UserProfile } from '../services/authService';
import { buildSizeDistribution, normalizeShoeSize } from '../services/sizeUtils.js';

const UserStatistics: React.FC = () => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [searchText, setSearchText] = useState('');
  const [selectedSizeKey, setSelectedSizeKey] = useState<string | null>(null);

  useEffect(() => onSnapshot(collection(db, 'users'), snapshot => {
    setUsers(snapshot.docs.map(userDoc => ({ ...userDoc.data(), uid: userDoc.id } as UserProfile)));
    setErrorMessage('');
    setIsLoading(false);
  }, () => {
    setErrorMessage('No se pudieron cargar los perfiles. Verifica tu acceso de administrador.');
    setIsLoading(false);
  }), []);

  const sizeRows = useMemo(() => users.map(user => {
    const rawSize = readPreferredShoeSize(user);
    return { user, rawSize, normalizedSize: normalizeShoeSize(rawSize) };
  }), [users]);

  const distribution = useMemo(
    () => buildSizeDistribution(sizeRows.filter(row => row.normalizedSize).map(row => row.rawSize)),
    [sizeRows],
  );

  const visibleUsers = useMemo(() => {
    const search = searchText.trim().toLocaleLowerCase();
    return sizeRows
      .filter(row => !selectedSizeKey || row.normalizedSize?.key === selectedSizeKey)
      .filter(row => !search || [row.user.displayName, row.user.email, row.user.uid]
        .some(value => String(value || '').toLocaleLowerCase().includes(search)))
      .sort((left, right) => String(left.user.displayName || left.user.email || left.user.uid)
        .localeCompare(String(right.user.displayName || right.user.email || right.user.uid), undefined, { sensitivity: 'base' }));
  }, [sizeRows, selectedSizeKey, searchText]);

  return (
    <section className="mx-auto w-full min-w-0 max-w-6xl space-y-6 px-1 pb-8 sm:space-y-8 sm:px-0 sm:pb-12">
      <div className="space-y-2 border-b border-white/5 pb-6">
        <span className="text-[9px] font-black uppercase tracking-[0.35em] text-red-500">Panel de administración</span>
        <h2 className="break-words text-2xl font-black italic uppercase tracking-tight md:text-3xl">Usuarios &amp; Estadísticas</h2>
        <p className="text-xs leading-relaxed text-zinc-500">Perfiles de Firebase y preferencias de talla. Los valores originales se conservan.</p>
      </div>

      {errorMessage && <p role="alert" className="break-words rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-xs text-red-300">{errorMessage}</p>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-white/5 bg-zinc-900/70 p-4 sm:p-5">
          <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Usuarios registrados</p>
          <p className="mt-2 text-3xl font-black italic">{isLoading ? '—' : users.length}</p>
        </div>
        <div className="min-w-0 rounded-2xl border border-white/5 bg-zinc-900/70 p-4 sm:p-5">
          <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Usuarios con talla</p>
          <p className="mt-2 text-3xl font-black italic">{isLoading ? '—' : sizeRows.filter(row => row.normalizedSize).length}</p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h3 className="text-sm font-black uppercase tracking-wide">Distribución de tallas</h3>
            <p className="mt-1 text-[10px] text-zinc-500">Cada perfil cuenta una vez; tallas equivalentes se agrupan.</p>
          </div>
          {selectedSizeKey && (
            <button onClick={() => setSelectedSizeKey(null)} className="min-h-11 self-start rounded-lg px-3 text-[10px] font-black uppercase text-red-400 hover:text-red-300 sm:self-auto">Quitar filtro</button>
          )}
        </div>

        {isLoading ? (
          <p className="rounded-xl border border-white/5 bg-zinc-900/50 p-5 text-xs text-zinc-500">Cargando estadísticas…</p>
        ) : distribution.length === 0 ? (
          <p className="rounded-xl border border-white/5 bg-zinc-900/50 p-5 text-xs text-zinc-500">Aún no hay usuarios con una talla registrada.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {distribution.map(size => (
              <button
                key={size.key}
                onClick={() => setSelectedSizeKey(current => current === size.key ? null : size.key)}
                aria-pressed={selectedSizeKey === size.key}
                className={`min-h-11 min-w-0 rounded-2xl border p-4 text-left transition-colors ${selectedSizeKey === size.key ? 'border-red-500/60 bg-red-500/10' : 'border-white/5 bg-zinc-900/70 hover:border-white/15'}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-lg font-black italic">{size.label}</span>
                  <span className="text-xs font-black text-red-400">{size.percentage}%</span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/5">
                  <div className="h-full rounded-full bg-red-600" style={{ width: `${size.percentage}%` }} />
                </div>
                <p className="mt-2 text-[10px] text-zinc-500">{size.count} {size.count === 1 ? 'usuario' : 'usuarios'}</p>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-4 border-t border-white/5 pt-6">
        <div className="flex min-w-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h3 className="text-sm font-black uppercase tracking-wide">Perfiles ({visibleUsers.length})</h3>
          <input
            value={searchText}
            onChange={event => setSearchText(event.target.value)}
            placeholder="Buscar usuario o correo"
            aria-label="Buscar usuario o correo"
            className="min-h-11 w-full min-w-0 rounded-xl border border-white/10 bg-zinc-900 px-4 py-2.5 text-xs text-white outline-none placeholder:text-zinc-600 focus:border-red-600 sm:max-w-xs"
          />
        </div>

        {!isLoading && visibleUsers.length === 0 ? (
          <p className="rounded-xl border border-white/5 bg-zinc-900/50 p-5 text-xs text-zinc-500">No hay perfiles que coincidan con el filtro.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {visibleUsers.map(({ user, normalizedSize }) => (
              <article key={user.uid} className="flex min-w-0 flex-col items-start gap-3 rounded-2xl border border-white/5 bg-zinc-900/60 p-4 sm:flex-row sm:items-center">
                {user.photoURL ? (
                  <img src={user.photoURL} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-black text-sm font-black text-red-500">
                    {String(user.displayName || user.email || '?').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 w-full flex-1 sm:w-auto">
                  <p className="truncate text-xs font-black">{user.displayName || 'Usuario'}</p>
                  <p className="break-all text-[10px] text-zinc-500 sm:truncate">{user.email || user.uid}</p>
                </div>
                <div className="w-full min-w-0 text-left sm:w-auto sm:shrink-0 sm:text-right">
                  <p className="break-words text-xs font-black text-white">{normalizedSize?.label || 'Sin talla'}</p>
                  <p className="mt-1 text-[8px] font-black uppercase tracking-widest text-zinc-500">{getUserRole(user) === 'admin' ? 'Admin' : 'Usuario'}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default UserStatistics;