interface Props {
  level: number;
  xpInLevel: number;
  xpNeeded: number;
}

export function XpBar({ level, xpInLevel, xpNeeded }: Props) {
  return (
    <header className="xpbar">
      <div
        className="bar"
        role="progressbar"
        aria-label="XP para o próximo nível"
        aria-valuenow={xpInLevel}
        aria-valuemax={xpNeeded}
      >
        <i style={{ width: `${(xpInLevel / xpNeeded) * 100}%` }} />
      </div>
      <div className="xp">
        <span>Nível {level}</span>
        <span>
          {xpInLevel} / {xpNeeded} XP
        </span>
      </div>
    </header>
  );
}
