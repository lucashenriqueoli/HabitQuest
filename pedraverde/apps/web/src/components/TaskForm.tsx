import { useState, type FormEvent } from 'react';
import { XP_BY_DIFFICULTY, type Difficulty, type NewTask } from '@pedraverde/shared';
import { TASK_LABEL } from './TaskRow';

interface Props {
  onSubmit: (task: NewTask) => void;
  onCancel: () => void;
}

export function TaskForm({ onSubmit, onCancel }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [dueDate, setDueDate] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit({ name: name.trim(), description: description.trim(), difficulty, dueDate });
  };

  return (
    <form onSubmit={submit}>
      <label>
        Nome da tarefa
        <input type="text" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Descrição
        <textarea rows={2} maxLength={120} value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <label>
        Dificuldade
        <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
          {(Object.keys(TASK_LABEL) as Difficulty[]).map((value) => (
            <option key={value} value={value}>
              {TASK_LABEL[value]} ({XP_BY_DIFFICULTY[value]} XP)
            </option>
          ))}
        </select>
      </label>
      <label>
        Dia limite (opcional)
        <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
      </label>
      <div className="foot">
        <button className="btn" type="submit">Criar tarefa</button>
        <button className="btn ghost" type="button" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
}
