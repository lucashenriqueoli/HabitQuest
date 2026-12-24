import { useState, type KeyboardEvent } from 'react';

const NODES = [
  { title: 'Aldeia de Pedraverde', kind: 'Ambiente', icon: '⌂', text: 'A manhã chega à aldeia. Entre campos e telhados de madeira, começa uma jornada construída passo a passo.' },
  { title: 'Bram, o ferreiro', kind: 'Missão', icon: '⚒', text: 'Bram precisa de ajuda para preparar a forja. Um pequeno favor pode fortalecer os laços da aldeia.' },
  { title: 'Rato do celeiro', kind: 'Encontro', icon: '✦', text: 'Há barulhos entre os sacos de grãos. O rato é rápido, mas talvez só esteja procurando um lugar seguro.' },
  { title: 'Ponte do rio', kind: 'Ambiente', icon: '⌁', text: 'A velha ponte cruza o rio e abre o caminho para as terras além da aldeia.' },
  { title: 'Slime da clareira', kind: 'Encontro', icon: '◉', text: 'Uma criatura gelatinosa balança entre as flores. A clareira guarda mais curiosidades do que perigos.' },
  { title: 'Anciã Mira', kind: 'Missão', icon: '✧', text: 'Mira conhece as histórias da floresta. Ela compartilha uma pista para quem chega com paciência e atenção.' },
  { title: 'Orla da floresta', kind: 'Ambiente', icon: '♧', text: 'As árvores ficam mais altas e a trilha se estreita. A floresta começa aqui.' },
  { title: 'Primeiro goblin', kind: 'Encontro', icon: '◇', text: 'Uma silhueta aparece entre as árvores. O primeiro encontro é uma história para observar e compreender — sem batalha ou placar.' },
] as const;

const POSITIONS = [
  { x: 170, y: 850 }, { x: 430, y: 735 }, { x: 250, y: 620 }, { x: 520, y: 510 },
  { x: 335, y: 400 }, { x: 570, y: 295 }, { x: 360, y: 190 }, { x: 545, y: 90 },
];

interface Props { level: number }

