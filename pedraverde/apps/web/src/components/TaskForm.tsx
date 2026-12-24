import { useId, useState, type FormEvent } from 'react';
import { XP_BY_DIFFICULTY, type Difficulty, type NewTask, type Task } from '@pedraverde/shared';
import { TASK_LABEL } from './TaskRow';

interface Props {
  initial?: Task;
  onSubmit: (task: NewTask) => Promise<boolean>;
  onCancel: () => void;
}

export function TaskForm({ initial, onSubmit, onCancel }: Props) {
  const id = useId().replaceAll(':', '');
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [difficulty, setDifficulty] = useState<Difficulty>(initial?.difficulty ?? 'easy');
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? '');
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit({ name: name.trim(), description: description.trim(), difficulty, dueDate });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="editor-form task-editor" onSubmit={submit}>
      <div className="form-heading">
        <div>
          <p className="eyebrow">{initial ? 'Atualizar detalhe' : 'Nova tarefa'}</p>
          <h3>{initial ? 'Editar tarefa' : 'Adicionar tarefa'}</h3>
        </div>
        <button className="icon-button form-close" type="button" aria-label="Cancelar edição" onClick={onCancel}>×</button>
      </div>
      <div className="form-fields">
        <div className="field-group">
          <label htmlFor={`${id}-name`}>Nome da tarefa</label>
          <input id={`${id}-name`} type="text" required maxLength={60} autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="O que precisa ser feito?" />
        </div>
        <div className="field-group">
          <label htmlFor={`${id}-description`}>Descrição <span>Opcional</span></label>
          <textarea id={`${id}-description`} rows={2} maxLength={120} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Detalhes úteis para concluir" />
        </div>
        <div className="field-row">
          <div className="field-group">
            <label htmlFor={`${id}-difficulty`}>Dificuldade</label>
            <select id={`${id}-difficulty`} value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)}>
              {(Object.keys(TASK_LABEL) as Difficulty[]).map((value) => (
                <option key={value} value={value}>{TASK_LABEL[value]} · {XP_BY_DIFFICULTY[value]} XP</option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label htmlFor={`${id}-due`}>Prazo <span>Opcional</span></label>
            <input id={`${id}-due`} type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          </div>
        </div>
      </div>
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Salvando…' : initial ? 'Salvar alterações' : 'Adicionar tarefa'}</button>
        <button className="btn btn-secondary" type="button" onClick={onCancel} disabled={saving}>Cancelar</button>
      </div>
    </form>
  );
}
