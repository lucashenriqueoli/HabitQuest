import { useState } from 'react';
import type { App } from '../useApp';
import { applyTheme, currentTheme } from '../lib/theme';

export function Settings({ app }: { app: App }) {
  const [theme, setTheme] = useState(currentTheme);


  return (
    <div className="screen settings-screen">
      <header className="screen-heading"><div><p className="eyebrow">Personalize sua experiência</p><h1>Ajustes</h1><p className="screen-subtitle">Preferências deste aparelho e da sua conta.</p></div></header>
      <section className="settings-card" aria-labelledby="appearance-title">
        <div className="settings-card-copy"><span className="settings-icon" aria-hidden="true">◐</span><div><h2 id="appearance-title">Aparência</h2><p>O tema fica salvo neste aparelho.</p></div></div>
        <div className="theme-switch" role="group" aria-label="Escolher tema">
          <button type="button" aria-pressed={theme === 'light'} className={theme === 'light' ? 'selected' : ''} onClick={() => { applyTheme('light'); setTheme('light'); }}>Claro</button>
          <button type="button" aria-pressed={theme === 'dark'} className={theme === 'dark' ? 'selected' : ''} onClick={() => { applyTheme('dark'); setTheme('dark'); }}>Escuro</button>
        </div>
      </section>
      <section className="settings-card" aria-labelledby="account-title">
        <div className="settings-card-copy"><span className="settings-icon" aria-hidden="true">⌑</span><div><h2 id="account-title">Sessão</h2><p>Encerre o acesso neste navegador.</p></div></div>
        <button className="btn btn-secondary" type="button" onClick={app.logout}>Sair da conta</button>
      </section>
    </div>
  );
}
