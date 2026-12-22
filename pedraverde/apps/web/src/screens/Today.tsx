import { useState } from 'react';
import type { AppState } from '@pedraverde/shared';
import type { App } from '../useApp';
import { WEEKDAYS } from '../lib/date';
import { HabitRow } from '../components/HabitRow';
import { HabitForm } from '../components/HabitForm';

export function Today({ app, state }: { app: App; state: AppState }) {
  const [creating, setCreating] = useState(false);
  const visible = state.habits.filter((h) => h.days.includes(state.weekday));
  const [year, month, day] = state.today.split('-');

  return (
    <>
      <h2>Hábitos de hoje</h2>
      <p className="note">
        {WEEKDAYS[state.weekday]}, {day}/{month}/{year}
      </p>
      {creating ? (
        <HabitForm
          onSubmit={async (h) => {
            // Só fecha o formulário se salvou; assim nada digitado se perde.
            if (await app.addHabit(h)) setCreating(false);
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
              onToggle={() => app.toggleHabit(h.id, !h.done)}
              onRemove={() => app.removeHabit(h.id)}
            />
          ))
        ) : (
          <p className="empty">Nenhum hábito se repete hoje. Crie um para começar.</p>
        )}
      </div>
    </>
  );
}
