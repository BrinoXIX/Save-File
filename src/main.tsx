import Brand from './Brand'
import {useLoginArt} from './LoginArt'
import {Social} from './Social'
const Dashboard=React.lazy(()=>import('./Dashboard'));

import SharedCollection from './Sharing';
import {Snowfall,ChristmasScene,HolidayLights} from './Holiday';
import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import type {Session} from '@supabase/supabase-js';
import {Save,LoaderCircle,LogIn,ArrowLeft} from 'lucide-react';
import {supabase,configured} from './supabase';
import './screenfile.css';
import './styles.css';
import './holiday.css';
import './studio.css';
import './club.css';
import './flight.css';
import './aurora.css';
import './edition.css';
import './atelier.css';
import './v3.css'
import './glass.css'
import './collection.css'
import './prism.css'
function App(){
 const [route,setRoute]=useState(location.hash||'#dashboard');
 useEffect(()=>{const change=()=>{setRoute(location.hash||'#dashboard');window.scrollTo({top:0,behavior:'instant'})};window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change)},[]);
 const [session,setSession]=useState<Session|null>(null),[loading,setLoading]=useState(true),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[mode,setMode]=useState<'login'|'signup'|'reset'|'update'>('login'),[displayName,setDisplayName]=useState(''),[confirmation,setConfirmation]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{document.documentElement.dataset.theme=localStorage.getItem('savefile-theme')||'dark';if(!supabase){setLoading(false);return}let active=true;const {data:{subscription}}=supabase.auth.onAuthStateChange((event,s)=>{if(!active)return;if(event==='PASSWORD_RECOVERY')setMode('update');setSession(s);setLoading(false)});supabase.auth.getSession().then(({data,error})=>{if(active){setSession(data.session);if(error)setError(error.message);setLoading(false)}}).catch(()=>{if(active){setError('Could not restore your session. Please sign in again.');setLoading(false)}});return()=>{active=false;subscription.unsubscribe()}},[]);
 async function submit(e:React.FormEvent){e.preventDefault();if(!supabase)return;setBusy(true);setError('');setNotice('');try{if(mode==='signup'){const form=new FormData(e.currentTarget as HTMLFormElement)
 const username=String(form.get('username')||'').trim().toLowerCase(),age=Number(form.get('age'))
 if(!/^[a-z0-9_]{3,25}$/.test(username))throw Error('Use 3–25 letters, digits or underscores for your username.')
 if(!Number.isInteger(age)||age<1||age>120)throw Error('Enter your age in whole years.')
 if(!form.has('privacy'))throw Error('Please read and accept the privacy policy.')
 if(password!==confirmation)throw Error('Passwords do not match.');if(!displayName.trim())throw Error('Enter your display name.');const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{display_name:displayName.trim(),username,age_at_signup:age,privacy_version:"2026-12-24",privacy_accepted_at:new Date().toISOString()},emailRedirectTo:window.location.origin}});if(error)throw error;setPassword('');setConfirmation('');if(!data.session){setNotice('Check your email to confirm your account, then sign in. If you already have an account, use Sign in.');setMode('login')}else{location.hash=screen?'screenfile':'dashboard'}}else if(mode==='reset'){const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin});if(error)throw error;setNotice('If an account exists, a password reset email will arrive shortly.');}else if(mode==='update'){const {error}=await supabase.auth.updateUser({password});if(error)throw error;setPassword('');setMode('login');setNotice('Password updated.');}else{const {error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;setPassword('');window.scrollTo({top:0,behavior:'instant'});}}catch(e:any){setError(e.message||'Could not complete this request.')}finally{setBusy(false)}}
 const screen=route.startsWith('#screenfile')
 const art=useLoginArt(loading||session?'':screen?'screenfile':'savefile')
 if(loading&&configured)return null
 if(configured&&!loading&&!session&&route.startsWith('#player/'))return <div className="airport"><Social guest player={route.split('/')[1]}/></div>
 if(configured&&!loading&&session&&mode!=='update')return <React.Suspense fallback={null}><Dashboard key={session.user.id} user={session.user} route={route}/></React.Suspense>;
 return <main data-world={screen?"screen":"game"} style={art} className="entry3"><div className="scene3"><div className="snow3"/><div className="bauble" aria-hidden="true">❄</div><div><span>WINTER EDITION</span><h2>{screen?'Movie night.':'Game night.'}</h2></div></div><div className="auth-card"><a href="/" className="entryLogo"><Brand screen={screen}/></a><div className="eyebrow">{screen?"SCREENFILE":"SAVEFILE"}　/　MEMBER ACCESS</div><h1>{!configured?'One last step.':mode==='update'?'A fresh start.':mode==='reset'?'Back to your story.':mode==='signup'?'Create your account.':'Welcome back.'}</h1><p className="auth-subtitle">{!configured?'Configure Supabase to bring your collection online.':mode==='signup'?'Create your personal space for games, movies, and stories.':mode==='login'?'Pick up where you left off.':mode==='reset'?'Enter your email to reset your password.':'Choose a new password for your account.'}</p>{!configured?<div className="notice"><p>Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to your deployment, then redeploy.</p><p>Follow the included <b>README.md</b> for database and account setup.</p></div>:<form onSubmit={submit} className="edit-form">{(mode==='login'||mode==='signup')&&<div className="club-auth-tabs"><button type="button" className={mode==='login'?'active':''} onClick={()=>{setMode('login');setError('');setNotice('')}}>Sign in</button><button type="button" className={mode==='signup'?'active':''} onClick={()=>{setMode('signup');setError('');setNotice('')}}>Create account</button></div>}{mode==='signup'&&<><label>What should we call you?<input required maxLength={50} autoComplete="nickname" value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="Display name"/></label>
 <div className="joinPair"><label>Username<input required name="username" autoComplete="username" minLength={3} maxLength={25} pattern="[A-Za-z0-9_]{3,25}" title="3–25 letters, numbers or underscores" placeholder="your_handle"/></label>
 <label>Age<input required name="age" type="number" min={1} max={120} step={1} inputMode="numeric" placeholder="Years"/></label></div></>}{mode!=='update'&&<label>Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>}{mode!=='reset'&&<label>{mode==='update'?'New password':'Password'}<input required type="password" minLength={mode==='update'||mode==='signup'?8:undefined} autoComplete={mode==='update'||mode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)}/></label>}{mode==='signup'&&<label>Confirm password<input required type="password" minLength={8} autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)}/><small>Use at least 8 characters.</small></label>} {mode==='signup'&&<div className="terms">
 <details><summary>Read the privacy policy</summary>
 <p>SaveFile and ScreenFile share an account. We use your email for access and recovery, and store your age at signup and policy acceptance with your account. Age is not displayed on your profile.</p>
 <p>Published profiles are searchable. Tonight suggestions and votes are visible to the two friends in a poll. Comments and public profile information are visible to other users. Anyone with a collection link can view the shared collection.</p>
 <p>Supabase stores account and collection data. Vercel hosts the app. Brevo delivers account email. Game and movie searches use RAWG and TMDB. Your browser stores session and display preferences.</p>
 <p>Edit your profile from Dashboard. For account deletion or privacy questions, contact the administrator through Suggestions. Do not include passwords or private files.</p>
 </details><label><input required name="privacy" type="checkbox"/>I agree to the privacy policy</label></div>}
 <button className="primary auth-submit"  disabled={busy}>{busy?<LoaderCircle className="spin" size={18}/>:<LogIn size={18}/>} {mode==='login'?'Sign in':mode==='signup'?'Create my account':mode==='reset'?'Send reset email':'Save password'}</button>{mode!=='update'&&mode!=='signup'&&<button type="button" className="auth-switch" onClick={()=>{setMode(mode==='login'?'reset':'login');setError('');setNotice('')}}>{mode==='login'?'Forgot your password?':<><ArrowLeft size={14}/>Back to sign in</>}</button>}</form>}{error&&<p className="notice error" role="alert">{error}</p>}{notice&&<p className="notice" role="status">{notice}</p>}<a className="switchRoom" href={screen?"#dashboard":"#screenfile"}>{screen?"Switch to SaveFile":"Switch to ScreenFile"} ↗</a><footer className="auth-note">© {new Date().getFullYear()} SaveFile. All rights reserved.</footer></div></main>
}
createRoot(document.getElementById('root')!).render(<React.StrictMode>{window.location.hash.startsWith('#share=')?<SharedCollection token={window.location.hash.slice(7)}/>:<App/>}</React.StrictMode>);
