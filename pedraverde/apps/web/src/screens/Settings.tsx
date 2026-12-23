import { useState } from 'react';
import type { App } from '../useApp';
import { applyTheme, currentTheme } from '../lib/theme';

export function Settings({ app }: { app: App }) {
  const [theme, setTheme] = useState(currentTheme);

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setTheme(next);
  };

  return (
    <>
      <h2>Ajustes</h2>
      <div className="row">
        <div className="nm">
          <b>Tema {theme === 'dark' ? 'escuro' : 'claro'}</b>
          <small>Vale para este aparelho.</small>
        </div>
        <button className="btn ghost" onClick={toggle}>
          Usar {theme === 'dark' ? 'claro' : 'escuro'}
        </button>
      </div>
      <div className="row">
        <div className="nm">
          <b>Conta</b>
          <small>Encerra a sessão neste aparelho.</small>
        </div>
        <button className="btn ghost" onClick={app.logout}>Sair</button>
      </div>
    </>
  );
}
