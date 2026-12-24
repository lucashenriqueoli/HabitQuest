import { useState } from 'react';

/** Exclusão em dois toques, sem diálogos do navegador. Sair do botão desarma. */
export function DeleteButton({ name, onConfirm }: { name: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      className={armed ? 'icon-button delete-button arm' : 'icon-button delete-button'}
      aria-label={armed ? `Confirmar exclusão de ${name}` : `Excluir ${name}`}
      title={armed ? 'Toque novamente para excluir' : 'Excluir'}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      onBlur={() => setArmed(false)}
    >
      {armed ? <span className="delete-confirm">Excluir?</span> : (
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9 7V4.5h6V7m2 0-.8 12.5H7.8L7 7m3.5 3v6m3-6v6" /></svg>
      )}
    </button>
  );
}
