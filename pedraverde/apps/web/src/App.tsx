import { useState } from 'react';
import { useApp } from './useApp';
import { XpBar } from './components/XpBar';
import { Login } from './screens/Login';
import { Today } from './screens/Today';
import { Tasks } from './screens/Tasks';

const TABS = [
  ['today', '☀️', 'Hoje'],
  ['tasks', '🗒️', 'Tarefas'],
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
      <XpBar level={level.level} xpInLevel={level.xpInLevel} xpNeeded={level.xpNeeded} />
      <main className="app">
        <div className="user">
          <span>{state.user.name}</span>
          <button className="del" onClick={app.logout}>Sair</button>
        </div>
        {error && <p className="late" role="alert">{error}</p>}
        {tab === 'today' ? <Today app={app} state={state} /> : <Tasks app={app} state={state} />}
      </main>
      <nav className="tabs">
        {TABS.map(([id, icon, label]) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
            <span aria-hidden="true">{icon}</span>
            {label}
          </button>
        ))}
      </nav>
    </>
  );
}
