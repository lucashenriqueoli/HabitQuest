import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAccount, createApp, HABIT } from './helpers';

afterEach(() => vi.useRealTimers());

describe('edição de hábitos e tarefas', () => {
  it('impede hábitos ativos com nomes iguais, ignorando caixa, espaços externos e forma unicode', async () => {
    const app = createApp();
    const cookie = await app.signIn('ana');
    const first = await app.send(cookie, 'POST', '/habits', { ...HABIT, name: '  Ler   à noite  ' });
    const duplicate = await app.request('/habits', {
      method: 'POST', cookie,
      body: { ...HABIT, name: 'Ler à NOITE' },
    });
    expect(first.habits).toHaveLength(1);
    expect(duplicate.status).toBe(409);
    expect((await app.send(cookie, 'GET', '/state')).habits).toHaveLength(1);
  });

  it('permite recriar um nome depois que o hábito anterior foi arquivado', async () => {
    const app = createApp();
    const cookie = await app.signIn('ana');
    const created = await app.send(cookie, 'POST', '/habits', { ...HABIT, name: 'Alongar' });
    await app.send(cookie, 'DELETE', `/habits/${created.habits[0].id}`);
    const recreated = await app.request('/habits', { method: 'POST', cookie, body: { ...HABIT, name: 'Alongar' } });
    expect(recreated.status).toBe(201);
    expect((await recreated.json()).habits).toHaveLength(1);
  });

  it('não deixa editar outro hábito ativo para um nome que já está em uso', async () => {
    const app = createApp();
    const cookie = await app.signIn('ana');
    const first = await app.send(cookie, 'POST', '/habits', { ...HABIT, name: 'Ler' });
    const second = await app.send(cookie, 'POST', '/habits', { ...HABIT, name: 'Escrever' });
    const firstId = first.habits[0].id as string;
    const secondId = second.habits.find((habit: { name: string }) => habit.name === 'Escrever').id as string;
    const response = await app.request(`/habits/${secondId}`, {
      method: 'PUT', cookie, body: { ...HABIT, name: '  LER  ' },
    });
    expect(response.status).toBe(409);
    const state = await app.send(cookie, 'GET', '/state');
    expect(state.habits.find((habit: { id: string }) => habit.id === firstId)?.name).toBe('Ler');
    expect(state.habits.find((habit: { id: string }) => habit.id === secondId)?.name).toBe('Escrever');
  });

  it('permite atualizar o próprio nome sem considerar o hábito um duplicado dele mesmo', async () => {
    const app = createApp();
    const account = await createAccount(app, 'bia');
    const response = await app.request(`/habits/${account.habit}`, {
      method: 'PUT', cookie: account.cookie,
      body: { ...HABIT, name: 'Ler com atenção', description: 'Antes de dormir', difficulty: 'medium' },
    });
    expect(response.status).toBe(200);
    const state = await response.json() as { habits: Array<{ id: string; name: string; difficulty: string }> };
    expect(state.habits[0]).toMatchObject({ id: account.habit, name: 'Ler com atenção', difficulty: 'medium' });
  });

  it('começa a nova agenda hoje sem reescrever dias anteriores ou XP já ganho', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-03-09T15:00:00Z'));
    const app = createApp();
    const account = await createAccount(app, 'caio');
    const habitId = account.habit;
    await app.send(account.cookie, 'PUT', `/habits/${habitId}/today`, { done: true });
    expect((await app.send(account.cookie, 'GET', '/state')).totalXp).toBe(5);

    vi.setSystemTime(new Date('2026-03-10T15:00:00Z'));
    const edited = await app.send(account.cookie, 'PUT', `/habits/${habitId}`, {
      ...HABIT, name: 'Caminhar', description: 'Dar uma volta', difficulty: 'hard', color: '#5f9a6b', days: [2],
    });
    expect(edited.totalXp).toBe(5);
    const historical = await app.send(account.cookie, 'GET', '/progress?from=2026-03-09&to=2026-03-10');
    expect(historical.days[0]).toMatchObject({ scheduled: 1, done: 1, complete: true });
    expect(historical.days[1]).toMatchObject({ scheduled: 1, done: 0, complete: false });

    const markedToday = await app.send(account.cookie, 'PUT', `/habits/${habitId}/today`, { done: true });
    expect(markedToday.totalXp).toBe(40);
    const log = app.sql.prepare('SELECT date, xp, done FROM habit_logs WHERE habit_id = ? ORDER BY date').all(habitId) as Array<{ date: string; xp: number; done: number }>;
    expect(log).toEqual([
      { date: '2026-03-09', xp: 5, done: 1 },
      { date: '2026-03-10', xp: 35, done: 1 },
    ]);
  });

  it('edita uma tarefa concluída sem apagar seu status nem recalcular seu XP anterior', async () => {
    const app = createApp();
    const account = await createAccount(app, 'davi');
    await app.send(account.cookie, 'PUT', `/tasks/${account.task}/done`, { done: true });
    const edited = await app.send(account.cookie, 'PUT', `/tasks/${account.task}`, {
      name: 'Consertar a prateleira', description: 'Usar as ferramentas da oficina', difficulty: 'easy', dueDate: '2027-01-20',
    });
    expect(edited.totalXp).toBe(50);
    expect(edited.lists[0].tasks[0]).toMatchObject({
      id: account.task, name: 'Consertar a prateleira', difficulty: 'easy', dueDate: '2027-01-20', done: true,
    });
    const unchecked = await app.send(account.cookie, 'PUT', `/tasks/${account.task}/done`, { done: false });
    const checkedAgain = await app.send(account.cookie, 'PUT', `/tasks/${account.task}/done`, { done: true });
    expect(unchecked.totalXp).toBe(50);
    expect(checkedAgain.totalXp).toBe(50);
  });

  it('renomeia uma lista sem alterar suas tarefas nem o XP já ganho', async () => {
    const app = createApp();
    const account = await createAccount(app, 'gabi');
    await app.send(account.cookie, 'PUT', `/tasks/${account.task}/done`, { done: true });
    const renamed = await app.send(account.cookie, 'PUT', `/lists/${account.list}`, { name: '  Casa e jardim  ' });
    expect(renamed.lists[0]).toMatchObject({ id: account.list, name: 'Casa e jardim' });
    expect(renamed.lists[0].tasks[0]).toMatchObject({ id: account.task, done: true, xp: 50 });
    expect(renamed.totalXp).toBe(50);
  });

  it('bloqueia renomear lista alheia, sem sessão, arquivada ou com nome inválido', async () => {
    const app = createApp();
    const owner = await createAccount(app, 'helena');
    const other = await app.signIn('igor');
    const path = `/lists/${owner.list}`;
    expect((await app.request(path, { method: 'PUT', cookie: other, body: { name: 'Outra' } })).status).toBe(404);
    expect((await app.request(path, { method: 'PUT', body: { name: 'Outra' } })).status).toBe(401);
    expect((await app.request(path, { method: 'PUT', cookie: owner.cookie, body: { name: '   ' } })).status).toBe(400);
    expect((await app.request(path, { method: 'PUT', cookie: owner.cookie, body: { name: 'x'.repeat(51) } })).status).toBe(400);
    expect((await app.request(path, {
      method: 'PUT', cookie: owner.cookie, origin: 'https://outro.test', body: { name: 'Outra' },
    })).status).toBe(403);
    expect((await app.send(owner.cookie, 'GET', '/state')).lists[0].name).toBe('Casa');
    await app.send(owner.cookie, 'DELETE', path);
    expect((await app.request(path, { method: 'PUT', cookie: owner.cookie, body: { name: 'Outra' } })).status).toBe(404);
  });

  it('bloqueia a edição de recursos alheios, sem sessão e com dados inválidos', async () => {
    const app = createApp();
    const owner = await createAccount(app, 'eva');
    const other = await app.signIn('felipe');
    const path = `/habits/${owner.habit}`;
    expect((await app.request(path, { method: 'PUT', cookie: other, body: HABIT })).status).toBe(404);
    expect((await app.request(path, { method: 'PUT', body: HABIT })).status).toBe(401);
    expect((await app.request(path, { method: 'PUT', cookie: owner.cookie, body: { ...HABIT, days: [] } })).status).toBe(400);
    expect((await app.request(`/tasks/${owner.task}`, { method: 'PUT', cookie: other, body: { name: 'x', description: '', difficulty: 'easy', dueDate: '' } })).status).toBe(404);
    expect((await app.request(`/tasks/${owner.task}`, { method: 'PUT', cookie: owner.cookie, body: { name: 'x', description: '', difficulty: 'impossivel', dueDate: '' } })).status).toBe(400);
  });
});
