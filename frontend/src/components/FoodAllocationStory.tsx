import React, { useId, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { ArrowRight, Pause, Play, RotateCcw } from 'lucide-react';
import { usePreferences } from './PreferencesProvider';
import { computeFairAllocation } from '../utils/math';

const CENTRES = [
  { id: 'river', name: 'Riverside camp', families: 40, priorityWeight: 1, demandKg: 120 },
  { id: 'hill', name: 'Hill community', families: 60, priorityWeight: 1, demandKg: 180 },
  { id: 'valley', name: 'Valley relief hub', families: 100, priorityWeight: 1, demandKg: 300 },
];

export function FoodAllocationStory({ guided = false }: { guided?: boolean }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { amount: 0.15 });
  const systemReduced = useReducedMotion();
  const { reducedMotion } = usePreferences();
  const [paused, setPaused] = useState(false);
  const [stock, setStock] = useState(360);
  const [stage, setStage] = useState(2);
  const moving = visible && !systemReduced && !reducedMotion && !paused && stock > 0;
  const result = computeFairAllocation(stock, CENTRES, 'proportional');
  const coverage = Math.round(result.totalAllocatedKg / 600 * 100);
  const steps = ['Verify stock', 'Find the split', 'Reach every centre'];

  return <div ref={ref} className={`allocation-story ${moving ? 'is-playing' : 'is-paused'}`} data-tour="landing-hero">
    <div className="story-toolbar"><span><span className="story-status-dot" /> THE FOOD BRIDGE</span><span className="story-demo-label">INTERACTIVE DEMONSTRATION</span><button type="button" className="story-play" onClick={() => setPaused(p => !p)} aria-label={paused ? 'Play allocation animation' : 'Pause allocation animation'} aria-pressed={paused}>{paused ? <Play size={14}/> : <Pause size={14}/>}</button></div>
    <div className="story-stages" aria-label="Allocation story stages">
      {steps.map((s, i) => <React.Fragment key={s}><button type="button" onClick={() => setStage(i)} aria-pressed={stage === i} className={stage === i ? 'is-active' : ''}><span>0{i+1}</span> {s}</button>{i < 2 && <ArrowRight size={14} aria-hidden="true"/>}</React.Fragment>)}
    </div>
    <svg viewBox="0 0 960 390" className="allocation-drawing" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
      <title id={`${id}-title`}>Food allocation from a central warehouse to three relief centres</title>
      <desc id={`${id}-desc`}>{stock} kilograms of stock cover {coverage} percent of 600 kilograms of demand. {result.items.map(c => `${c.centreName}: ${Math.round(c.allocatedKg)} kilograms`).join('. ')}.</desc>
      <defs><pattern id={`${id}-dots`} width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="currentColor" opacity="0.12"/></pattern></defs>
      <rect width="960" height="390" fill={`url(#${id}-dots)`}/>
      <g fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.35"><path d="M35 340H920"/><path d="M35 350H920"/></g>
      <g fill="none" stroke="currentColor" strokeWidth="2" className="story-routes" opacity={stage === 0 ? .2 : 1}>
        <path d="M260 230H370Q405 230 405 195H465"/>
        {[95,195,295].map(y=><path key={y} d={`M500 195H570Q605 195 605 ${y}H724`} strokeDasharray="5 7" opacity={stage < 2 ? .25 : 1} />)}
      </g>
      <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d="M78 180L170 110L262 180V320H78Z" fill="var(--story-sage)"/>
        <path d="M65 182L170 99L275 182" fill="none"/>
        <path d="M111 320V213H229V320" fill="var(--story-paper)"/>
        <path d="M111 225H229M111 237H229M111 249H229" fill="none"/>
        <rect x="132" y="153" width="76" height="27" rx="13.5" fill="var(--story-paper)"/>
        <path d="M159 167H181M170 159V174"/>
        {[0,1,2].map(i=><g key={i} transform={`translate(${119+i*34} ${280-(i%2)*12})`}><rect width="28" height="29" rx="3" fill="var(--story-yellow)"/><path d="M10 0V9L14 6L18 9V0" fill="none"/></g>)}
        <path d="M42 319C28 298 31 275 39 282C45 288 42 301 42 319ZM42 319C49 300 65 297 63 306C61 312 50 316 42 319Z" fill="var(--story-sage)"/>
        <path d="M285 319C273 298 275 277 282 282C289 289 285 302 285 319ZM285 319C297 297 309 301 305 309C301 316 291 318 285 319Z" fill="var(--story-sage)"/>
      </g>
      <g stroke="currentColor" strokeWidth="2" opacity={stage === 0 ? .25 : 1}>
        <rect x="370" y="139" width="142" height="120" rx="25" fill="var(--story-paper)"/>
        <circle cx="441" cy="196" r="39" fill="var(--story-peach)"/>
        <path d="M421 194H461M441 177V216M423 177H459L465 194H417Z" fill="none" strokeLinecap="round"/>
        <circle cx="421" cy="210" r="10" fill="var(--story-paper)"/><circle cx="461" cy="210" r="10" fill="var(--story-paper)"/>
      </g>
      {[95,195,295].map((y,i)=><g key={y} opacity={stage < 2 ? .3 : 1} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <rect x="720" y={y-40} width="179" height="78" rx="16" fill={['var(--story-sage)','var(--story-peach)','var(--story-yellow)'][i]}/>
        <path d={`M735 ${y+15}L757 ${y-17}L779 ${y+15}ZM757 ${y-17}V${y+15}`} fill="var(--story-paper)"/>
        <text x="790" y={y-8} className="story-svg-label" stroke="none">{['RIVERSIDE','HILL','VALLEY'][i]}</text>
        <text x="790" y={y+15} className="story-svg-value" stroke="none">{Math.round(result.items[i].allocatedKg)} kg</text>
      </g>)}
      {stage > 0 && [0,1,2].map(i=><motion.g key={i} initial={false} animate={moving && stock > 0 ? { x: stage === 1 ? [260,300,370] : [500,570,605,698], y: stage === 1 ? [230,230,195] : [195,195,95+i*100,95+i*100], opacity: [0,1,1,0] } : { x: stage === 1 ? 305 : 640, y: stage === 1 ? 230 : 95+i*100, opacity: stock > 0 ? 1 : 0 }} transition={{ duration: moving ? 3.8 : 0, repeat: moving ? Infinity : 0, delay: moving ? i*.8 : 0, ease: 'linear' }}><rect x="-11" y="-11" width="22" height="22" rx="4" fill="var(--story-yellow)" stroke="currentColor" strokeWidth="1.8"/><path d="M-4-10V-3L0-6L4-3V-10" fill="none" stroke="currentColor" strokeWidth="1.3"/></motion.g>)}
      <text x="170" y="371" textAnchor="middle" className="story-svg-label">CENTRAL WAREHOUSE</text><text x="441" y="294" textAnchor="middle" className="story-svg-label">PROPORTIONAL SPLIT</text>
      <g className="story-sun" stroke="currentColor" strokeWidth="1.6" fill="var(--story-yellow)"><circle cx="330" cy="65" r="18"/><path d="M330 36V29M330 94V101M301 65H294M359 65H366M309 44L304 39M351 86L356 91M351 44L356 39M309 86L304 91"/></g>
      <path d="M50 65C60 49 73 49 83 65C96 61 102 69 101 76H40C38 68 44 63 50 65Z" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".45"/>
    </svg>
    <div className="story-caption" aria-live="polite"><span className="story-caption-number">0{stage+1}</span><p>{['Start with what you have. Verify the stock before making a plan.', 'Make every kilogram count. Find a split that reflects demand.', 'Different needs. The same share of demand covered at every centre.'][stage]}</p></div>
    <div className="story-console">
      <div className="story-stock"><label htmlFor={`${id}-stock`}>Available food <strong>{stock} <span>kg</span></strong></label><input id={`${id}-stock`} type="range" min="0" max="600" step="30" value={stock} onChange={e=>{setStock(Number(e.target.value));setStage(2);}} aria-label="Available food stock in kilograms"/><div className="story-range-labels"><span>0 kg</span><span>Move the slider. See the difference.</span><span>600 kg</span></div></div>
      <div className="story-coverage"><span>DEMAND COVERED</span><strong>{coverage}<small>%</small></strong><span>of 600 kg across 3 centres</span></div>
    </div>
    {guided && <div className="story-centre-results">{result.items.map(c=><div key={c.centreId}><span>{c.centreName}</span><strong>{Math.round(c.allocatedKg)} / {c.demandKg} kg</strong><div className="story-meter"><span style={{width:`${c.satisfactionPercent}%`}}/></div></div>)}</div>}
    <div className="story-footnote"><span>Illustrative scenario · equal priority weights · proportional allocation</span><button type="button" onClick={()=>{setStock(360);setStage(0);}}><RotateCcw size={12}/> Reset story</button></div>
  </div>;
}
