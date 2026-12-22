import { useState } from 'react';

/** Exclusão em dois toques, sem diálogos do navegador. Sair do botão desarma. */
export function DeleteButton({ name, onConfirm }: { name: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      className={armed ? 'del arm' : 'del'}
      aria-label={armed ? `Confirmar exclusão de ${name}` : `Excluir ${name}`}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      onBlur={() => setArmed(false)}
    >
      {armed ? 'Excluir?' : '🗑️'}
    </button>
  );
}
