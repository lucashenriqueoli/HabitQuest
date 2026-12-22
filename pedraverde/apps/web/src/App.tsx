import { useState } from 'react';
import { useHabits } from './useHabits';
import { WEEKDAYS } from './lib/date';
import { XpBar } from './components/XpBar';
import { HabitRow } from './components/HabitRow';
import { HabitForm } from './components/HabitForm';

export default function App() {
  const { state, error, level, toggle, addHabit, removeHabit, reload } = useHabits();
  const [creating, setCreating] = useState(false);

  if (!state) {
    return (
      <main className="app">
        <p className="empty">{error || 'Carregando...'}</p>
        {error && <button className="btn" onClick={reload}>Tentar de novo</button>}
      </main>
    );
  }

  const visible = state.habits.filter((h) => h.days.includes(state.weekday));
  const [year, month, day] = state.today.split('-');

  return (
    <>
      <XpBar level={level.level} xpInLevel={level.xpInLevel} xpNeeded={level.xpNeeded} />
      <main className="app">
        <h2>Hábitos de hoje</h2>
        <p className="note">
          {WEEKDAYS[state.weekday]}, {day}/{month}/{year}
        </p>
        {error && <p className="note" role="alert">{error}</p>}
        {creating ? (
          <HabitForm
            onSubmit={async (h) => {
              // Só fecha o formulário se salvou; assim nada digitado se perde.
              if (await addHabit(h)) setCreating(false);
            }}
            onCancel={() => setCreating(false)}
          />
        ) : (
          <button className="btn" onClick={() => setCreating(true)}>Novo hábito</button>
        )}
        <div className="list">
          {visible.length ? (
            visible.map((h) => (
              <HabitRow
                key={h.id}
                habit={h}
                done={h.done}
                onToggle={() => toggle(h.id)}
                onRemove={() => removeHabit(h.id)}
              />
            ))
          ) : (
            <p className="empty">Nenhum hábito se repete hoje. Crie um para começar.</p>
          )}
        </div>
      </main>
    </>
  );
}
