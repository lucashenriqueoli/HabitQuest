interface Props {
  level: number;
  xpInLevel: number;
  xpNeeded: number;
}

export function XpBar({ level, xpInLevel, xpNeeded }: Props) {
  return (
    <header className="xpbar">
      <progress className="bar" aria-label="XP para o próximo nível" value={xpInLevel} max={xpNeeded}>
        {xpInLevel} / {xpNeeded} XP
      </progress>
      <div className="xp">
        <span>Nível {level}</span>
        <span>
          {xpInLevel} / {xpNeeded} XP
        </span>
      </div>
    </header>
  );
}
