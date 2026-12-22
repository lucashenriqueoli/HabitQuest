import { useCallback, useEffect, useRef, useState } from 'react';
import { levelFromTotalXp, type AppState, type Habit } from '@pedraverde/shared';

async function api(path: string, method = 'GET', body?: unknown): Promise<AppState> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as AppState;
}

export function useHabits() {
  const [state, setState] = useState<AppState | null>(null);
  const [error, setError] = useState('');
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const adding = useRef(false);

  // Uma chamada por vez, na ordem dos cliques: uma resposta antiga não sobrescreve uma nova.
  const run = useCallback((path: string, method?: string, body?: unknown): Promise<boolean> => {
    const next = queue.current.then(async () => {
      try {
        setState(await api(path, method, body));
        setError('');
        return true;
      } catch {
        setError('Não foi possível falar com o servidor. Tente de novo.');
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

  const toggle = (id: string) => {
    const habit = state?.habits.find((h) => h.id === id);
    if (habit) void run(`/habits/${id}/today`, 'PUT', { done: !habit.done });
  };

  const addHabit = async (data: Omit<Habit, 'id'>) => {
    if (adding.current) return false; // evita criar duas vezes com clique duplo
    adding.current = true;
    const ok = await run('/habits', 'POST', data);
    adding.current = false;
    return ok;
  };

  const removeHabit = (id: string) => void run(`/habits/${id}`, 'DELETE');

  return {
    state,
    error,
    level: levelFromTotalXp(state?.totalXp ?? 0),
    toggle,
    addHabit,
    removeHabit,
    reload: () => void run('/state'),
  };
}
