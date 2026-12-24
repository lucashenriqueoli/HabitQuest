import { useState, type FormEvent } from 'react';
import type { AppState, NewTask, Task, TaskList } from '@pedraverde/shared';
import type { App } from '../useApp';
import { TaskRow } from '../components/TaskRow';
import { TaskForm } from '../components/TaskForm';
import { DeleteButton } from '../components/DeleteButton';

function ListSection({ app, list, today }: { app: App; list: TaskList; today: string }) {
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const done = list.tasks.filter((task) => task.done).length;

  const editTask = async (id: string, task: NewTask) => {
    const saved = await app.updateTask(id, task);
    if (saved) setEditingId(null);
    return saved;
  };

  return (
    <section className="tasklist">
      <div className="tasklist-head">
        <div className="tasklist-title">
          <span className="list-symbol" aria-hidden="true">▤</span>
          <div><h2>{list.name}</h2><span className="count">{done} de {list.tasks.length} concluídas</span></div>
        </div>
        <DeleteButton name={`lista ${list.name}`} onConfirm={() => app.removeList(list.id)} />
      </div>
      {list.tasks.length > 0 && <progress className="list-progress" value={done} max={list.tasks.length} aria-label={`${done} de ${list.tasks.length} tarefas concluídas`} />}
      <div className="task-list-items">
        {list.tasks.map((task: Task) => editingId === task.id ? (
          <TaskForm key={task.id} initial={task} onSubmit={(value) => editTask(task.id, value)} onCancel={() => setEditingId(null)} />
        ) : (
          <TaskRow
            key={task.id}
            task={task}
            today={today}
            onToggle={() => app.toggleTask(task.id, !task.done)}
            onEdit={() => { setCreating(false); setEditingId(task.id); }}
            onRemove={() => app.removeTask(task.id)}
          />
        ))}
      </div>
      {!editingId && (creating ? (
        <TaskForm
          key="new-task"
          onSubmit={async (task) => {
            const saved = await app.addTask(list.id, task);
            if (saved) setCreating(false);
            return saved;
          }}
          onCancel={() => setCreating(false)}
        />
      ) : (
        <button className="btn btn-secondary add-task" type="button" onClick={() => setCreating(true)}>＋ Adicionar tarefa</button>
      ))}
    </section>
  );
}

export function Tasks({ app, state }: { app: App; state: AppState }) {
  const [name, setName] = useState('');
  const [creatingList, setCreatingList] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() && await app.addList(name.trim())) {
      setName('');
      setCreatingList(false);
    }
  };

  return (
    <div className="screen tasks-screen">
      <header className="screen-heading">
        <div>
          <p className="eyebrow">Planos e afazeres</p>
          <h1>Tarefas</h1>
          <p className="screen-subtitle">Organize o que precisa ser feito, uma etapa por vez.</p>
        </div>
        {!creatingList && <button className="btn btn-primary" type="button" onClick={() => setCreatingList(true)}>＋ <span>Nova lista</span></button>}
      </header>

      {creatingList && (
        <form className="new-list-form" onSubmit={submit}>
          <label htmlFor="new-list-name">Nome da lista</label>
          <div className="new-list-controls">
            <input id="new-list-name" type="text" required maxLength={50} autoFocus placeholder="Ex.: Casa, Estudos, Trabalho" value={name} onChange={(event) => setName(event.target.value)} />
            <button className="btn btn-primary" type="submit">Criar lista</button>
            <button className="btn btn-secondary" type="button" onClick={() => { setName(''); setCreatingList(false); }}>Cancelar</button>
          </div>
        </form>
      )}

      <div className="tasklists">
        {state.lists.map((list) => <ListSection key={list.id} app={app} list={list} today={state.today} />)}
      </div>
      {!state.lists.length && !creatingList && (
        <div className="empty-panel">
          <span className="empty-mark" aria-hidden="true">✧</span>
          <h3>Abra sua primeira lista</h3>
          <p>Separe suas tarefas por áreas para encontrar cada coisa com facilidade.</p>
          <button className="btn btn-secondary" type="button" onClick={() => setCreatingList(true)}>Criar uma lista</button>
        </div>
      )}
    </div>
  );
}
