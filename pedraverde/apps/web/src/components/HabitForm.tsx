import { useId, useState, type FormEvent } from 'react';
import { XP_BY_DIFFICULTY, type Habit, type HabitDifficulty } from '@pedraverde/shared';
import { WEEKDAYS } from '../lib/date';

const COLORS = ['', '#c4553a', '#e3a63a', '#5f9a6b', '#6fa3c4', '#b58ae0', '#d96fa0'];
const OPTIONS: [HabitDifficulty, string][] = [
  ['easy', 'Fácil'],
  ['medium', 'Médio'],
  ['hard', 'Difícil'],
];

interface Props {
  initial?: Habit;
  onSubmit: (habit: Omit<Habit, 'id'>) => Promise<boolean>;
  onCancel: () => void;
}

export function HabitForm({ initial, onSubmit, onCancel }: Props) {
  const id = useId().replaceAll(':', '');
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [difficulty, setDifficulty] = useState<HabitDifficulty>(initial?.difficulty ?? 'easy');
  const [color, setColor] = useState(initial?.color ?? '');
  const [days, setDays] = useState<number[]>(initial ? [...initial.days] : [0, 1, 2, 3, 4, 5, 6]);
  const [daysError, setDaysError] = useState(false);
  const [saving, setSaving] = useState(false);

  const toggleDay = (day: number) => {
    setDays((current) => current.includes(day)
      ? current.filter((value) => value !== day)
      : [...current, day].sort());
    setDaysError(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!days.length) {
      setDaysError(true);
      return;
    }
    setSaving(true);
    try {
      await onSubmit({ name: name.trim(), description: description.trim(), difficulty, color, days });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="editor-form" onSubmit={submit}>
      <div className="form-heading">
        <div>
          <p className="eyebrow">{initial ? 'Ajuste da rotina' : 'Nova rotina'}</p>
          <h2>{initial ? 'Editar hábito' : 'Criar hábito'}</h2>
        </div>
        <button className="icon-button form-close" type="button" aria-label="Cancelar" onClick={onCancel}>×</button>
      </div>
      <div className="form-fields">
        <div className="field-group">
          <label htmlFor={`${id}-name`}>Nome do hábito</label>
          <input id={`${id}-name`} type="text" required maxLength={50} autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex.: Ler por 20 minutos" />
          <small className="field-hint">Nomes repetidos não serão aceitos.</small>
        </div>
        <div className="field-group">
          <label htmlFor={`${id}-description`}>Descrição <span>Opcional</span></label>
          <textarea id={`${id}-description`} rows={2} maxLength={120} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Uma pequena nota para lembrar o objetivo" />
        </div>
        <div className="field-group">
          <label htmlFor={`${id}-difficulty`}>Dificuldade</label>
          <select id={`${id}-difficulty`} value={difficulty} onChange={(event) => setDifficulty(event.target.value as HabitDifficulty)}>
            {OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>{label} · {XP_BY_DIFFICULTY[value]} XP</option>
            ))}
          </select>
        </div>
        <fieldset className="field-group color-field">
          <legend>Cor do cartão</legend>
          <div className="sw">
            {COLORS.map((value, index) => (
              <label className="swatch-option" key={value || 'padrao'}>
                <input type="radio" name={`${id}-color`} checked={color === value} onChange={() => setColor(value)} aria-label={index === 0 ? 'Cor padrão' : `Cor ${index}`} />
                <span className={`swatch swatch-${index}`} />
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="field-group schedule-field">
          <legend>Repetir nos dias</legend>
          <div className="days">
            {WEEKDAYS.map((label, day) => (
              <label className="day-option" key={label}>
                <input type="checkbox" checked={days.includes(day)} onChange={() => toggleDay(day)} />
                <span>{label}</span>
              </label>
            ))}
          </div>
          {daysError && <small className="field-error" role="alert">Escolha pelo menos um dia.</small>}
        </fieldset>
      </div>
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Salvando…' : initial ? 'Salvar alterações' : 'Adicionar hábito'}</button>
        <button className="btn btn-secondary" type="button" onClick={onCancel} disabled={saving}>Cancelar</button>
      </div>
    </form>
  );
}
