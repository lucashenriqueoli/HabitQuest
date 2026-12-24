import { useState } from 'react';
import { useApp } from './useApp';
import { XpBar } from './components/XpBar';
import { Login } from './screens/Login';
import { Today } from './screens/Today';
import { Tasks } from './screens/Tasks';
import { Path } from './screens/Path';
import { Profile } from './screens/Profile';
import { Settings } from './screens/Settings';

const TABS = [
  ['today', '☀️', 'Hoje'],
  ['tasks', '🗒️', 'Tarefas'],
  ['path', '🗺️', 'Caminho'],
  ['profile', '🛡️', 'Perfil'],
  ['settings', '⚙️', 'Ajustes'],
] as const;

export default function App() {
  const app = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('today');
  const { state, error, level } = app;

  if (app.anonymous) return <Login />;

  if (!state) {
    return (
      <main className="app">
        <p className="empty">{error || 'Carregando...'}</p>
        {error && <button className="btn" onClick={app.reload}>Tentar de novo</button>}
      </main>
    );
  }

  return (
    <>
      {(tab === 'today' || tab === 'tasks') && (
        <XpBar level={level.level} xpInLevel={level.xpInLevel} xpNeeded={level.xpNeeded} />
      )}
      <main className="app">
        {error && <p className="late" role="alert">{error}</p>}
        {tab === 'today' && <Today app={app} state={state} />}
        {tab === 'tasks' && <Tasks app={app} state={state} />}
        {tab === 'path' && <Path level={level.level} />}
        {tab === 'profile' && <Profile app={app} state={state} />}
        {tab === 'settings' && <Settings app={app} />}
      </main>
      <nav className="tabs">
        {TABS.map(([id, icon, label]) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => {
              app.showError(''); // erro de uma aba não acompanha para outra
              setTab(id);
            }}>
            <span aria-hidden="true">{icon}</span>
            {label}
          </button>
        ))}
      </nav>
    </>
  );
}
