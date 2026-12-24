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
  const [currentPassword, setCurrentPassword] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [savedCodes, setSavedCodes] = useState(false);
  const [recoveryError, setRecoveryError] = useState('');
  const [rotatingCodes, setRotatingCodes] = useState(false);
  const [revokingSessions, setRevokingSessions] = useState(false);
  const [sessionMessage, setSessionMessage] = useState('');
  const [sessionError, setSessionError] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState(() => {
    const code = new URLSearchParams(location.search).get('erro');
    if (code === 'delete-google-reauth') return 'O Google não confirmou uma autenticação recente. Saia da conta Google neste navegador e tente de novo.';
    if (code === 'delete-cancelled') return 'A exclusão foi cancelada; seus dados continuam salvos.';
    return '';
  });
  const { user } = state;

  useEffect(() => setUsername(user.username), [user.username]);

  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.has('erro') || url.searchParams.has('tab')) {
      url.searchParams.delete('erro');
      url.searchParams.delete('tab');
      history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  const revokeOtherSessions = async () => {
    setRevokingSessions(true);
    setSessionError('');
    setSessionMessage('');
    try {
      const response = await fetch('/api/account/sessions/revoke', { method: 'POST' });
      const result = await response.json().catch(() => null) as { error?: string; endedSessions?: number } | null;
      if (!response.ok) {
        setSessionError(result?.error ?? 'Não foi possível encerrar as outras sessões.');
        return;
      }
      setSessionMessage(result?.endedSessions ? 'As outras sessões foram encerradas.' : 'Não havia outras sessões ativas.');
    } catch {
      setSessionError('Sem conexão. Tente novamente.');
    } finally {
      setRevokingSessions(false);
    }
  };

  const deleteAccount = async (event: FormEvent) => {
    event.preventDefault();
    setDeletingAccount(true);
    setDeleteError('');
    try {
      const response = await fetch(user.authKind === 'google' ? '/api/account/delete/google' : '/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation: deleteConfirmation, ...(user.authKind === 'password' ? { password: deletePassword } : {}) }),
      });
      if (user.authKind === 'google' && response.ok) {
        const result = await response.json() as { authorizationUrl: string };
        location.assign(result.authorizationUrl);
        return;
      }
      if (response.status === 204) {
        location.assign('/?conta=excluida');
        return;
      }
      const result = await response.json().catch(() => null) as { error?: string } | null;
      setDeleteError(result?.error ?? 'Não foi possível excluir a conta.');
    } catch {
      setDeleteError('Sem conexão. Tente novamente.');
    } finally {
      setDeletingAccount(false);
    }
  };

  const rotateCodes = async (event: FormEvent) => {
    event.preventDefault();
    setRotatingCodes(true);
    setRecoveryError('');
    try {
      const response = await fetch('/api/security/recovery-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: currentPassword }),
      });
      const result = await response.json().catch(() => null) as { error?: string; recoveryCodes?: string[] } | null;
      if (!response.ok || !result?.recoveryCodes) {
        setRecoveryError(result?.error ?? 'Não foi possível gerar códigos agora.');
        return;
      }
      setRecoveryCodes(result.recoveryCodes);
      setSavedCodes(false);
      setCurrentPassword('');
    } catch {
      setRecoveryError('Sem conexão. Tente novamente.');
    } finally {
      setRotatingCodes(false);
    }
  };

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

      <section className="settings-card recovery-settings" aria-labelledby="recovery-title">
        <div className="settings-card-copy"><span className="settings-icon" aria-hidden="true">✳</span><div><h2 id="recovery-title">Recuperação da conta</h2><p>Códigos de uso único para redefinir sua senha se esquecê-la.</p></div></div>
        {user.authKind === 'password' ? (recoveryCodes ? (
          <div className="recovery-code-panel">
            <p className="username-warning">Este novo conjunto invalida todos os códigos anteriores. Guarde-o agora; depois não será possível exibi-lo novamente.</p>
            <label htmlFor="settings-recovery-codes">10 códigos de recuperação</label>
            <textarea id="settings-recovery-codes" className="recovery-codes-list" readOnly rows={10} value={recoveryCodes.join('\n')} onFocus={(event) => event.currentTarget.select()} />
            <label className="codes-saved-check"><input type="checkbox" checked={savedCodes} onChange={(event) => setSavedCodes(event.target.checked)} /> Guardei estes códigos em um local seguro.</label>
            <button className="btn btn-secondary" type="button" disabled={!savedCodes} onClick={() => { setRecoveryCodes(null); setSavedCodes(false); }}>Ocultar códigos</button>
          </div>
        ) : (
          <form className="recovery-code-form" onSubmit={rotateCodes}>
            <p className="field-hint">Gere seu primeiro conjunto aqui se a conta já existia. Ao gerar novamente, os códigos anteriores deixam de valer. Informe sua senha atual para confirmar.</p>
            <div className="field-group"><label htmlFor="recovery-current-password">Senha atual</label><input id="recovery-current-password" type="password" required maxLength={128} autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></div>
            {recoveryError && <p className="app-error" role="alert">{recoveryError}</p>}
            <button className="btn btn-secondary" type="submit" disabled={rotatingCodes}>{rotatingCodes ? 'Gerando…' : 'Gerar novos códigos'}</button>
          </form>
        )) : (
          <p className="field-hint recovery-unavailable">{user.authKind === 'google' ? 'A recuperação desta conta é feita pela sua conta Google.' : 'Contas convidadas dependem do cookie deste navegador e não podem usar códigos de recuperação.'}</p>
        )}
      </section>

      <section className="settings-card settings-card-column" aria-labelledby="session-title">
        <div className="settings-card-copy"><span className="settings-icon" aria-hidden="true">⌑</span><div><h2 id="session-title">Sessões</h2><p>Encerre o acesso em outros aparelhos ou saia deste navegador.</p></div></div>
        <div className="account-actions">
          <button className="btn btn-secondary" type="button" onClick={revokeOtherSessions} disabled={revokingSessions}>
            {revokingSessions ? 'Encerrando…' : 'Encerrar outras sessões'}
          </button>
          <button className="btn btn-secondary" type="button" onClick={app.logout}>Sair da conta</button>
        </div>
        {sessionMessage && <p className="success-message" role="status">{sessionMessage}</p>}
        {sessionError && <p className="app-error" role="alert">{sessionError}</p>}
      </section>

      <section className="settings-card settings-card-column danger-settings" aria-labelledby="delete-title">
        <div className="settings-card-copy">
          <span className="settings-icon" aria-hidden="true">⚠</span>
          <div>
            <h2 id="delete-title">Excluir conta</h2>
            <p>Apaga permanentemente sua conta, hábitos, tarefas e todas as sessões. Não é possível desfazer.</p>
          </div>
        </div>
        <form className="delete-account-form" onSubmit={deleteAccount}>
          <div className="field-group">
            <label htmlFor="delete-confirmation">Digite APAGAR para confirmar</label>
            <input
              id="delete-confirmation"
              type="text"
              required
              autoComplete="off"
              value={deleteConfirmation}
              onChange={(event) => setDeleteConfirmation(event.target.value)}
              placeholder="APAGAR"
            />
          </div>
          {user.authKind === 'password' && (
            <div className="field-group">
              <label htmlFor="delete-password">Senha atual</label>
              <input
                id="delete-password"
                type="password"
                required
                maxLength={128}
                autoComplete="current-password"
                value={deletePassword}
                onChange={(event) => setDeletePassword(event.target.value)}
              />
            </div>
          )}
          <p className="field-hint">
            {user.authKind === 'google'
              ? 'Você será levado ao Google para confirmar sua identidade e voltará para concluir a exclusão.'
              : user.authKind === 'password'
                ? 'Sua senha atual confirma que é você. Todos os dados serão apagados imediatamente.'
                : 'A conta convidada e seus dados serão apagados deste navegador; não será possível recuperá-la.'}
          </p>
          {deleteError && <p className="app-error" role="alert">{deleteError}</p>}
          <button
            className="btn btn-danger"
            type="submit"
            disabled={deletingAccount || deleteConfirmation !== 'APAGAR' || (user.authKind === 'password' && !deletePassword)}
          >
            {deletingAccount ? 'Excluindo…' : user.authKind === 'google' ? 'Confirmar no Google e excluir' : 'Excluir minha conta permanentemente'}
          </button>
        </form>
      </section>
    </div>
  );
}
