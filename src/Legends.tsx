import {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import {ArrowRight, Snowflake} from 'lucide-react';
import './legends.css';

const legends = [
 {id:'arthur',name:'Arthur Morgan',game:'Red Dead Redemption 2',quote:'You and me, we’re more ghosts than people.',app:1174180,color:'#eea768',position:'88% center'},
 {id:'kratos',name:'Kratos',game:'God of War',quote:'Do not be sorry. Be better.',app:1593500,color:'#91d9ed',position:'60% center'},
 {id:'chief',name:'Master Chief',game:'Halo 2',quote:'I need a weapon.',app:976730,color:'#b2d987',position:'65% center'},
];
// Choose once per document, including in React StrictMode. Storage is optional.
function chooseLegend(){
 let previous='';try{previous=sessionStorage.getItem('savefile-last-legend')||''}catch{}
 const candidates=legends.filter(l=>l.id!==previous);
 const selected=candidates[Math.floor(Math.random()*candidates.length)];
 try{sessionStorage.setItem('savefile-last-legend',selected.id)}catch{}
 return selected;
}
const legend=chooseLegend();
const DURATION=3000;

export default function Legends({children}:{children:ReactNode}){
 const [visible,setVisible]=useState(true),[elapsed,setElapsed]=useState(0),[failed,setFailed]=useState(false);
 const [reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 const skip=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  const query=window.matchMedia('(prefers-reduced-motion: reduce)');
  const change=()=>setReduced(query.matches);query.addEventListener('change',change);
  return()=>query.removeEventListener('change',change);
 },[]);
 useEffect(()=>{
  if(!visible)return;
  const oldOverflow=document.body.style.overflow;
  const previousFocus=document.activeElement;
  document.body.style.overflow='hidden';skip.current?.focus({preventScroll:true});
  const start=performance.now();let frame=0;
  const tick=()=>{const t=Math.min(DURATION,performance.now()-start);setElapsed(t);if(t<DURATION)frame=requestAnimationFrame(tick)};
  frame=requestAnimationFrame(tick);
  const timeout=window.setTimeout(()=>setVisible(false),DURATION);
  const key=(event:KeyboardEvent)=>{if(event.key==='Escape')setVisible(false)};
  window.addEventListener('keydown',key);
  return()=>{cancelAnimationFrame(frame);clearTimeout(timeout);window.removeEventListener('keydown',key);document.body.style.overflow=oldOverflow;if(previousFocus instanceof HTMLElement)previousFocus.focus({preventScroll:true})};
 },[visible]);
 const count=reduced?legend.quote.length:Math.floor(Math.max(0,elapsed-250)/28);
 const percent=Math.min(100,Math.round(elapsed/2700*100));
 return <><div inert={visible} aria-hidden={visible?true:undefined}>{children}</div>{visible&&
 <section className={`legends-splash${elapsed>=2700?' legends-leaving':''}${failed?' legends-art-failed':''}`} role="dialog" aria-modal="true" aria-labelledby="legends-title" style={{'--legend-color':legend.color} as CSSProperties}>
  <div className="legends-art" aria-hidden="true"><img src={`https://cdn.akamai.steamstatic.com/steam/apps/${legend.app}/${legend.id==='chief'?'library_600x900_2x.jpg':'library_hero.jpg'}`} alt="" fetchPriority="high" style={{objectPosition:legend.position}} onError={()=>setFailed(true)}/></div>
  <div className="legends-shade"/><div className="legends-orbit" aria-hidden="true"/>
  <div className="legends-snow" aria-hidden="true">{Array.from({length:16},(_,i)=><i key={i} style={{left:`${(i*37)%100}%`,animationDelay:`-${i*.47}s`,animationDuration:`${5+i%4}s`}}/>)}</div>
  <header className="legends-top"><div><span className="legends-brand">SAVEFILE<span> LEGENDS</span></span><span className="legends-edition"><Snowflake size={12}/> HOLIDAY EDITION</span></div><button ref={skip} className="legends-skip" onClick={()=>setVisible(false)}>Skip <ArrowRight size={16}/></button></header>
  <div className="legends-copy"><p className="legends-kicker">THE CHARACTERS STAY WITH US.</p><h1 id="legends-title">{legend.name}</h1><p className="legends-game">{legend.game}</p><blockquote aria-label={legend.quote}><span aria-hidden="true">“{legend.quote.slice(0,count)}<span className="legends-cursor"/>”</span></blockquote></div>
  <div className="legends-bottom"><div className="legends-load-label"><span>YOUR NEXT CHAPTER AWAITS</span><span aria-hidden="true">{percent.toString().padStart(2,'0')}%</span></div><div className="legends-track" role="progressbar" aria-label="Opening SaveFile" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{transform:`scaleX(${percent/100})`}}/></div><div className="legends-caption"><span>Opening your space</span><span>Snow outside. Legends inside.</span></div></div>
 </section>}</>;
}
