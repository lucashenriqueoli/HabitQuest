import { useCallback, useEffect, useRef, useState } from 'react';
import { levelFromTotalXp, type AppState, type Habit, type NewTask } from '@pedraverde/shared';

class Unauthorized extends Error {}

async function api(path: string, method = 'GET', body?: unknown): Promise<AppState> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 401) throw new Unauthorized();
  if (!response.ok) {
    // Erros 4xx trazem uma mensagem feita para a pessoa ler.
    const data = response.status < 500 ? ((await response.json().catch(() => null)) as { error?: string } | null) : null;
    throw new Error(data?.error ?? 'Não foi possível falar com o servidor. Tente de novo.');
  }
  return (await response.json()) as AppState;
}

export function useApp() {
  const [state, setState] = useState<AppState | null>(null);
  const [anonymous, setAnonymous] = useState(false);
  const [error, setError] = useState('');
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const creating = useRef(false);

  // Uma chamada por vez, na ordem dos cliques: uma resposta antiga não sobrescreve uma nova.
  const run = useCallback((path: string, method?: string, body?: unknown): Promise<boolean> => {
    const next = queue.current.then(async () => {
      try {
        setState(await api(path, method, body));
        setAnonymous(false);
        setError('');
        return true;
      } catch (e) {
        if (e instanceof Unauthorized) {
          setState(null);
          setAnonymous(true);
        } else {
          // TypeError = o fetch nem chegou ao servidor.
          setError(e instanceof Error && !(e instanceof TypeError) ? e.message : 'Sem conexão. Tente de novo.');
        }
        return false;
      }
    });
    queue.current = next;
    return next;
  }, []);

  useEffect(() => {
    // Recarrega ao abrir e ao voltar para a aba (o dia pode ter virado).
    const refresh = () => {
      if (document.visibilityState === 'visible') void run('/state');
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [run]);

  // Criações: ignora o segundo clique enquanto o primeiro não terminou.
  const create = async (path: string, body: unknown) => {
    if (creating.current) return false;
    creating.current = true;
    const ok = await run(path, 'POST', body);
    creating.current = false;
    return ok;
  };

  return {
    state,
    anonymous,
    error,
    level: levelFromTotalXp(state?.totalXp ?? 0),
    reload: () => void run('/state'),
    logout: async () => {
      const response = await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
      if (response?.ok || response?.status === 401) location.assign('/');
      else setError('Não foi possível sair. Tente de novo.');
    },
    setUsername: (username: string) => run('/profile/username', 'PUT', { username }),
    setAvatar: (data: string) => run('/profile/avatar', 'PUT', { data }),
    removeAvatar: () => void run('/profile/avatar', 'DELETE'),
    showError: setError,
    addHabit: (habit: Omit<Habit, 'id'>) => create('/habits', habit),
    updateHabit: (id: string, habit: Omit<Habit, 'id'>) => run(`/habits/${id}`, 'PUT', habit),
    toggleHabit: (id: string, done: boolean) => void run(`/habits/${id}/today`, 'PUT', { done }),
    removeHabit: (id: string) => void run(`/habits/${id}`, 'DELETE'),
    addList: (name: string) => create('/lists', { name }),
    updateList: (id: string, name: string) => run(`/lists/${id}`, 'PUT', { name }),
    removeList: (id: string) => void run(`/lists/${id}`, 'DELETE'),
    addTask: (listId: string, task: NewTask) => create(`/lists/${listId}/tasks`, task),
    updateTask: (id: string, task: NewTask) => run(`/tasks/${id}`, 'PUT', task),
    toggleTask: (id: string, done: boolean) => void run(`/tasks/${id}/done`, 'PUT', { done }),
    removeTask: (id: string) => void run(`/tasks/${id}`, 'DELETE'),
  };
}

export type App = ReturnType<typeof useApp>;
