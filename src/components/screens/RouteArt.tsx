export const FleetMark = () => (<svg viewBox="0 0 36 36" aria-hidden="true" fill="currentColor"><path d="M1 30 15 5h6L7 30Zm10 0L23 9l12 21h-7l-5-10-6 10Z"/><path d="M20 30l3-5 3 5Z" fill="var(--blue)"/></svg>);

const road = 'M430 18C357 96 267 88 263 134S390 160 344 218S233 250 246 308S332 340 343 400';
export const RouteArt = () => (
  <svg className="topo" viewBox="0 0 400 385" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
    <g className="terrain">
      {Array.from({ length: 52 }, (_, i) => {
        const n = i * 5.2;
        return <path key={i} d={'M'+(91+n)+' -22 C'+(105+n)+' 76 '+(238+n)+' 54 '+(200+n*.88)+' 111 S'+(118+n*.87)+' 172 '+(171+n*.73)+' 218 S'+(343+n*.8)+' 278 '+(168+n*.9)+' 428'} />;
      })}
    </g>
    <g fill="none" strokeLinecap="round"><path d={road} stroke="var(--edge)" strokeWidth="9"/><path d={road} stroke="var(--blue)" strokeWidth="2.8"/><path d={road} stroke="var(--edge)" strokeWidth="1" strokeDasharray="2 6"/></g><g transform="translate(263 134)"><circle r="33" fill="var(--blue)" opacity=".12"/><circle r="25" fill="var(--glaze)" stroke="var(--edge)"/><circle r="19" fill="var(--action)"/><path d="M0 -11 8 9 0 5 -8 9Z" fill="var(--paper)" transform="rotate(18)"/></g><circle cx="344" cy="218" r="6" fill="var(--blue)" stroke="var(--panel)" strokeWidth="3"/>
  </svg>
);
