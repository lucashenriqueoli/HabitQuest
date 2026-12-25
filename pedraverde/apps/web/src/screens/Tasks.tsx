import { useState, type FormEvent } from 'react';
import type { AppState, NewTask, Task, TaskList } from '@pedraverde/shared';
import type { App } from '../useApp';
import { TaskRow } from '../components/TaskRow';
import { TaskForm } from '../components/TaskForm';
import { DeleteButton } from '../components/DeleteButton';

function ListDetail({ app, list, today, onBack }: { app: App; list: TaskList; today: string; onBack: () => void }) {
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingList, setEditingList] = useState(false);
  const [listName, setListName] = useState(list.name);
  const [savingList, setSavingList] = useState(false);
  const done = list.tasks.filter((task) => task.done).length;

  const editTask = async (id: string, task: NewTask) => {
    const saved = await app.updateTask(id, task);
    if (saved) setEditingId(null);
    return saved;
  };

  const saveListName = async (event: FormEvent) => {
    event.preventDefault();
    const name = listName.trim();
    if (!name) return;
    if (name === list.name) {
      setEditingList(false);
      return;
    }
    setSavingList(true);
    const saved = await app.updateList(list.id, name);
    setSavingList(false);
    if (saved) setEditingList(false);
  };

  const removeList = async () => {
    if (await app.removeList(list.id)) onBack();
  };

  return (
    <div className="screen tasks-screen">
      <button className="back-button" type="button" onClick={onBack}>‹ Voltar às listas</button>
      <header className="screen-heading list-detail-heading">
        <div>
          <p className="eyebrow">Tarefas da lista</p>
          <h1>{list.name}</h1>
          <p className="screen-subtitle">
            {list.tasks.length === 0 ? 'Nenhuma tarefa nesta lista ainda.' : `${done} de ${list.tasks.length} tarefas concluídas.`}
          </p>
        </div>
        <div className="heading-actions">
          <button className="btn btn-secondary" type="button" onClick={() => { setListName(list.name); setEditingList(true); }}>
            Editar lista
          </button>
          <DeleteButton name={`lista ${list.name}`} onConfirm={removeList} />
        </div>
      </header>

      {editingList && (
        <form className="new-list-form list-rename-form" onSubmit={saveListName}>
          <label htmlFor="edit-list-name">Nome da lista</label>
          <div className="new-list-controls">
            <input
              id="edit-list-name"
              type="text"
              required
              maxLength={50}
              autoFocus
              value={listName}
              onChange={(event) => setListName(event.target.value)}
            />
            <button className="btn btn-primary" type="submit" disabled={savingList}>
              {savingList ? 'Salvando…' : 'Salvar nome'}
            </button>
            <button className="btn btn-secondary" type="button" disabled={savingList} onClick={() => { setListName(list.name); setEditingList(false); }}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {list.tasks.length > 0 && <progress className="list-progress detail-progress" value={done} max={list.tasks.length} aria-label={`${done} de ${list.tasks.length} tarefas concluídas`} />}
      {list.tasks.length === 0 && !creating ? (
        <div className="empty-panel">
          <span className="empty-mark" aria-hidden="true">✦</span>
          <h3>Lista pronta para começar</h3>
          <p>Adicione a primeira tarefa para esta lista.</p>
          <button className="btn btn-secondary" type="button" onClick={() => setCreating(true)}>Adicionar primeira tarefa</button>
        </div>
      ) : (
        <>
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
        </>
      )}
    </div>
  );
}

export function Tasks({ app, state }: { app: App; state: AppState }) {
  const [name, setName] = useState('');
  const [creatingList, setCreatingList] = useState(false);
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const selectedList = selectedListId ? state.lists.find((list) => list.id === selectedListId) : undefined;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() && await app.addList(name.trim())) {
      setName('');
      setCreatingList(false);
    }
  };

  if (selectedList) {
    return (
      <ListDetail
        key={selectedList.id}
        app={app}
        list={selectedList}
        today={state.today}
        onBack={() => setSelectedListId(null)}
      />
    );
  }

  return (
    <div className="screen tasks-screen">
      <header className="screen-heading">
        <div>
          <p className="eyebrow">Planos e afazeres</p>
          <h1>Tarefas</h1>
          <p className="screen-subtitle">Escolha uma lista para abrir e organizar suas tarefas.</p>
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

      {state.lists.length > 0 ? (
        <div className="tasklist-grid" aria-label="Suas listas de tarefas">
          {state.lists.map((list) => {
            const done = list.tasks.filter((task) => task.done).length;
            const summary = list.tasks.length === 0 ? 'Nenhuma tarefa ainda' : `${done} de ${list.tasks.length} concluídas`;
            return (
              <button
                key={list.id}
                className="tasklist-card"
                type="button"
                onClick={() => setSelectedListId(list.id)}
                aria-label={`Abrir lista ${list.name}: ${summary}`}
              >
                <span className="list-symbol" aria-hidden="true">▤</span>
                <span className="tasklist-card-copy">
                  <strong>{list.name}</strong>
                  <small>{summary}</small>
                </span>
                <span className="tasklist-card-arrow" aria-hidden="true">›</span>
                {list.tasks.length > 0 && (
                  <progress className="list-progress tasklist-card-progress" value={done} max={list.tasks.length} aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      ) : !creatingList && (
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
