import { afterEach, describe, expect, it, vi } from 'vitest';
import { streak, todayIn, weekdayOf } from '../src/date';
import { createAccount, createApp } from './helpers';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('datas', () => {
  it('vira o dia à meia-noite de São Paulo, não à de Londres', () => {
    const zone = 'America/Sao_Paulo';
    expect(todayIn(zone, new Date('2026-03-10T02:59:00Z'))).toBe('2026-03-09');
    expect(todayIn(zone, new Date('2026-03-10T03:00:00Z'))).toBe('2026-03-10');
  });

  it('descobre o dia da semana', () => {
    expect(weekdayOf('2026-03-08')).toBe(0); // domingo
  });

  it('conta a sequência, inclusive na virada do mês', () => {
    expect(streak(['2026-02-28', '2026-03-01'], '2026-03-01')).toBe(2);
    expect(streak(['2026-02-28', '2026-03-01'], '2026-03-02')).toBe(2); // hoje ainda em branco
    expect(streak(['2026-02-28', '2026-03-01'], '2026-03-03')).toBe(0); // um dia perdido
    expect(streak([], '2026-03-01')).toBe(0);
  });

  it('no dia seguinte o hábito volta desmarcado, e o XP soma de novo', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-03-09T15:00:00Z'));
    const app = createApp();
    const { cookie, habit } = await createAccount(app, 'ana');
    await app.send(cookie, 'PUT', `/habits/${habit}/today`, { done: true });

    vi.setSystemTime(new Date('2026-03-10T15:00:00Z'));
    let state = await app.send(cookie, 'GET', '/state');
    expect(state.habits[0].done).toBe(false);
    state = await app.send(cookie, 'PUT', `/habits/${habit}/today`, { done: true });
    expect(state.totalXp).toBe(10);
    expect(state.stats.streak).toBe(2);
  });
});
