import React, { useEffect, useState } from 'react';
import { getUserRole, readPreferredShoeSize, UserProfile, UserPreferences } from '../services/authService';

interface ProfileModalProps {
  isOpen: boolean;
  isLoading: boolean;
  profile: UserProfile | null;
  onClose: () => void;
  onSignIn: () => Promise<unknown>;
  onSignInApple: () => Promise<unknown>;
  onSignOut: () => Promise<void>;
  onSavePreferences: (preferences: UserPreferences) => Promise<void>;
}

const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  isLoading,
  profile,
  onClose,
  onSignIn,
  onSignInApple,
  onSignOut,
  onSavePreferences,
}) => {
  const [preferredBrands, setPreferredBrands] = useState('');
  const [preferredSize, setPreferredSize] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    setPreferredBrands(Array.isArray(profile?.preferredBrands)
      ? profile.preferredBrands.join(', ')
      : String(profile?.preferredBrands || ''));
    setPreferredSize(readPreferredShoeSize(profile));
    setPhoneNumber(String(profile?.phoneNumber || ''));
    setErrorMessage('');
    setSuccessMessage('');
  }, [profile?.uid, profile?.preferredBrands, profile?.preferredSize, profile?.preferred_size, profile?.shoeSize, profile?.shoe_size, profile?.size, profile?.talla, profile?.phoneNumber]);

  if (!isOpen) return null;

  const handleSignIn = async () => {
    setErrorMessage('');
    try {
      await onSignIn();
    } catch (error: any) {
      setErrorMessage(error?.code === 'auth/popup-closed-by-user'
        ? 'Se cerró la ventana de inicio de sesión.'
        : 'No se pudo iniciar sesión con Google. Inténtalo de nuevo.');
    }
  };

  const handleAppleSignIn = async () => {
    setErrorMessage('');
    try {
      await onSignInApple();
    } catch (error: any) {
      setErrorMessage(error?.code === 'auth/popup-closed-by-user'
        ? 'Se cerró la ventana de inicio de sesión.'
        : 'No se pudo iniciar sesión con Apple. Inténtalo de nuevo.');
    }
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await onSavePreferences({ preferredBrands, preferredSize, phoneNumber });
      setSuccessMessage('Tus cambios se guardaron correctamente.');
      onClose();
    } catch {
      setErrorMessage('No se pudieron guardar tus cambios. Inténtalo de nuevo.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMessage('');
    try {
      await onSignOut();
    } catch {
      setErrorMessage('No se pudo cerrar la sesión. Inténtalo de nuevo.');
    }
  };

  const displayName = profile?.displayName || 'Usuario';

  return (
    <div className="fixed inset-0 z-[220] flex items-center justify-center p-3 sm:p-4 md:p-6" role="presentation" onClick={onClose}>
      <div className="absolute inset-0 bg-black/80 backdrop-blur-md" />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        className="relative max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/10 bg-zinc-950 text-white shadow-2xl"
        onClick={event => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/5 bg-zinc-950 px-6 py-5 sm:px-7">
          <div>
            <span className="text-[9px] font-black uppercase tracking-[0.35em] text-red-500">SNEAKERS SPICY</span>
            <h2 id="profile-modal-title" className="mt-1 text-2xl font-black italic uppercase tracking-tight">MI PERFIL</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar perfil" className="rounded-full p-2 text-zinc-400 transition-colors hover:bg-white/5 hover:text-white">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="space-y-6 p-5 sm:p-7">
          {isLoading ? (
            <div className="flex flex-col items-center gap-3 py-8 text-zinc-500">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-red-600 border-t-transparent" />
              <span className="text-[10px] font-black uppercase tracking-widest">Cargando perfil</span>
            </div>
          ) : !profile ? (
            <div className="space-y-5 py-3 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-white/10 bg-zinc-900 text-red-500">
                <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM4 20a8 8 0 0116 0" />
                </svg>
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-black uppercase">Accede a tu perfil</h3>
                <p className="text-xs leading-relaxed text-zinc-500">Inicia sesión para guardar tus preferencias y consultar el acceso asociado a tu cuenta.</p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button type="button" onClick={handleSignIn} className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-white px-4 py-3.5 text-xs font-black uppercase tracking-wide text-zinc-900 transition-colors hover:bg-zinc-200">
                  <svg className="h-5 w-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6C44.42 38.05 46.98 31.9 46.98 24.55z" />
                    <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 019.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 000 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.9 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  Continuar con Google
                </button>
                <button type="button" onClick={handleAppleSignIn} className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-black px-4 py-3.5 text-xs font-black uppercase tracking-wide text-white transition-colors hover:bg-zinc-900">
                  <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M16.37 12.36c.02 2.12 1.86 2.82 1.88 2.83-.02.05-.29 1-.97 1.98-.58.84-1.18 1.67-2.13 1.69-.93.02-1.23-.55-2.29-.55-1.05 0-1.39.53-2.27.57-.91.03-1.6-.91-2.19-1.74-1.2-1.73-2.12-4.89-.89-7.02.61-1.06 1.69-1.73 2.86-1.75.89-.02 1.73.6 2.29.6.55 0 1.58-.74 2.66-.63.45.02 1.72.18 2.54 1.36-.07.04-1.52.89-1.5 2.66ZM14.62 6.9c.48-.58.8-1.39.71-2.2-.69.03-1.53.46-2.03 1.04-.45.52-.84 1.35-.74 2.14.77.06 1.58-.39 2.06-.98Z" />
                  </svg>
                  Continuar con Apple
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4 rounded-2xl border border-white/5 bg-zinc-900/70 p-4">
                {profile.photoURL ? (
                  <img src={profile.photoURL} alt={`Foto de ${displayName}`} className="h-16 w-16 shrink-0 rounded-full border border-white/10 object-cover" />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-white/10 bg-zinc-950 text-xl font-black uppercase text-red-500">
                    {displayName.trim().slice(0, 1) || 'U'}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-black">{displayName}</p>
                  <p className="mt-1 truncate text-xs text-zinc-500">{profile.email || 'Correo no disponible'}</p>
                  <span className="mt-2 inline-flex rounded-full border border-red-500/20 bg-red-500/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-red-400">
                    {getUserRole(profile) === 'admin' ? 'ADMINISTRADOR' : 'USUARIO'}
                  </span>
                </div>
              </div>

              <form onSubmit={handleSave} className="space-y-5">
                <div className="space-y-2">
                  <label htmlFor="preferred-brands" className="block text-[10px] font-black uppercase tracking-widest text-zinc-400">MARCAS PREFERIDAS</label>
                  <input
                    id="preferred-brands"
                    type="text"
                    value={preferredBrands}
                    onChange={event => setPreferredBrands(event.target.value)}
                    placeholder="Ej. Nike, Adidas, New Balance"
                    disabled={isSaving}
                    className="w-full rounded-xl border border-white/10 bg-zinc-900 px-4 py-3 text-sm font-bold text-white outline-none transition-colors placeholder:text-zinc-600 focus:border-red-600 disabled:opacity-60"
                  />
                  <p className="text-[10px] leading-relaxed text-zinc-500">Separa varias marcas con comas.</p>
                </div>

                <div className="space-y-2">
                  <label htmlFor="preferred-shoe-size" className="block text-[10px] font-black uppercase tracking-widest text-zinc-400">TALLA HABITUAL</label>
                  <input
                    id="preferred-shoe-size"
                    type="text"
                    value={preferredSize}
                    onChange={event => setPreferredSize(event.target.value)}
                    placeholder="Ej. 9 US"
                    disabled={isSaving}
                    className="w-full rounded-xl border border-white/10 bg-zinc-900 px-4 py-3 text-sm font-bold text-white outline-none transition-colors placeholder:text-zinc-600 focus:border-red-600 disabled:opacity-60"
                  />
                  <p className="text-[10px] leading-relaxed text-zinc-500">La talla se agrupa en estadísticas sin modificar el valor guardado.</p>
                </div>

                <div className="space-y-2">
                  <label htmlFor="profile-phone-number" className="block text-[10px] font-black uppercase tracking-widest text-zinc-400">NÚMERO DE TELÉFONO</label>
                  <input
                    id="profile-phone-number"
                    type="tel"
                    autoComplete="tel"
                    value={phoneNumber}
                    onChange={event => setPhoneNumber(event.target.value)}
                    placeholder="Ej. +1 555 123 4567"
                    disabled={isSaving}
                    className="w-full rounded-xl border border-white/10 bg-zinc-900 px-4 py-3 text-sm font-bold text-white outline-none transition-colors placeholder:text-zinc-600 focus:border-red-600 disabled:opacity-60"
                  />
                </div>

                <div className="space-y-3 pt-1">
                  <button type="submit" disabled={isSaving} className="w-full rounded-xl bg-red-600 px-4 py-3.5 text-[10px] font-black uppercase tracking-widest transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60">
                    {isSaving ? 'Guardando…' : 'GUARDAR CAMBIOS'}
                  </button>
                  <button type="button" onClick={handleSignOut} className="w-full rounded-xl border border-white/10 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-zinc-400 transition-colors hover:border-white/20 hover:text-white">
                    CERRAR SESIÓN
                  </button>
                </div>
              </form>
            </>
          )}

          {(errorMessage || successMessage) && (
            <p role="status" className={`text-center text-xs ${errorMessage ? 'text-red-400' : 'text-emerald-400'}`}>
              {errorMessage || successMessage}
            </p>
          )}
        </div>
      </section>
    </div>
  );
};

export default ProfileModal;