export function Path({ level }: Props) {
  const [selected, setSelected] = useState(() => Math.min(level - 1, NODES.length - 1));
  const current = Math.min(level - 1, NODES.length - 1);
  const selectedNode = NODES[selected] ?? NODES[0]!;
  const activate = (index: number) => {
    if (index <= current) setSelected(index);
  };
  const handleKeyDown = (event: KeyboardEvent<SVGGElement>, index: number) => {
    if ((event.key === 'Enter' || event.key === ' ') && index <= current) {
      event.preventDefault();
      setSelected(index);
    }
  };

  return (
    <div className="path-screen">
      <header className="screen-heading path-heading">
        <div><p className="eyebrow">Terras de Pedraverde</p><h1>O Caminho</h1><p className="screen-subtitle">A trilha se revela conforme você avança de nível.</p></div>
        <span className="path-level-badge">Nível {level}</span>
      </header>
      <p className="path-intro-note">Cada parada guarda um trecho da história. Toque nos pontos já alcançados para reler a cena.</p>
      <section className="path-map-card" aria-label="Mapa da jornada">
        <svg className="path-map" viewBox="0 0 700 940" role="group" aria-labelledby="map-title map-description">
          <title id="map-title">Mapa da jornada de Pedraverde</title>
          <desc id="map-description">Trilha ilustrada que atravessa a aldeia, cruza o rio e segue até a floresta. Os pontos ficam disponíveis conforme seu nível.</desc>
          <defs>
            <linearGradient id="meadow" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0" stopColor="#72996a" />
              <stop offset="1" stopColor="#3f714e" />
            </linearGradient>
            <linearGradient id="river" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#7db3ac" />
              <stop offset="1" stopColor="#4b8790" />
            </linearGradient>
          </defs>
          <rect width="700" height="940" rx="24" fill="url(#meadow)" />
          <path d="M0 205 Q155 160 290 226 T700 205 V0 H0Z" fill="#285741" opacity=".72" />
          <path d="M0 262 Q120 210 245 273 T465 240 T700 265" fill="none" stroke="#9bb477" strokeWidth="22" opacity=".22" />
          <path d="M0 555 Q105 510 208 555 T410 558 T700 520 L700 602 Q580 634 454 610 T214 604 T0 633Z" fill="url(#river)" opacity=".92" />
          <path d="M0 575 Q100 538 207 578 T412 582 T700 548" fill="none" stroke="#b8d5bb" strokeWidth="5" opacity=".6" />
          <path d="M80 875 C260 830 310 770 420 732 S230 653 300 620 S540 580 515 510 S290 457 342 400 S575 342 575 295 S378 244 365 190 S510 145 545 90" fill="none" stroke="#e4c985" strokeWidth="18" strokeLinecap="round" opacity=".75" />
          <path d="M80 875 C260 830 310 770 420 732 S230 653 300 620 S540 580 515 510 S290 457 342 400 S575 342 575 295 S378 244 365 190 S510 145 545 90" fill="none" stroke="#f4e7c8" strokeWidth="3" strokeLinecap="round" strokeDasharray="5 13" opacity=".85" />
          {/* Aldeia: casas simples em formas SVG locais, sem recursos externos. */}
          <g fill="#b86c49" stroke="#523d2b" strokeWidth="4">
            <path d="M66 800h74v51H66z M58 800l45-38 45 38z" />
            <path d="M165 846h64v43h-64z M158 846l39-32 39 32z" />
            <path d="M72 878h55v38H72z M67 878l30-27 34 27z" />
          </g>
          <g fill="#264b3a" opacity=".95">
            <circle cx="82" cy="145" r="55" /><circle cx="166" cy="119" r="66" /><circle cx="260" cy="152" r="58" />
            <circle cx="615" cy="122" r="70" /><circle cx="647" cy="215" r="54" /><circle cx="78" cy="345" r="66" />
            <circle cx="626" cy="390" r="63" /><circle cx="91" cy="700" r="52" /><circle cx="638" cy="730" r="66" />
          </g>
          <path d="M445 546 Q512 527 581 548 L574 576 Q511 559 449 579Z" fill="#8c6744" stroke="#4c3c2a" strokeWidth="5" />
          <path d="M460 542v34 M485 538v33 M510 537v34 M535 539v34 M560 543v31" stroke="#dbc18a" strokeWidth="5" />
          <g fill="#d9bd72" opacity=".75">
            <path d="M385 835l22-10 15 8-20 12z M448 784l16-7 15 8-17 9z M233 714l19-9 15 10-18 9z" />
            <path d="M425 350l25-12 17 8-24 12z M477 260l20-10 15 9-18 11z" />
          </g>
          {NODES.map((node, index) => {
            const position = POSITIONS[index]!;
            const unlocked = index <= current;
            const completed = index < current;
            const isCurrent = index === current;
            const status = completed ? 'concluído' : isCurrent ? 'atual' : 'bloqueado';
            return (
              <g
                key={node.title}
                className={`map-node${unlocked ? ' unlocked' : ' locked'}${isCurrent ? ' current' : ''}${completed ? ' completed' : ''}`}
                role="button"
                aria-disabled={!unlocked}
                aria-label={`${node.title}, ${node.kind}, ${status}${unlocked ? '' : `, desbloqueia no nível ${index + 1}`}`}
                tabIndex={unlocked ? 0 : -1}
                onClick={() => activate(index)}
                onKeyDown={(event) => handleKeyDown(event, index)}
                transform={`translate(${position.x} ${position.y})`}
              >
                {isCurrent && <circle className="node-pulse" r="43" />}
                <circle className="node-disc" r="31" />
                <text className="node-icon" textAnchor="middle" y="9">{unlocked ? node.icon : '·'}</text>
                <text className="node-level" textAnchor="middle" y="52">{index + 1}</text>
              </g>
            );
          })}
        </svg>
      </section>
      <div className="path-legend" aria-label="Legenda do mapa">
        <span><i className="legend-dot active-dot" /> Disponível</span>
        <span><i className="legend-dot locked-dot" /> Bloqueado</span>
      </div>
      <section className="card scene-card" aria-live="polite">
        <div className="scene-kicker">{selectedNode.kind} · Parada {selected + 1}</div>
        <h3>{selectedNode.title}</h3>
        <p>{selectedNode.text}</p>
        {selected > current && <small>Alcance o nível {selected + 1} para chegar a esta parada.</small>}
      </section>
    </div>
  );
}
