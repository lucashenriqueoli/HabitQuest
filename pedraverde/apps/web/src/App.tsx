import { useState } from 'react';
import { useHabits } from './useHabits';
import { WEEKDAYS } from './lib/date';
import { XpBar } from './components/XpBar';
import { HabitRow } from './components/HabitRow';
import { HabitForm } from './components/HabitForm';

export default function App() {
  const { habits, todayLog, level, toggle, addHabit, removeHabit } = useHabits();
  const [creating, setCreating] = useState(false);
  const now = new Date();
  const visible = habits.filter((h) => h.days.includes(now.getDay()));

  return (
    <>
      <XpBar level={level.level} xpInLevel={level.xpInLevel} xpNeeded={level.xpNeeded} />
      <main className="app">
        <h2>Hábitos de hoje</h2>
        <p className="note">
          {WEEKDAYS[now.getDay()]}, {now.toLocaleDateString('pt-BR')}
        </p>
        {creating ? (
          <HabitForm
            onSubmit={(h) => {
              addHabit(h);
              setCreating(false);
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
                done={todayLog[h.id]?.done ?? false}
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
