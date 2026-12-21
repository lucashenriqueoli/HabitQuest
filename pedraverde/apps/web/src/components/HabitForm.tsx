import { useState, type FormEvent } from 'react';
import { XP_BY_DIFFICULTY, type Habit, type HabitDifficulty } from '@pedraverde/shared';
import { WEEKDAYS } from '../lib/date';

const COLORS = ['', '#c4553a', '#e3a63a', '#5f9a6b', '#6fa3c4', '#b58ae0', '#d96fa0'];
const OPTIONS: [HabitDifficulty, string][] = [
  ['easy', 'Fácil'],
  ['medium', 'Médio'],
  ['hard', 'Difícil'],
];

interface Props {
  onSubmit: (habit: Omit<Habit, 'id'>) => void;
  onCancel: () => void;
}

export function HabitForm({ onSubmit, onCancel }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState<HabitDifficulty>('easy');
  const [color, setColor] = useState('');
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);

  const toggleDay = (d: number) =>
    setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort());

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || days.length === 0) return;
    onSubmit({ name: name.trim(), description: description.trim(), difficulty, color, days });
  };

  return (
    <form onSubmit={submit}>
      <h3>Novo hábito</h3>
      <label htmlFor="hn">Nome</label>
      <input id="hn" type="text" required maxLength={50} value={name} onChange={(e) => setName(e.target.value)} />
      <label htmlFor="hd">Descrição</label>
      <textarea id="hd" rows={2} maxLength={120} value={description} onChange={(e) => setDescription(e.target.value)} />
      <label htmlFor="hf">Dificuldade</label>
      <select id="hf" value={difficulty} onChange={(e) => setDifficulty(e.target.value as HabitDifficulty)}>
        {OPTIONS.map(([value, label]) => (
          <option key={value} value={value}>
            {label} ({XP_BY_DIFFICULTY[value]} XP)
          </option>
        ))}
      </select>
      <label>Cor do hábito</label>
      <div className="sw">
        {COLORS.map((c, i) => (
          <label key={c || 'padrao'}>
            <input type="radio" name="cor" checked={color === c} onChange={() => setColor(c)} aria-label={`Cor ${i + 1}`} />
            <span style={{ background: c || 'var(--panel)' }} />
          </label>
        ))}
      </div>
      <label>Repete nos dias</label>
      <div className="days">
        {WEEKDAYS.map((label, d) => (
          <label key={label}>
            <input type="checkbox" checked={days.includes(d)} onChange={() => toggleDay(d)} />
            {label}
          </label>
        ))}
      </div>
      <div className="foot">
        <button className="btn" type="submit">Criar hábito</button>
        <button className="btn ghost" type="button" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
}
