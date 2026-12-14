import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, Boxes, ChartNoAxesCombined, Compass, HeartHandshake, Scale, ShieldCheck, Sparkles } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { FoodAllocationStory } from '../components/FoodAllocationStory';
import { HarvestIllustration } from '../components/HarvestIllustration';
import { Reveal } from '../components/Reveal';
import { useWalkthrough } from '../components/walkthrough/WalkthroughProvider';
import { usePreferences } from '../components/PreferencesProvider';
import { exactPartitionCount, generateSamplePartitions } from '../utils/math';

const MODULES = [
  { n: '01', title: 'Mathematical Lab', desc: 'Explore exact partitions, Ramanujan congruences, and the possibilities inside every ration.', to: '/math-lab', icon: Boxes, tone: 'sage' },
  { n: '02', title: 'Allocation Engine', desc: 'Balance scarce stock across real needs. Compare strategies and understand every split.', to: '/allocation-engine', icon: Scale, tone: 'peach' },
  { n: '03', title: 'Emergency Simulator', desc: 'What if supply falls? What if demand surges? Test your response before a convoy leaves.', to: '/emergency-simulator', icon: ShieldCheck, tone: 'yellow' },
  { n: '04', title: 'Analytics and AI', desc: 'See fairness trends, inspect audit reports, and explain decisions from verified records.', to: '/impact-analytics', icon: ChartNoAxesCombined, tone: 'blue' },
];

