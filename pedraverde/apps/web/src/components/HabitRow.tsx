import { useState } from 'react';
import { XP_BY_DIFFICULTY, type Habit } from '@pedraverde/shared';

const LABEL = { easy: 'Fácil', medium: 'Médio', hard: 'Difícil' } as const;

interface Props {
  habit: Habit;
  done: boolean;
  onToggle: () => void;
  onRemove: () => void;
}

export function HabitRow({ habit, done, onToggle, onRemove }: Props) {
  const [armed, setArmed] = useState(false);
  const style = habit.color
    ? { background: `${habit.color}38`, borderColor: habit.color }
    : undefined;

  return (
    <div className={`row${done ? ' done' : ''}`} style={style}>
      <input
        className="chk"
        type="checkbox"
        checked={done}
        onChange={onToggle}
        aria-label={`Marcar ${habit.name}`}
      />
      <div className="nm">
        <b>{habit.name}</b>
        {habit.description && <small>{habit.description}</small>}
      </div>
      <span className={`tag t-${habit.difficulty}`}>
        {LABEL[habit.difficulty]} +{XP_BY_DIFFICULTY[habit.difficulty]}
      </span>
      {armed ? (
        <button className="del arm" onClick={onRemove}>Excluir?</button>
      ) : (
        <button className="del" aria-label={`Excluir ${habit.name}`} onClick={() => setArmed(true)}>
          🗑️
        </button>
      )}
    </div>
  );
}
