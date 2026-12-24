import { useState, type FormEvent } from 'react';

export function Login() {
  const failed = new URLSearchParams(location.search).get('erro') === 'login';
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(failed ? 'Não foi possível entrar com Google. Tente de novo.' : '');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/auth/${mode === 'register' ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) {
        setError(result?.error ?? 'Não foi possível entrar. Tente novamente.');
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

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand">
          <span className="brand-crest" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M16 4 26 8v7c0 6.3-4.4 10.5-10 13-5.6-2.5-10-6.7-10-13V8l10-4Z" /><path d="M19.8 10.5c-5.5.1-9 3.5-8.8 8.7 4.6.1 8.6-3.2 8.8-8.7Zm-8.1 9.2 7.2-7" /></svg></span>
          <span><strong>Pedraverde</strong><small>Hábitos que viram jornada</small></span>
        </div>
        <div className="login-intro">
          <p className="eyebrow">Sua aventura começa aqui</p>
          <h1>{mode === 'register' ? 'Crie seu caminho.' : 'Volte à sua jornada.'}</h1>
          <p>Pequenos passos diários constroem grandes jornadas.</p>
        </div>
        {error && <p role="alert" className="app-error login-error">{error}</p>}

        <form className="login-form" onSubmit={submit}>
          <h2>{mode === 'register' ? 'Criar conta' : 'Entrar com username'}</h2>
          <div className="field-group">
            <label htmlFor="login-username">Username</label>
            <input id="login-username" name="username" type="text" required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]{3,20}" autoCapitalize="none" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Seu username" />
            {mode === 'register' && <small className="field-hint">Escolha com cuidado: depois do cadastro, você poderá alterá-lo apenas uma vez em Ajustes.</small>}
          </div>
          <div className="field-group">
            <label htmlFor="login-password">Senha</label>
            <input id="login-password" name="password" type="password" required minLength={mode === 'register' ? 12 : 1} maxLength={128} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Sua senha" />
          </div>
          {mode === 'register' && <p className="field-hint password-hint">Use pelo menos 12 caracteres. Por segurança, não há recuperação de senha.</p>}
          <button className="btn btn-primary login-submit" type="submit" disabled={busy}>{busy ? 'Aguarde…' : mode === 'register' ? 'Criar conta' : 'Entrar'}</button>
          <button className="text-button" type="button" disabled={busy} onClick={() => { setMode(mode === 'register' ? 'login' : 'register'); setError(''); }}>
            {mode === 'register' ? 'Já tenho uma conta' : 'Criar uma conta com senha'}
          </button>
        </form>

        <div className="login-separator" aria-hidden="true"><span>ou continue com</span></div>
        <div className="login-alternatives">
          <a className="btn btn-secondary" href="/api/auth/login"><span className="google-mark" aria-hidden="true">G</span> Google</a>
          <button className="btn btn-secondary" type="button" disabled={busy} onClick={guest}>{busy ? 'Aguarde…' : 'Convidado'}</button>
        </div>
        <p className="login-footnote">A conta de convidado fica neste navegador. Use o mesmo aparelho e navegador para encontrá-la novamente.</p>
      </section>
      <p className="login-motto">Uma jornada, um passo de cada vez.</p>
    </main>
  );
}
