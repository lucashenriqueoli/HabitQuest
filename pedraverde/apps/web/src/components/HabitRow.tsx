import { XP_BY_DIFFICULTY, type HabitToday } from '@pedraverde/shared';
import { DeleteButton } from './DeleteButton';

const LABEL = { easy: 'Fácil', medium: 'Médio', hard: 'Difícil' } as const;
const COLOR_CLASS: Record<string, string> = {
  '#c4553a': 'habit-color-1',
  '#e3a63a': 'habit-color-2',
  '#5f9a6b': 'habit-color-3',
  '#6fa3c4': 'habit-color-4',
  '#b58ae0': 'habit-color-5',
  '#d96fa0': 'habit-color-6',
};

interface Props {
  habit: HabitToday;
  done: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onRemove: () => void;
}

export function HabitRow({ habit, done, onToggle, onEdit, onRemove }: Props) {
  const colorClass = COLOR_CLASS[habit.color] ?? '';

  return (
    <article className={`row habit-row${done ? ' done' : ''}${colorClass ? ` ${colorClass}` : ''}`}>
      <label className="check-control">
        <input type="checkbox" checked={done} onChange={onToggle} aria-label={`Marcar ${habit.name} como concluído`} />
        <span className="custom-check" aria-hidden="true" />
      </label>
      <div className="nm">
        <b>{habit.name}</b>
        {habit.description && <small>{habit.description}</small>}
      </div>
      <span className={`tag t-${habit.difficulty}`}>{LABEL[habit.difficulty]} <span aria-hidden="true">·</span> {habit.xp > 0 ? `${habit.xp} XP recebido` : `+${XP_BY_DIFFICULTY[habit.difficulty]} XP`}</span>
      <div className="row-actions">
        <button className="icon-button" type="button" aria-label={`Editar ${habit.name}`} title="Editar hábito" onClick={onEdit}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15.5 5.5 3 3M4 20l4.2-.8L19 7.4a2.1 2.1 0 0 0-3-3L5.2 15.2 4 20Z" /></svg>
        </button>
        <DeleteButton name={habit.name} onConfirm={onRemove} />
      </div>
    </article>
  );
}
