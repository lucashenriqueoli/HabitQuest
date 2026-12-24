import { XP_BY_DIFFICULTY, type Task } from '@pedraverde/shared';
import { DeleteButton } from './DeleteButton';

export const TASK_LABEL = { easy: 'Fácil', medium: 'Médio', hard: 'Difícil', veryHard: 'Muito difícil' } as const;

interface Props {
  task: Task;
  today: string;
  onToggle: () => void;
  onEdit: () => void;
  onRemove: () => void;
}

export function TaskRow({ task, today, onToggle, onEdit, onRemove }: Props) {
  const late = !task.done && task.dueDate !== '' && task.dueDate < today;
  return (
    <article className={`row task-row${task.done ? ' done' : ''}`}>
      <label className="check-control">
        <input type="checkbox" checked={task.done} onChange={onToggle} aria-label={`Marcar ${task.name} como concluída`} />
        <span className="custom-check" aria-hidden="true" />
      </label>
      <div className="nm">
        <b>{task.name}</b>
        {task.description && <small>{task.description}</small>}
        {task.dueDate && (
          <small className={`due-date${late ? ' late' : ''}`}>
            Prazo: {task.dueDate.split('-').reverse().join('/')}{late && ' · Atrasada'}
          </small>
        )}
      </div>
      <span className={`tag t-${task.difficulty}`}>{TASK_LABEL[task.difficulty]} <span aria-hidden="true">·</span> {task.xp > 0 ? `${task.xp} XP recebido` : `+${XP_BY_DIFFICULTY[task.difficulty]} XP`}</span>
      <div className="row-actions">
        <button className="icon-button" type="button" aria-label={`Editar ${task.name}`} title="Editar tarefa" onClick={onEdit}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15.5 5.5 3 3M4 20l4.2-.8L19 7.4a2.1 2.1 0 0 0-3-3L5.2 15.2 4 20Z" /></svg>
        </button>
        <DeleteButton name={task.name} onConfirm={onRemove} />
      </div>
    </article>
  );
}
