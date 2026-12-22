import { useState, type FormEvent } from 'react';
import type { AppState, TaskList } from '@pedraverde/shared';
import type { App } from '../useApp';
import { TaskRow } from '../components/TaskRow';
import { TaskForm } from '../components/TaskForm';
import { DeleteButton } from '../components/DeleteButton';

function ListSection({ app, list, today }: { app: App; list: TaskList; today: string }) {
  const [creating, setCreating] = useState(false);
  const done = list.tasks.filter((t) => t.done).length;

  return (
    <section className="tasklist">
      <div className="tasklist-head">
        <h3>{list.name}</h3>
        <span className="count">{done}/{list.tasks.length}</span>
        <DeleteButton name={`lista ${list.name}`} onConfirm={() => app.removeList(list.id)} />
      </div>
      {list.tasks.map((t) => (
        <TaskRow
          key={t.id}
          task={t}
          today={today}
          onToggle={() => app.toggleTask(t.id, !t.done)}
          onRemove={() => app.removeTask(t.id)}
        />
      ))}
      {creating ? (
        <TaskForm
          onSubmit={async (task) => {
            if (await app.addTask(list.id, task)) setCreating(false);
          }}
          onCancel={() => setCreating(false)}
        />
      ) : (
        <button className="btn ghost" onClick={() => setCreating(true)}>Nova tarefa</button>
      )}
    </section>
  );
}

export function Tasks({ app, state }: { app: App; state: AppState }) {
  const [name, setName] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim() && (await app.addList(name.trim()))) setName('');
  };

  return (
    <>
      <h2>Listas de tarefas</h2>
      <div className="newlist">
        <form onSubmit={submit}>
          <input
            type="text"
            required
            maxLength={50}
            placeholder="Nome da nova lista"
            aria-label="Nome da nova lista"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="btn" type="submit">Criar lista</button>
        </form>
      </div>
      {state.lists.map((list) => (
        <ListSection key={list.id} app={app} list={list} today={state.today} />
      ))}
      {!state.lists.length && <p className="empty">Crie uma lista para começar a adicionar tarefas.</p>}
    </>
  );
}
