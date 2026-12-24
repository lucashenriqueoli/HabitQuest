import { useState, type ChangeEvent, type FormEvent } from 'react';
import { USERNAME_PATTERN, type AppState } from '@pedraverde/shared';
import type { App } from '../useApp';
import { toAvatar } from '../lib/image';
import { HabitCalendar, WeeklyProgress } from '../components/ProgressCalendar';

export function Profile({ app, state }: { app: App; state: AppState }) {
  const { user, stats, totalXp } = state;
  const { level, xpInLevel, xpNeeded } = app.level;
  const [username, setUsername] = useState(user.username);
  const [saved, setSaved] = useState(false);
  const displayName = user.username || user.name;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaved(await app.setUsername(username));
  };

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      await app.setAvatar(await toAvatar(file));
    } catch {
      app.showError('Não consegui ler essa imagem. Tente um JPG ou PNG.');
    }
    input.value = ''; // permite escolher o mesmo arquivo de novo
  };

  const cards: [number, string][] = [
    [totalXp, 'XP total'],
    [stats.streak, 'Dias seguidos'],
    [stats.habitsDone, 'Hábitos cumpridos'],
    [stats.tasksDone, 'Tarefas concluídas'],
    [stats.activeHabits, 'Hábitos ativos'],
    [xpNeeded - xpInLevel, 'XP para o próximo nível'],
  ];

  return (
    <div className="profile">
      {user.avatarVersion ? (
        <img className="avatar" alt="Sua foto" src={`/api/profile/avatar?v=${encodeURIComponent(user.avatarVersion)}`} />
      ) : (
        <span className="avatar" aria-hidden="true">{displayName.charAt(0).toUpperCase()}</span>
      )}
      <div className="actions">
        <label className="filebtn">
          Trocar foto
          <input type="file" accept="image/*" onChange={pick} />
        </label>
        {user.avatarVersion && <button className="del" onClick={app.removeAvatar}>Remover foto</button>}
      </div>
      <h2>{displayName}</h2>
      <p className="note">
        {user.authKind === 'google' ? user.email : user.authKind === 'guest' ? 'Conta de convidado neste navegador' : 'Conta com username e senha'}
        <> · desde {user.memberSince.split('-').reverse().join('/')}</>
      </p>

      <div className="card profile-level-card">
        <b>Nível {level}</b>
        <progress className="bar" aria-label="XP para o próximo nível" value={xpInLevel} max={xpNeeded}>
          {xpInLevel} / {xpNeeded} XP
        </progress>
        <div className="xp">
          <span>{xpInLevel} / {xpNeeded} XP</span>
        </div>
      </div>

      <div className="stats">
        {cards.map(([value, label]) => (
          <div className="stat" key={label}>
            <b>{value}</b>
            <small>{label}</small>
          </div>
        ))}
      </div>

      <WeeklyProgress today={state.today} />
      <HabitCalendar today={state.today} memberSince={user.memberSince} />

      {user.authKind !== 'guest' && (
        <form className="card username-form" onSubmit={submit}>
          <label htmlFor="username">Nome de usuário</label>
          <input
            id="username"
            type="text"
            required
            pattern={USERNAME_PATTERN}
            title="De 3 a 20 letras sem acento, números ou _"
            maxLength={20}
            autoCapitalize="none"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              setSaved(false);
            }}
          />
          <div className="foot">
            <button className="btn" type="submit">Salvar</button>
            {saved && <span role="status">Salvo ✓</span>}
          </div>
        </form>
      )}
    </div>
  );
}
