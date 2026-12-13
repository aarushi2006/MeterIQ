// Coordinates share a baseline so each span meets the next tower's insulator.
const towers = [[-50, 1.14], [199, .36], [390, .52], [696, 1], [1060, .62], [1430, .95]];
const levels = [36, 79, 122];

function Tower({ x, scale }) {
  return (
    <g transform={`translate(${x} ${320 - 300 * scale}) scale(${scale})`} fill="none" stroke="#071f30" strokeWidth="3">
      <path d="M-58 305 L-13 140 -9 24 0 0 9 24 13 140 58 305 M-44 303 L0 212 44 303 M-33 210H33 M-14 140H14" />
      <path d="M-56 300L34 211 -23 174 13 140 -12 104 11 65 -9 24H9L-11 65 12 104 -13 140 23 174 -34 211 56 300 M-44 260H44 M-23 174H23" strokeWidth="1.8" />
      {levels.map(y => <g key={y} transform={`translate(0 ${y})`}>
        <path d="M-65 0H65L11 -15H-11Z M-45 0l12 -8 10 8 12 -13 M45 0l-12 -8 -10 8 -12 -13" strokeWidth="2.4"/>
        {[-60,60].map(dx=><path key={dx} d={`M${dx} 0v16`} strokeWidth="5" strokeDasharray="2 1"/>)}
      </g>)}
      <circle r="3" fill="#ffb65a" stroke="none"/>
    </g>
  );
}

export default function GridLandscape() {
  return <svg className="mi-scene" aria-hidden="true" viewBox="0 0 1440 360" preserveAspectRatio="none">
    <defs>
      <radialGradient id="mi-sunset">
        <stop stopColor="#ffcc87"/><stop offset=".43" stopColor="#e69f74" stopOpacity=".62"/><stop offset="1" stopColor="#398891" stopOpacity="0"/>
      </radialGradient>
      <pattern id="mi-lights" width="19" height="11" patternUnits="userSpaceOnUse">
        <path stroke="#ffd694" strokeWidth="2" d="M1 2h3m6 0h2M5 8h3m7 0h3"/>
      </pattern>
    </defs>
    <ellipse cx="528" cy="286" rx="630" ry="235" fill="url(#mi-sunset)"/>
    <circle cx="537" cy="255" r="34" fill="#ffe6ac"/>
    <path fill="#316574" d="M0 247L115 220 211 252 297 238 370 254 439 249 514 267 680 234 711 237 816 195 914 242 1110 195 1440 259V360H0Z"/>
    <path fill="#174657" d="M0 230Q150 260 250 250T500 276T800 255T1100 271T1440 228V360H0Z"/>
    {Array.from({length:112},(_,i)=>{
      const height=10+((i*43+i*i*3)%53);
      return <g key={i} transform={`translate(${i*13} ${321-height})`}>
        <rect width="14" height={height} fill="#0e3446"/>
        <rect x="2" y="4" width="10" height={height-4} fill="url(#mi-lights)" opacity={i%3===0?.72:.35}/>
      </g>;
    })}
    {towers.slice(1).map(([x,s],i)=>{
      const [prev,p]=towers[i];
      return levels.flatMap(y=>[-60,60].map(dx=>{
        const a=320-(284-y)*p, b=320-(284-y)*s;
        const d=`M${prev+dx*p} ${a} Q${(prev+x+dx*(p+s))/2} ${(a+b)/2+(x-prev)*.27} ${x+dx*s} ${b}`;
        return <g key={i+'-'+y+'-'+dx}>
          <path d={d} stroke="#092736" strokeWidth="1.3" fill="none"/>
          {dx===60 && y===79 && <path d={d} fill="none" stroke="#a6fbe6" strokeWidth="2.6" strokeDasharray="10 440" className="mi-pulse"/>}
        </g>;
      }));
    })}
    {towers.map(([x,scale])=><Tower key={x} x={x} scale={scale}/>)}
    <path fill="#071f30" d="M0 280 Q120 327 240 315 T490 321 T740 303 T984 313 T1440 288 V360H0Z"/>
  </svg>;
}
