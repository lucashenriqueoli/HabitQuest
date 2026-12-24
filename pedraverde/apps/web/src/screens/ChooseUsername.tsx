import { useState, type FormEvent } from 'react';
import { USERNAME_PATTERN } from '@pedraverde/shared';
import type { App } from '../useApp';

export function ChooseUsername({ app }: { app: App }) {
  const [username, setUsername] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    await app.setUsername(username);
    setSaving(false);
  };

  return (
    <main className="login-page username-setup-page">
      <section className="login-card username-setup-card">
        <div className="login-brand">
          <span className="brand-crest" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M16 4 26 8v7c0 6.3-4.4 10.5-10 13-5.6-2.5-10-6.7-10-13V8l10-4Z" /><path d="M19.8 10.5c-5.5.1-9 3.5-8.8 8.7 4.6.1 8.6-3.2 8.8-8.7Zm-8.1 9.2 7.2-7" /></svg></span>
          <span><strong>Pedraverde</strong><small>Hábitos que viram jornada</small></span>
        </div>
        <div className="login-intro">
          <p className="eyebrow">Antes de começar</p>
          <h1>Escolha seu username.</h1>
          <p>Ele identifica seu aventureiro no Pedraverde. Você poderá alterá-lo uma única vez em Ajustes.</p>
        </div>
        {app.error && <p className="app-error" role="alert">{app.error}</p>}
        <form className="login-form" onSubmit={submit}>
          <div className="field-group">
            <label htmlFor="initial-username">Username</label>
            <input id="initial-username" autoFocus type="text" required minLength={3} maxLength={20} pattern={USERNAME_PATTERN} autoCapitalize="none" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Ex.: aventureiro_01" />
            <small className="field-hint">3 a 20 letras sem acento, números ou _.</small>
          </div>
          <button className="btn btn-primary login-submit" type="submit" disabled={saving}>{saving ? 'Salvando…' : 'Continuar'}</button>
        </form>
      </section>
    </main>
  );
}
