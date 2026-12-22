import { XP_BY_DIFFICULTY, type Task } from '@pedraverde/shared';
import { DeleteButton } from './DeleteButton';

export const TASK_LABEL = { easy: 'Fácil', medium: 'Médio', hard: 'Difícil', veryHard: 'Muito difícil' } as const;

interface Props {
  task: Task;
  today: string;
  onToggle: () => void;
  onRemove: () => void;
}

export function TaskRow({ task, today, onToggle, onRemove }: Props) {
  // Datas AAAA-MM-DD podem ser comparadas como texto.
  const late = !task.done && task.dueDate !== '' && task.dueDate < today;
  return (
    <div className={`row${task.done ? ' done' : ''}`}>
      <input className="chk" type="checkbox" checked={task.done} onChange={onToggle} aria-label={`Concluir ${task.name}`} />
      <div className="nm">
        <b>{task.name}</b>
        {task.description && <small>{task.description}</small>}
        {task.dueDate && (
          <small className={late ? 'late' : undefined}>
            Até {task.dueDate.split('-').reverse().join('/')}
            {late && ' (atrasada)'}
          </small>
        )}
      </div>
      <span className={`tag t-${task.difficulty}`}>
        {TASK_LABEL[task.difficulty]} +{XP_BY_DIFFICULTY[task.difficulty]}
      </span>
      <DeleteButton name={task.name} onConfirm={onRemove} />
    </div>
  );
}
