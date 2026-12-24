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
    <main className="app login">
      <h1>Pedraverde</h1>
      <p>Cumpra seus hábitos e tarefas, ganhe experiência e avance na sua jornada.</p>
      {error && <p role="alert" className="late">{error}</p>}

      <section className="login-options" aria-label="Opções de acesso">
        <form className="login-form" onSubmit={submit}>
          <h2>{mode === 'register' ? 'Criar conta' : 'Entrar com username'}</h2>
          <label htmlFor="login-username">Username</label>
          <input
            id="login-username"
            name="username"
            type="text"
            required
            minLength={3}
            maxLength={20}
            pattern="[A-Za-z0-9_]{3,20}"
            autoCapitalize="none"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
          <label htmlFor="login-password">Senha</label>
          <input
            id="login-password"
            name="password"
            type="password"
            required
            minLength={mode === 'register' ? 12 : 1}
            maxLength={128}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {mode === 'register' && <small className="note">Use uma senha de pelo menos 12 caracteres. Ela não poderá ser recuperada se você esquecer.</small>}
          <button className="btn" type="submit" disabled={busy}>
            {busy ? 'Aguarde…' : mode === 'register' ? 'Criar conta' : 'Entrar'}
          </button>
          <button
            className="text-button"
            type="button"
            disabled={busy}
            onClick={() => {
              setMode(mode === 'register' ? 'login' : 'register');
              setError('');
            }}
          >
            {mode === 'register' ? 'Já tenho uma conta' : 'Criar uma conta com senha'}
          </button>
        </form>

        <div className="login-separator" aria-hidden="true"><span>ou</span></div>
        <a className="btn ghost login-google" href="/api/auth/login">Entrar com Google</a>
        <button className="btn ghost login-guest" type="button" disabled={busy} onClick={guest}>
          {busy ? 'Aguarde…' : 'Continuar como convidado'}
        </button>
        <small className="note">A conta de convidado fica neste navegador. Use o mesmo aparelho e navegador para voltar a ela.</small>
      </section>
    </main>
  );
}
