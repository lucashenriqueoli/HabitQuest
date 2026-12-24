import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAccount, createApp } from './helpers';

const setDay = () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-03-10T15:00:00Z'));
};

afterEach(() => vi.useRealTimers());

describe('progresso histórico', () => {
  it('marca o dia completo somente quando todos os hábitos previstos foram feitos', async () => {
    setDay();
    const app = createApp();
    const account = await createAccount(app, 'ana');
    await app.send(account.cookie, 'POST', '/habits', {
      name: 'Alongar', description: '', difficulty: 'medium', color: '', days: [0, 1, 2, 3, 4, 5, 6],
    });
    await app.send(account.cookie, 'PUT', `/habits/${account.habit}/today`, { done: true });

    const progress = await app.send(account.cookie, 'GET', '/progress?from=2026-03-10&to=2026-03-10');
    expect(progress.days[0]).toMatchObject({ scheduled: 2, done: 1, complete: false, percentage: 50 });
  });

  it('considera dia completo quando todos os hábitos agendados estão concluídos', async () => {
    setDay();
    const app = createApp();
    const account = await createAccount(app, 'bia');
    await app.send(account.cookie, 'POST', '/habits', {
      name: 'Alongar', description: '', difficulty: 'medium', color: '', days: [0, 1, 2, 3, 4, 5, 6],
    });
    await app.send(account.cookie, 'PUT', `/habits/${account.habit}/today`, { done: true });
    await app.send(account.cookie, 'PUT', `/habits/${account.habit}/today`, { done: false });
    await app.send(account.cookie, 'PUT', `/habits/${account.habit}/today`, { done: true });
    const second = (await app.send(account.cookie, 'GET', '/state')).habits.find((habit: { name: string }) => habit.name === 'Alongar');
    expect(second).toBeDefined();
    await app.send(account.cookie, 'PUT', `/habits/${second!.id}/today`, { done: true });

    const progress = await app.send(account.cookie, 'GET', '/progress?from=2026-03-10&to=2026-03-10');
    expect(progress.days[0]).toMatchObject({ scheduled: 2, done: 2, complete: true, percentage: 100 });
  });

  it('não marca dias sem hábitos previstos e não aceita datas futuras', async () => {
    setDay();
    const app = createApp();
    const cookie = await app.signIn('caio');
    await app.send(cookie, 'POST', '/habits', {
      name: 'Só segunda', description: '', difficulty: 'easy', color: '', days: [1],
    });
    const emptyDay = await app.send(cookie, 'GET', '/progress?from=2026-03-10&to=2026-03-10');
    expect(emptyDay.days[0]).toMatchObject({ scheduled: 0, done: 0, complete: false, percentage: 0 });
    const future = await app.request('/progress?from=2026-03-11&to=2026-03-11', { cookie });
    expect(future.status).toBe(400);
  });

  it('não revela o progresso de outra conta', async () => {
    setDay();
    const app = createApp();
    const owner = await createAccount(app, 'dona');
    await app.send(owner.cookie, 'PUT', `/habits/${owner.habit}/today`, { done: true });
    const otherCookie = await app.signIn('outra');
    const otherProgress = await app.send(otherCookie, 'GET', '/progress?from=2026-03-10&to=2026-03-10');
    expect(otherProgress.days[0]).toMatchObject({ scheduled: 0, done: 0, complete: false });
  });

  it('valida o formato e o tamanho do intervalo e exige sessão', async () => {
    setDay();
    const app = createApp();
    const cookie = await app.signIn('dani');
    expect((await app.request('/progress?from=2026-02-31&to=2026-03-01', { cookie })).status).toBe(400);
    expect((await app.request('/progress?from=2026-01-01&to=2026-03-10', { cookie })).status).toBe(400);
    expect((await app.request('/progress?from=2026-03-10&to=2026-03-10')).status).toBe(401);
  });
});
