import { useState } from 'react';
import { useApp } from './useApp';
import { XpBar } from './components/XpBar';
import { Login } from './screens/Login';
import { ChooseUsername } from './screens/ChooseUsername';
import { Today } from './screens/Today';
import { Tasks } from './screens/Tasks';
import { Path } from './screens/Path';
import { Profile } from './screens/Profile';
import { Settings } from './screens/Settings';

const TABS = [
  ['today', 'Hoje'],
  ['tasks', 'Tarefas'],
  ['path', 'Caminho'],
  ['profile', 'Perfil'],
  ['settings', 'Ajustes'],
] as const;

type Tab = (typeof TABS)[number][0];

function NavIcon({ name }: { name: Tab }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {name === 'today' && <g {...common}><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></g>}
      {name === 'tasks' && <g {...common}><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 9h8M8 13h8M8 17h5" /></g>}
      {name === 'path' && <g {...common}><path d="M5 19c3-1 2-5 5-6s5 1 5-3 2-4 4-5" /><circle cx="5" cy="19" r="2" /><circle cx="19" cy="5" r="2" /><circle cx="14" cy="10" r="1.7" /></g>}
      {name === 'profile' && <g {...common}><path d="M12 3 19 6v5c0 5-3.3 8.2-7 10-3.7-1.8-7-5-7-10V6l7-3Z" /><path d="M9 11a3 3 0 1 0 6 0 3 3 0 0 0-6 0Zm-2 6c.8-1.5 2.5-2.3 5-2.3s4.2.8 5 2.3" /></g>}
      {name === 'settings' && <g {...common}><path d="M4 7h8m4 0h4M4 17h3m4 0h9" /><circle cx="14" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></g>}
    </svg>
  );
}

export default function App() {
  const app = useApp();
  const [tab, setTab] = useState<Tab>(() => (
    new URLSearchParams(location.search).get('tab') === 'settings' ? 'settings' : 'today'
  ));
  const { state, error, level } = app;

  if (app.anonymous) return <Login />;

  if (state?.user.authKind === 'google' && !state.user.username) {
    return <ChooseUsername app={app} />;
  }

  if (!state) {
    return (
      <main className="startup-state">
        <div className="brand-crest" aria-hidden="true">P</div>
        <p>{error || 'Preparando sua jornada…'}</p>
        {error && <button className="btn btn-primary" type="button" onClick={app.reload}>Tentar novamente</button>}
      </main>
    );
  }

  return (
    <div className="app-shell">
      <header className="app-topbar">
        <a className="brand-lockup" href="/" aria-label="Pedraverde, início" onClick={(event) => { event.preventDefault(); setTab('today'); }}>
          <span className="brand-crest" aria-hidden="true">
            <svg viewBox="0 0 32 32"><path d="M16 4 26 8v7c0 6.3-4.4 10.5-10 13-5.6-2.5-10-6.7-10-13V8l10-4Z" /><path d="M19.8 10.5c-5.5.1-9 3.5-8.8 8.7 4.6.1 8.6-3.2 8.8-8.7Zm-8.1 9.2 7.2-7" /></svg>
          </span>
          <span className="brand-copy"><strong>Pedraverde</strong><small>Hábitos que viram jornada</small></span>
        </a>
        <span className="topbar-note"><span className="online-dot" /> Sua jornada, no seu ritmo</span>
      </header>

      <div className="app-layout">
        <nav className="tabs app-nav" aria-label="Navegação principal">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => {
              app.showError('');
              setTab(id);
            }}>
              <NavIcon name={id} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <section className="workspace">
          {(tab === 'today' || tab === 'tasks') && (
            <XpBar level={level.level} xpInLevel={level.xpInLevel} xpNeeded={level.xpNeeded} />
          )}
          <main className="app">
            {error && <p className="app-error" role="alert">{error}</p>}
            {tab === 'today' && <Today app={app} state={state} />}
            {tab === 'tasks' && <Tasks app={app} state={state} />}
            {tab === 'path' && <Path level={level.level} />}
            {tab === 'profile' && <Profile app={app} state={state} />}
            {tab === 'settings' && <Settings app={app} state={state} />}
          </main>
        </section>
      </div>
    </div>
  );
}
