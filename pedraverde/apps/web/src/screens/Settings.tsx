import { useEffect, useState, type FormEvent } from 'react';
import { USERNAME_PATTERN, type AppState } from '@pedraverde/shared';
import type { App } from '../useApp';
import { applyTheme, currentTheme } from '../lib/theme';

export function Settings({ app, state }: { app: App; state: AppState }) {
  const [theme, setTheme] = useState(currentTheme);
  const [username, setUsername] = useState(state.user.username);
  const [confirmingUsername, setConfirmingUsername] = useState(false);
  const [savingUsername, setSavingUsername] = useState(false);
  const [usernameSaved, setUsernameSaved] = useState(false);
  const { user } = state;

  useEffect(() => setUsername(user.username), [user.username]);

  const submitUsername = async (event: FormEvent) => {
    event.preventDefault();
    if (!confirmingUsername) {
      setConfirmingUsername(true);
      return;
    }
    setSavingUsername(true);
    const saved = await app.setUsername(username);
    setSavingUsername(false);
    if (saved) {
      setUsernameSaved(true);
      setConfirmingUsername(false);
    }
  };

  const chooseTheme = (next: 'light' | 'dark') => {
    applyTheme(next);
    setTheme(next);
  };

  return (
    <div className="screen settings-screen">
      <header className="screen-heading"><div><p className="eyebrow">Personalize sua experiência</p><h1>Ajustes</h1><p className="screen-subtitle">Preferências deste aparelho e da sua conta.</p></div></header>

      <section className="settings-card" aria-labelledby="appearance-title">
        <div className="settings-card-copy"><span className="settings-icon" aria-hidden="true">◐</span><div><h2 id="appearance-title">Aparência</h2><p>O tema fica salvo neste aparelho.</p></div></div>
        <div className="theme-switch" role="group" aria-label="Escolher tema">
          <button type="button" aria-pressed={theme === 'light'} className={theme === 'light' ? 'selected' : ''} onClick={() => chooseTheme('light')}>Claro</button>
          <button type="button" aria-pressed={theme === 'dark'} className={theme === 'dark' ? 'selected' : ''} onClick={() => chooseTheme('dark')}>Escuro</button>
        </div>
      </section>

      <section className="settings-card username-settings" aria-labelledby="username-title">
        <div className="settings-card-copy"><span className="settings-icon" aria-hidden="true">@</span><div><h2 id="username-title">Username</h2><p>É assim que seu aventureiro aparece no app.</p></div></div>
        {user.authKind === 'guest' ? (
          <div className="locked-username"><strong>{user.username}</strong><small>Identificador automático desta conta convidada. Não pode ser alterado.</small></div>
        ) : user.usernameChangeUsed ? (
          <div className="locked-username"><strong>{user.username}</strong><small>Você já usou a única alteração permitida.</small></div>
        ) : (
          <form className="username-change-form" onSubmit={submitUsername}>
            <div className="field-group">
              <label htmlFor="settings-username">Seu username</label>
              <input id="settings-username" type="text" required pattern={USERNAME_PATTERN} title="De 3 a 20 letras sem acento, números ou _" minLength={3} maxLength={20} autoCapitalize="none" value={username} onChange={(event) => { setUsername(event.target.value); setConfirmingUsername(false); setUsernameSaved(false); }} />
              <small className="field-hint">
                {user.authKind === 'password'
                  ? 'Você pode alterar este username uma única vez. Ele também será seu novo nome de login.'
                  : 'Você pode alterar este username uma única vez depois de escolhê-lo.'}
              </small>
            </div>
            {confirmingUsername && <p className="username-warning" role="status">Esta mudança é permanente e não poderá ser desfeita. Confirme para continuar.</p>}
            <div className="form-actions">
              <button className="btn btn-primary" type="submit" disabled={savingUsername}>{savingUsername ? 'Salvando…' : confirmingUsername ? 'Confirmar alteração única' : 'Alterar username'}</button>
              {confirmingUsername && <button className="btn btn-secondary" type="button" onClick={() => setConfirmingUsername(false)}>Cancelar</button>}
              {usernameSaved && <span className="save-confirmation" role="status">Username atualizado ✓</span>}
            </div>
          </form>
        )}
      </section>

      <section className="settings-card" aria-labelledby="account-title">
        <div className="settings-card-copy"><span className="settings-icon" aria-hidden="true">⌑</span><div><h2 id="account-title">Sessão</h2><p>Encerre o acesso neste navegador.</p></div></div>
        <button className="btn btn-secondary" type="button" onClick={app.logout}>Sair da conta</button>
      </section>
    </div>
  );
}
