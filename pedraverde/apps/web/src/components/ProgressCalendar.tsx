import { useEffect, useMemo, useState } from 'react';
import type { ProgressDay } from '@pedraverde/shared';

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const pad = (value: number) => String(value).padStart(2, '0');
const isoDate = (year: number, month: number, day: number) => `${year}-${pad(month + 1)}-${pad(day)}`;
const shiftDate = (date: string, days: number) => {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

async function loadProgress(from: string, to: string): Promise<ProgressDay[]> {
  const query = new URLSearchParams({ from, to });
  const response = await fetch(`/api/progress?${query}`);
  if (!response.ok) throw new Error('Não foi possível carregar o histórico.');
  const result = await response.json() as { days: ProgressDay[] };
  return result.days;
}

function shortWeekday(date: string): string {
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' })
    .format(new Date(`${date}T12:00:00Z`)).replace('.', '');
}

export function WeeklyProgress({ today }: { today: string }) {
  const [days, setDays] = useState<ProgressDay[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const from = shiftDate(today, -6);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void loadProgress(from, today).then((result) => {
      if (active) setDays(result);
    }).catch(() => {
      if (active) setError('Não foi possível carregar o progresso.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [from, today]);

  const average = useMemo(() => {
    const scheduled = days.reduce((sum, day) => sum + day.scheduled, 0);
    const done = days.reduce((sum, day) => sum + day.done, 0);
    return scheduled ? Math.round(done / scheduled * 100) : null;
  }, [days]);

  return (
    <section className="card progress-card" aria-labelledby="weekly-progress-title">
      <div className="section-heading">
        <div>
          <h3 id="weekly-progress-title">Progresso da semana</h3>
          <p className="note">Hábitos concluídos nos últimos 7 dias</p>
        </div>
        {average !== null && !loading && <strong className="progress-summary">{average}%</strong>}
      </div>
      {loading ? <p className="empty compact-empty">Carregando progresso…</p> : error ? <p className="late" role="alert">{error}</p> : average === null ? (
        <p className="empty compact-empty">Ainda não havia hábitos previstos neste período.</p>
      ) : (
        <>
        <div className="weekly-chart" role="img" aria-label={`Progresso semanal: ${average}% dos hábitos previstos foram concluídos`}>
          {days.map((day) => (
            <div className="chart-day" key={day.date} aria-hidden="true">
              <span className="chart-percent">{day.scheduled ? `${day.percentage}%` : '—'}</span>
              <svg className="chart-track" viewBox="0 0 28 100" aria-hidden="true" focusable="false">
                <rect className="chart-track-bg" x="0" y="0" width="28" height="100" rx="6" />
                {day.scheduled > 0 && (() => {
                  const height = day.done > 0 ? Math.max(day.percentage, 3) : day.percentage;
                  return <rect className={day.complete ? 'chart-fill complete' : 'chart-fill'} x="0" y={100 - height} width="28" height={height} rx="6" />;
                })()}
              </svg>
              <b>{shortWeekday(day.date)} {Number(day.date.slice(8, 10))}</b>
              <small>{day.scheduled ? `${day.done}/${day.scheduled}` : '—'}</small>
            </div>
          ))}
        </div>
        <ul className="sr-only">
          {days.map((day) => (
            <li key={`text-${day.date}`}>
              {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${day.date}T12:00:00Z`))}:{' '}
              {day.scheduled ? `${day.done} de ${day.scheduled} hábitos concluídos (${day.percentage}%)` : 'nenhum hábito previsto'}
            </li>
          ))}
        </ul>
        </>
      )}
      <p className="progress-footnote">A porcentagem conta somente os hábitos previstos para cada dia.</p>
    </section>
  );
}

export function HabitCalendar({ today, memberSince }: { today: string; memberSince: string }) {
  const initialYear = Number(today.slice(0, 4));
  const initialMonth = Number(today.slice(5, 7)) - 1;
  const [visibleMonth, setVisibleMonth] = useState({ year: initialYear, month: initialMonth });
  const [days, setDays] = useState<ProgressDay[]>([]);
  const [selected, setSelected] = useState<ProgressDay | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const firstDate = isoDate(visibleMonth.year, visibleMonth.month, 1);
  const lastDate = isoDate(visibleMonth.year, visibleMonth.month, new Date(Date.UTC(visibleMonth.year, visibleMonth.month + 1, 0)).getUTCDate());
  const monthIsCurrent = visibleMonth.year === initialYear && visibleMonth.month === initialMonth;
  const queryEnd = monthIsCurrent && today < lastDate ? today : lastDate;
  const monthBeforeJoin = lastDate < memberSince;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setSelected(null);
    if (monthBeforeJoin) {
      setDays([]);
      setLoading(false);
      return () => { active = false; };
    }
    const from = firstDate < memberSince ? memberSince : firstDate;
    void loadProgress(from, queryEnd).then((result) => {
      if (active) setDays(result);
    }).catch(() => {
      if (active) setError('Não foi possível carregar este mês.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [firstDate, memberSince, monthBeforeJoin, queryEnd]);

  const lookup = useMemo(() => new Map(days.map((day) => [day.date, day])), [days]);
  const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(visibleMonth.year, visibleMonth.month, 15)));
  const gridStart = (new Date(Date.UTC(visibleMonth.year, visibleMonth.month, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(visibleMonth.year, visibleMonth.month + 1, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((gridStart + count) / 7) * 7 }, (_, index) => {
    const number = index - gridStart + 1;
    return number > 0 && number <= count ? number : null;
  });
  const canGoNext = visibleMonth.year < initialYear || (visibleMonth.year === initialYear && visibleMonth.month < initialMonth);
  const canGoPrevious = isoDate(visibleMonth.year, visibleMonth.month, 1) > memberSince.slice(0, 7) + '-01';

  const moveMonth = (amount: number) => {
    const value = new Date(Date.UTC(visibleMonth.year, visibleMonth.month + amount, 1));
    setVisibleMonth({ year: value.getUTCFullYear(), month: value.getUTCMonth() });
  };

  return (
    <section className="card calendar-card" aria-labelledby="habit-calendar-title">
      <div className="section-heading calendar-heading">
        <div>
          <h3 id="habit-calendar-title">Dias completos</h3>
          <p className="note">Um dia é marcado quando todos os hábitos previstos foram concluídos.</p>
        </div>
      </div>
      <div className="month-navigation">
        <button className="calendar-nav" type="button" aria-label="Mês anterior" disabled={!canGoPrevious || loading} onClick={() => moveMonth(-1)}>‹</button>
        <h4 aria-live="polite">{monthLabel}</h4>
        <button className="calendar-nav" type="button" aria-label="Próximo mês" disabled={!canGoNext || loading} onClick={() => moveMonth(1)}>›</button>
      </div>
      {loading ? <p className="empty compact-empty">Carregando calendário…</p> : error ? <p className="late" role="alert">{error}</p> : monthBeforeJoin ? (
        <p className="empty compact-empty">Este mês é anterior à sua jornada.</p>
      ) : (
        <>
          <div className="calendar-grid" role="group" aria-label={`Calendário de ${monthLabel}`}>
            {WEEKDAYS.map((weekday) => <span className="calendar-weekday" key={weekday}>{weekday}</span>)}
            {cells.map((number, index) => {
              if (!number) return <span className="calendar-blank" key={`blank-${index}`} aria-hidden="true" />;
              const date = isoDate(visibleMonth.year, visibleMonth.month, number);
              const record = lookup.get(date);
              const isFuture = date > today;
              const complete = record?.complete ?? false;
              const isSelected = selected?.date === date;
              const ariaLabel = isFuture ? `${number} de ${monthLabel}, futuro` : record?.scheduled
                ? `${number} de ${monthLabel}, ${record.done} de ${record.scheduled} hábitos concluídos${complete ? ', dia completo' : ''}`
                : `${number} de ${monthLabel}, sem hábitos previstos`;
              return (
                <button
                  className={`calendar-day${complete ? ' is-complete' : ''}${date === today ? ' is-today' : ''}${isSelected ? ' is-selected' : ''}`}
                  type="button"
                  key={date}
                  aria-label={ariaLabel}
                  aria-current={date === today ? 'date' : undefined}
                  aria-pressed={isSelected}
                  disabled={isFuture}
                  onClick={() => setSelected(record ?? { date, scheduled: 0, done: 0, complete: false, percentage: 0, habitNames: [], doneHabitNames: [] })}
                >
                  <span>{number}</span>
                  {complete && <span className="calendar-check" aria-hidden="true">✓</span>}
                </button>
              );
            })}
          </div>
          <div className="calendar-legend"><span className="legend-complete">✓</span> Dia completo <span className="legend-today" /> Hoje</div>
          {selected && (
            <div className="calendar-details" aria-live="polite">
              <strong>{new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${selected.date}T12:00:00Z`))}</strong>
              {selected.scheduled === 0 ? <p>Não havia hábitos previstos neste dia.</p> : (
                <>
                  <p>{selected.done} de {selected.scheduled} hábitos concluídos{selected.complete ? ' — dia completo!' : ''}</p>
                  {selected.habitNames.length > 0 && <small>Concluídos: {selected.doneHabitNames.length ? selected.doneHabitNames.join(', ') : 'nenhum'}</small>}
                </>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
