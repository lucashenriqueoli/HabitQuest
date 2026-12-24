import { XP_BY_DIFFICULTY, type Habit } from '@pedraverde/shared';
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
  habit: Habit;
  done: boolean;
  onToggle: () => void;
  onRemove: () => void;
}

export function HabitRow({ habit, done, onToggle, onRemove }: Props) {
  const colorClass = COLOR_CLASS[habit.color] ?? '';

  return (
    <div className={`row${done ? ' done' : ''}${colorClass ? ` ${colorClass}` : ''}`}>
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
      <DeleteButton name={habit.name} onConfirm={onRemove} />
    </div>
  );
}