export const LandingPage: React.FC = () => {
  const { startTour } = useWalkthrough();
  const { reducedMotion } = usePreferences();
  const systemReduced = useReducedMotion();
  const [demoN, setDemoN] = useState(6);
  const partitions = generateSamplePartitions(demoN, 6);
  return <div className="marketing-page">
    <section className="landing-intro" aria-labelledby="landing-title">
      <HarvestIllustration className="hero-harvest hero-harvest-left"/>
      <HarvestIllustration className="hero-harvest hero-harvest-right"/>
      <Reveal>
        <Link to="/how-it-works" className="announcement-pill"><span>BUILT FOR HUMANITY</span> Powered by mathematics <ArrowRight size={13}/></Link>
        <h1 id="landing-title">When food is limited,<br/><em>fairness shouldn’t be.</em></h1>
        <p className="hero-description">A bridge between the food we have and the people who need it.<br className="hidden sm:block"/> Plan, distribute, and explain—with care in every calculation.</p>
        <div className="hero-actions" data-tour="landing-cta"><Link to="/command-centre" className="btn-primary">Explore ANNA-SETU <ArrowRight size={16}/></Link><button type="button" className="btn-secondary" onClick={startTour}><Compass size={16}/> Take a Walkthrough</button></div>
        <p className="hero-signature">TEAM INFINOVA <span>✳</span> MATHEMATICAL INTELLIGENCE. HUMAN IMPACT.</p>
      </Reveal>
    </section>
    <section id="anna-setu-platform" className="story-section" aria-label="Interactive food allocation story"><Reveal><FoodAllocationStory/></Reveal><a href="#the-approach" className="scroll-cue">A fairer way forward <ArrowDown size={14}/></a></section>
    <section id="the-approach" className="marketing-section approach-section">
      <Reveal className="section-heading"><p className="page-kicker">EVERY SHARE HAS A STORY</p><h2>Big needs. Finite resources.<br/><em>Better decisions.</em></h2><p>During disasters, reserves rarely match demand. Give relief teams a clear way to turn verified stock into thoughtful, explainable allocations.</p></Reveal>
      <div className="approach-grid">{[
        { number: '01', title: 'Know the need.', text: 'Bring relief centres, vulnerable family counts, and warehouse stock into one reliable picture.', icon: HeartHandshake, tone: 'sage', detail: 'VERIFIED DEMAND & STOCK' },
        { number: '02', title: 'Find the fair share.', text: 'Compare Equal, Proportional, and Max-Min Fair strategies. See how every decision changes coverage.', icon: Scale, tone: 'peach', detail: 'EQUITABLE OPTIMIZATION' },
        { number: '03', title: 'Make it accountable.', text: 'Model discrete ration packages and explain allocation outcomes using verified records.', icon: ShieldCheck, tone: 'yellow', detail: 'PACKAGING & EXPLANATIONS' },
      ].map((item,i)=><Reveal key={item.number} delay={i*.08}><article className={`approach-card tone-${item.tone}`}><div className="approach-art"><span className="diagram-orbit"/><item.icon strokeWidth={1} aria-hidden="true"/><span className="approach-number">{item.number}</span></div><h3>{item.title}</h3><p>{item.text}</p><span className="card-caption">{item.detail}</span></article></Reveal>)}</div>
    </section>
    <section className="possibility-section" data-tour="landing-math">
      <div className="marketing-section possibility-inner"><Reveal><p className="page-kicker">SMALL UNITS. MANY POSSIBILITIES.</p><h2>There’s more than one<br/>way to make a difference.</h2><p>Integer partitions reveal how a fixed number of units can form different groups. Move the slider and watch the possibilities take shape.</p><Link to="/mathematics" className="text-link">Meet the mathematics <ArrowRight size={15}/></Link></Reveal>
        <Reveal className="partition-playground"><div className="partition-heading"><span className="page-kicker">THE PARTITION PLAYGROUND</span><Boxes size={20} strokeWidth={1.4}/></div><div className="partition-equation"><span>p({demoN})</span><span>=</span><strong>{exactPartitionCount(demoN).toString()}</strong></div><label className="partition-label" htmlFor="partition-units">Ration units <strong>{demoN}</strong></label><input id="partition-units" type="range" min={2} max={14} value={demoN} onChange={e=>setDemoN(Number(e.target.value))} aria-label="Interactive partition demo value n"/>
          <div className="partition-groups">{partitions.map((parts,i)=><div className="partition-group" key={i} aria-label={parts.join(' + ')}>{parts.map((n,j)=><motion.span key={j} layout={!reducedMotion && !systemReduced} transition={{duration:.35}} style={{flex:n}} className={`partition-piece piece-${j%3}`}>{n}</motion.span>)}</div>)}</div><p className="partition-note">{partitions.length} sample arrangements · {exactPartitionCount(demoN).toString()} total possibilities</p></Reveal>
      </div>
    </section>
    <section className="marketing-section modules-section"><Reveal className="section-heading"><p className="page-kicker">ONE CONNECTED WORKSPACE</p><h2>From “what if”<br/>to <em>“here’s the plan.”</em></h2><p>The tools to model, allocate, and explain. All working toward the same thing: support that reaches further.</p></Reveal><div className="module-grid">{MODULES.map((item,i)=><Reveal key={item.to} delay={i*.05}><Link to={item.to} className={`module-card tone-${item.tone}`}><div className="module-top"><item.icon size={32} strokeWidth={1.2}/><span>{item.n} / 04</span></div><h3>{item.title}</h3><p>{item.desc}</p><span className="card-link">Open workspace <ArrowRight size={16}/></span></Link></Reveal>)}</div></section>
    <section className="mission-section"><Reveal><span className="mission-star" aria-hidden="true">✳</span><p className="page-kicker">OUR GUIDING PRINCIPLE</p><blockquote>No vulnerable community should fall below a daily ration because a nearer camp was easier to reach.</blockquote><span className="mission-credit">ANNA-SETU · EQUITABLE HUMANITARIAN ALLOCATION</span></Reveal><HarvestIllustration className="mission-harvest"/></section>
    <section className="marketing-section use-case-section"><Reveal><p className="page-kicker">WHERE IT MATTERS</p><h2>For the teams<br/>who <em>show up.</em></h2><p>Flood relief. Food banks. Remote communities.<br/>Built for people making difficult decisions with care.</p><Link to="/impact" className="text-link">Explore the use cases <ArrowRight size={16}/></Link></Reveal><div className="use-case-art"><img src="/images/hero-slide-1.jpg" alt="Relief workers preparing food supplies for community members" loading="lazy"/><span><HeartHandshake size={18}/> HUMANITY AT THE CENTRE.</span></div></section>
    <section className="closing-section"><HarvestIllustration className="closing-harvest"/><Reveal><p className="page-kicker">READY WHEN THE RESERVES ARE NOT</p><h2>Every kilogram counts.<br/><em>Make every decision count, too.</em></h2><div className="hero-actions"><Link to="/command-centre" className="btn-primary">Launch Command Centre <ArrowRight size={16}/></Link><Link to="/how-it-works" className="btn-secondary"><Sparkles size={15}/> See how it works</Link></div></Reveal></section>
  </div>;
};
