import {useEffect,useRef,useState} from 'react'
import {supabase} from './supabase'
import {founder} from './Circle'
import './solstice.css'
const portraits=[0,6,3,21,28,30]
export function face(n:number){return '/faces/'+portraits[n-1]+'.jpg'}
export function Passport({uid,name,handle,photo,days,effect,equip}:{uid:string;name:string;handle:string;photo:string;days:number;effect:number;equip:(n:number)=>void}){
 const card=useRef<HTMLCanvasElement>(null),[ready,set]=useState(false),[error,msg]=useState(''),[busy,lock]=useState(false)
 useEffect(()=>{
 let live=true
 set(false)
 async function draw(){
 const db=supabase!
 const [games,films]=await Promise.all([db.from('savefile_games').select('id',{count:'exact',head:true}),db.from('screenfile_titles').select('id',{count:'exact',head:true})])
 if(!live)return
 const cover=new Image(),avatar=new Image()
 cover.src='/lodge.webp';avatar.src=effect?face(effect):photo||'/savefile-512.png'
 await Promise.all([cover.decode(),avatar.decode()])
 if(!live)return
 const c=card.current!.getContext('2d')!
 c.fillStyle='#091518';c.fillRect(0,0,1080,1500)
 c.drawImage(cover,-680,0,1800,600)
 const g=c.createLinearGradient(0,220,0,600);g.addColorStop(0,'transparent');g.addColorStop(1,'#091518');c.fillStyle=g;c.fillRect(0,220,1080,380)
 function print(s:string,y:number,size:number,color='#fff7ed',x=72,w=935){c.fillStyle=color;c.font='900 '+size+'px Arial';c.fillText(s,x,y,w)}
 print('SAVEFILE   /   PASSPORT',100,45)
 c.save();c.beginPath();c.arc(205,538,135,0,Math.PI*2);c.clip();c.drawImage(avatar,70,403,270,270);c.restore()
 print(uid===founder?'♛  FOUNDER':'MEMBER',610,42,'#ffd176',390)
 print(name,804,98);print(handle?'@'+handle:'PLAYER',875,43,'#ffb375')
 print('GAMES',1010,30,'#64ebd5');print('SCREENFILE',1010,30,'#64ebd5',385);print('XP',1010,30,'#64ebd5',760)
 print(String(games.count??'—'),1110,80);print(String(films.count??'—'),1110,80,'white',385);print(String(days*10+Math.floor(days/20)*200),1110,74,'white',760,255)
 print(days+' ACTIVE DAYS    /    WINTER EDITION',1230,38)
 c.fillStyle='#8fe4c9';c.fillRect(72,1300,935,5)
 print('SF    /    '+uid.slice(0,13).toUpperCase(),1400,48,'#ffbf7e')
 set(true)
 }
 draw().catch(()=>msg('Could not draw your passport. Reopen to retry.'))
 return()=>{live=false}
 },[uid,name,handle,photo,days,effect])
 return <main className="terminal passportPage"><div><canvas width="1080" height="1500" ref={card} aria-label={name+' SaveFile Passport'}/></div><section><small>MEMBERS ONLY　 /　 01</small><h1>SaveFile Passport</h1>
 <p>Your name, portrait, totals and XP travel with the card. Download a snapshot to share.</p>
 <div className="refine"><button className="primary" disabled={!ready} onClick={()=>{const a=document.createElement('a');a.href=card.current!.toDataURL();a.download='SaveFile-Passport.png';a.click()}}>Download PNG ↓</button><a href="#dashboard">Dashboard</a></div>
 <h2>Motion portraits</h2><p>Equip a moving portrait on your dashboard and passport. Your original profile photo stays saved.</p>
 <div className="motionGrid">{['Original','Ace','Nova','Echo','Hex','Captain','Orbit'].map((title,i)=><button key={i} disabled={busy||!!i&&days<1+(i-1)*4} aria-pressed={effect===i} onClick={async()=>{lock(true);const r=await supabase!.rpc('motion_avatar',{choice:i});lock(false);if(r.error)msg(r.error.message);else equip(i)}}>
 <span className={i?'floatFace motion'+i:''}><img src={i?face(i):photo||'/savefile-512.png'} alt=""/></span>{i&&days<1+(i-1)*4?'Day '+(1+(i-1)*4):title}</button>)}</div>
 <p role="status">{error}</p></section></main>
}
