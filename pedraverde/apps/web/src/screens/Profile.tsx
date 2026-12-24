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

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaved(await app.setUsername(username));
  };

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      await app.setAvatar(await toAvatar(file));
    } catch {
      app.showError('Não consegui ler essa imagem. Tente um JPG ou PNG.');
    }
    input.value = '';
  };

  const cards: [number, string][] = [
    [totalXp, 'XP total'],
    [stats.streak, 'Dias em sequência'],
    [stats.habitsDone, 'Hábitos concluídos'],
    [stats.tasksDone, 'Tarefas concluídas'],
    [stats.activeHabits, 'Hábitos ativos'],
    [xpNeeded - xpInLevel, 'XP para o próximo nível'],
  ];

  return (
    <div className="screen profile">
      <header className="profile-heading">
        {user.avatarVersion ? (
          <img className="avatar" alt={`Foto de ${displayName}`} src={`/api/profile/avatar?v=${encodeURIComponent(user.avatarVersion)}`} />
        ) : (
          <span className="avatar" aria-hidden="true">{displayName.charAt(0).toUpperCase()}</span>
        )}
        <div className="profile-heading-copy">
          <p className="eyebrow">Seu aventureiro</p>
          <h1>{displayName}</h1>
          <p className="screen-subtitle">
            {user.authKind === 'google' ? user.email : user.authKind === 'guest' ? 'Conta de convidado neste navegador' : 'Conta com username e senha'}
            {' · desde '}{user.memberSince.split('-').reverse().join('/')}
          </p>
        </div>
        <div className="profile-actions">
          <label className="btn btn-secondary filebtn">
            Trocar foto
            <input type="file" accept="image/*" onChange={pick} />
          </label>
          {user.avatarVersion && <button className="btn btn-tertiary" type="button" onClick={app.removeAvatar}>Remover foto</button>}
        </div>
      </header>

      <section className="level-card" aria-labelledby="level-title">
        <div className="level-card-heading">
          <div><p className="eyebrow">Progresso da jornada</p><h2 id="level-title">Nível {level}</h2></div>
          <strong className="total-xp">{totalXp} <span>XP total</span></strong>
        </div>
        <progress className="bar" aria-label="XP para o próximo nível" value={xpInLevel} max={xpNeeded}>{xpInLevel}/{xpNeeded}</progress>
        <div className="xp"><span>{xpInLevel} de {xpNeeded} XP</span><span>{xpNeeded - xpInLevel} XP para o próximo nível</span></div>
      </section>

      <section className="profile-section" aria-labelledby="statistics-title">
        <div className="section-toolbar"><div><p className="eyebrow">Suas conquistas</p><h2 id="statistics-title">Resumo</h2></div></div>
        <div className="stats">
          {cards.map(([value, label]) => (
            <div className="stat" key={label}><b>{value}</b><small>{label}</small></div>
          ))}
        </div>
      </section>

      <WeeklyProgress today={state.today} />
      <HabitCalendar today={state.today} memberSince={user.memberSince} />

      {user.authKind !== 'guest' && (
        <form className="editor-form username-form" onSubmit={submit}>
          <div className="form-heading"><div><p className="eyebrow">Conta</p><h2>Nome de usuário</h2></div></div>
          <div className="field-group">
            <label htmlFor="username">Seu username</label>
            <input id="username" type="text" required pattern={USERNAME_PATTERN} title="De 3 a 20 letras sem acento, números ou _" maxLength={20} autoCapitalize="none" value={username} onChange={(event) => { setUsername(event.target.value); setSaved(false); }} />
            <small className="field-hint">De 3 a 20 letras sem acento, números ou _.</small>
          </div>
          <div className="form-actions"><button className="btn btn-primary" type="submit">Salvar username</button>{saved && <span className="save-confirmation" role="status">Salvo ✓</span>}</div>
        </form>
      )}
    </div>
  );
}
