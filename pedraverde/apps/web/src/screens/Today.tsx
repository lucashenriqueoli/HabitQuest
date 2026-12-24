import { useState } from 'react';
import type { AppState, Habit } from '@pedraverde/shared';
import type { App } from '../useApp';
import { WEEKDAYS } from '../lib/date';
import { HabitRow } from '../components/HabitRow';
import { HabitForm } from '../components/HabitForm';

export function Today({ app, state }: { app: App; state: AppState }) {
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const visible = state.habits.filter((habit) => habit.days.includes(state.weekday));
  const done = visible.filter((habit) => habit.done).length;
  const [year, month, day] = state.today.split('-');
  const dateLabel = `${WEEKDAYS[state.weekday]}, ${day}/${month}/${year}`;

  const save = async (habit: Omit<Habit, 'id'>) => {
    const saved = editingId
      ? await app.updateHabit(editingId, habit)
      : await app.addHabit(habit);
    if (saved) {
      setCreating(false);
      setEditingId(null);
    }
    return saved;
  };

  return (
    <div className="screen today-screen">
      <header className="screen-heading">
        <div>
          <p className="eyebrow">Seu diário de jornada</p>
          <h1>Hoje</h1>
          <p className="screen-subtitle">{dateLabel}</p>
        </div>
        {visible.length > 0 && (
          <div className="today-summary" aria-label={`${done} de ${visible.length} hábitos concluídos`}>
            <strong>{done}<span>/{visible.length}</span></strong>
            <small>concluídos</small>
          </div>
        )}
      </header>

      {visible.length > 0 && (
        <div className="today-progress">
          <progress className="bar" aria-label="Hábitos concluídos hoje" value={done} max={visible.length}>{done}/{visible.length}</progress>
          <span>{done === visible.length ? 'Todos os hábitos de hoje concluídos' : 'Um passo de cada vez'}</span>
        </div>
      )}

      <div className="section-toolbar">
        <div>
          <h2>Hábitos de hoje</h2>
          <p className="note">Marque cada hábito quando terminar.</p>
        </div>
        {!creating && !editingId && <button className="btn btn-primary" type="button" onClick={() => setCreating(true)}>＋ <span>Novo hábito</span></button>}
      </div>

      {(creating || editingId) && (
        <HabitForm
          key={editingId ?? 'new-habit'}
          initial={editingId ? visible.find((habit) => habit.id === editingId) : undefined}
          onSubmit={save}
          onCancel={() => { setCreating(false); setEditingId(null); }}
        />
      )}

      <div className="habit-list">
        {visible.length ? visible.filter((habit) => habit.id !== editingId).map((habit) => (
          <HabitRow
            key={habit.id}
            habit={habit}
            done={habit.done}
            onToggle={() => app.toggleHabit(habit.id, !habit.done)}
            onEdit={() => { setCreating(false); setEditingId(habit.id); }}
            onRemove={() => app.removeHabit(habit.id)}
          />
        )) : (
          <div className="empty-panel">
            <span className="empty-mark" aria-hidden="true">✦</span>
            <h3>Um dia para começar</h3>
            <p>Nenhum hábito está marcado para hoje. Você pode criar um novo ou aproveitar o dia para descansar.</p>
            {!creating && <button className="btn btn-secondary" type="button" onClick={() => setCreating(true)}>Criar um hábito</button>}
          </div>
        )}
      </div>
    </div>
  );
}
