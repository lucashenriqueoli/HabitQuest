import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAccount, createApp } from './helpers';

let app: ReturnType<typeof createApp>;
let ana: Awaited<ReturnType<typeof createAccount>>;

beforeEach(async () => {
  app = createApp();
  ana = await createAccount(app, 'ana');
});
afterEach(() => vi.unstubAllGlobals());

const mark = (path: string, done: boolean) => app.send(ana.cookie, 'PUT', path, { done });

describe('XP', () => {
  it('não duplica ao remarcar um hábito', async () => {
    const path = `/habits/${ana.habit}/today`;
    expect((await mark(path, true)).totalXp).toBe(5);
    expect((await mark(path, false)).totalXp).toBe(5);
    expect((await mark(path, true)).totalXp).toBe(5);
  });

  it('não duplica ao remarcar uma tarefa', async () => {
    const path = `/tasks/${ana.task}/done`;
    expect((await mark(path, true)).totalXp).toBe(50);
    expect((await mark(path, false)).totalXp).toBe(50);
    expect((await mark(path, true)).totalXp).toBe(50);
  });

  it('continua depois de excluir', async () => {
    await mark(`/habits/${ana.habit}/today`, true);
    await mark(`/tasks/${ana.task}/done`, true);
    await app.send(ana.cookie, 'DELETE', `/habits/${ana.habit}`);
    const state = await app.send(ana.cookie, 'DELETE', `/lists/${ana.list}`);
    expect(state.totalXp).toBe(55);
  });
});
