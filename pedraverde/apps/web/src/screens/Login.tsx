import { useEffect, useState, type FormEvent } from 'react';

function LoginBrand() {
  return (
    <div className="login-brand">
      <span className="brand-crest" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M16 4 26 8v7c0 6.3-4.4 10.5-10 13-5.6-2.5-10-6.7-10-13V8l10-4Z" /><path d="M19.8 10.5c-5.5.1-9 3.5-8.8 8.7 4.6.1 8.6-3.2 8.8-8.7Zm-8.1 9.2 7.2-7" /></svg></span>
      <span><strong>Pedraverde</strong><small>Hábitos que viram jornada</small></span>
    </div>
  );
}

export function Login() {
  const failed = new URLSearchParams(location.search).get('erro') === 'login';
  const deletedAccount = new URLSearchParams(location.search).get('conta') === 'excluida';
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [savedCodes, setSavedCodes] = useState(false);
  const [error, setError] = useState(failed ? 'Não foi possível entrar com Google. Tente de novo.' : '');
  const [message, setMessage] = useState(deletedAccount ? 'Conta excluída permanentemente. Todos os dados foram apagados.' : '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.has('conta')) {
      url.searchParams.delete('conta');
      history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : mode === 'recover' ? '/api/auth/recover' : '/api/auth/login';
      const body = mode === 'recover' ? { code: recoveryCode, newPassword: password } : { username, password };
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => null) as { error?: string; username?: string; recoveryCodes?: string[] } | null;
      if (!response.ok) {
        setError(result?.error ?? 'Não foi possível completar a solicitação. Tente novamente.');
        return;
      }
      if (mode === 'register' && result?.recoveryCodes?.length) {
        setRecoveryCodes(result.recoveryCodes);
        return;
      }
      if (mode === 'recover') {
        setUsername(result?.username ?? '');
        setPassword('');
        setRecoveryCode('');
        setMode('login');
        setMessage('Senha alterada. Entre com seu username e a nova senha.');
        return;
      }
      location.assign('/');
    } catch {
      setError('Sem conexão. Tente novamente.');
    } finally {
      setBusy(false);
    }
  };

  const guest = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/auth/guest', { method: 'POST' });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) {
        setError(result?.error ?? 'Não foi possível entrar como convidado.');
        return;
      }
      location.assign('/');
    } catch {
      setError('Sem conexão. Tente novamente.');
    } finally {
      setBusy(false);
    }
  };

  if (recoveryCodes) {
    return (
      <main className="login-page">
        <section className="login-card recovery-codes-card">
          <LoginBrand />
          <div className="login-intro">
            <p className="eyebrow">Guarde antes de continuar</p>
            <h1>Seus códigos de recuperação.</h1>
            <p>Cada código pode ser usado uma única vez para redefinir sua senha. Eles não poderão ser exibidos novamente.</p>
          </div>
          <label className="recovery-codes-label" htmlFor="recovery-codes">10 códigos · selecione e copie para um local seguro</label>
          <textarea id="recovery-codes" className="recovery-codes-list" readOnly rows={10} value={recoveryCodes.join('\n')} onFocus={(event) => event.currentTarget.select()} />
          <label className="codes-saved-check"><input type="checkbox" checked={savedCodes} onChange={(event) => setSavedCodes(event.target.checked)} /> Guardei estes códigos em um local seguro.</label>
          <button className="btn btn-primary login-submit" type="button" disabled={!savedCodes} onClick={() => location.assign('/')}>Concluir cadastro</button>
          <p className="login-footnote">Se perder os códigos, você poderá gerar outros em Ajustes enquanto ainda souber sua senha atual.</p>
        </section>
      </main>
    );
  }

  const title = mode === 'register' ? 'Crie seu caminho.' : mode === 'recover' ? 'Recupere seu acesso.' : 'Volte à sua jornada.';
  const formTitle = mode === 'register' ? 'Criar conta' : mode === 'recover' ? 'Redefinir senha' : 'Entrar com username';

  return (
    <main className="login-page">
      <section className="login-card">
        <LoginBrand />
        <div className="login-intro">
          <p className="eyebrow">Sua aventura começa aqui</p>
          <h1>{title}</h1>
          <p>Pequenos passos diários constroem grandes jornadas.</p>
        </div>
        {message && <p className="success-message" role="status">{message}</p>}
        {error && <p role="alert" className="app-error login-error">{error}</p>}

        <form className="login-form" onSubmit={submit}>
          <h2>{formTitle}</h2>
          {mode !== 'recover' && (
            <div className="field-group">
              <label htmlFor="login-username">Username</label>
              <input id="login-username" name="username" type="text" required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]{3,20}" autoCapitalize="none" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Seu username" />
              {mode === 'register' && <small className="field-hint">Escolha com cuidado: depois do cadastro, você poderá alterá-lo apenas uma vez em Ajustes.</small>}
            </div>
          )}
          {mode === 'recover' && (
            <div className="field-group">
              <label htmlFor="recovery-code">Código de recuperação</label>
              <input id="recovery-code" type="text" required maxLength={39} autoCapitalize="characters" autoComplete="off" value={recoveryCode} onChange={(event) => setRecoveryCode(event.target.value)} placeholder="ABCD-EF01-2345-6789-…" />
              <small className="field-hint">Cada código funciona uma vez; a recuperação encerra as outras sessões.</small>
            </div>
          )}
          <div className="field-group">
            <label htmlFor="login-password">{mode === 'recover' ? 'Nova senha' : 'Senha'}</label>
            <input id="login-password" name="password" type="password" required minLength={mode === 'login' ? 1 : 12} maxLength={128} autoComplete={mode === 'register' ? 'new-password' : mode === 'recover' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === 'recover' ? 'Pelo menos 12 caracteres' : 'Sua senha'} />
          </div>
          {mode === 'register' && <p className="field-hint password-hint">Use pelo menos 12 caracteres.</p>}
          <button className="btn btn-primary login-submit" type="submit" disabled={busy}>{busy ? 'Aguarde…' : mode === 'register' ? 'Criar conta' : mode === 'recover' ? 'Redefinir senha' : 'Entrar'}</button>
          {mode === 'login' && <button className="text-button" type="button" disabled={busy} onClick={() => { setMode('recover'); setError(''); setMessage(''); }}>Esqueci minha senha</button>}
          {mode !== 'recover' && <button className="text-button" type="button" disabled={busy} onClick={() => { setMode(mode === 'register' ? 'login' : 'register'); setError(''); setMessage(''); }}>{mode === 'register' ? 'Já tenho uma conta' : 'Criar uma conta com senha'}</button>}
          {mode === 'recover' && <button className="text-button" type="button" disabled={busy} onClick={() => { setMode('login'); setError(''); }}>Voltar ao login</button>}
        </form>

        {mode !== 'recover' && (
          <>
            <div className="login-separator" aria-hidden="true"><span>ou continue com</span></div>
            <div className="login-alternatives">
              <a className="btn btn-secondary" href="/api/auth/login"><span className="google-mark" aria-hidden="true">G</span> Google</a>
              <button className="btn btn-secondary" type="button" disabled={busy} onClick={guest}>{busy ? 'Aguarde…' : 'Convidado'}</button>
            </div>
            <p className="login-footnote">A conta de convidado fica neste navegador. Use o mesmo aparelho e navegador para encontrá-la novamente.</p>
          </>
        )}
      </section>
      <p className="login-motto">Uma jornada, um passo de cada vez.</p>
    </main>
  );
}
