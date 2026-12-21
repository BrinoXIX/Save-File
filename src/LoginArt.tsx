import {useEffect,useState} from 'react'
import {supabase} from './supabase'
import PhotoImport from './PhotoImport'

export function useLoginArt(product:string){
 const [art,set]=useState({product:'',image:''})
 useEffect(()=>{
  if(!product||!supabase)return
  let active=true
  supabase.from('sf_login_art').select('image').eq('product',product).maybeSingle()
   .then(({data})=>{if(active)set({product,image:data?.image||''})})
  return()=>{active=false}
 },[product])
 return art.product===product&&art.image?{'--login-art':'url("'+art.image+'")'} as React.CSSProperties:undefined
}

function Background({name}:{name:string}){
 const product=name.toLowerCase()
 const [saved,setSaved]=useState(''),[draft,setDraft]=useState(''),[busy,lock]=useState(true),[crop,cropping]=useState(false),[message,notify]=useState('')
 useEffect(()=>{
  let alive=true
  supabase!.from('sf_login_art').select('image').eq('product',product).maybeSingle().then(({data,error})=>{
   if(!alive)return
   setSaved(data?.image||'');setDraft(data?.image||'');notify(error?.message||'');lock(false)
  })
  return()=>{alive=false}
 },[product])
 async function publish(image:string){
  if(!image&&!confirm('Restore the default '+name+' background?'))return
  lock(true);notify('')
  const db=supabase!.from('sf_login_art')
  const {error}=image?await db.upsert({product,image}).select('product').single():await db.delete().eq('product',product).select('product').single()
  lock(false)
  if(error)return notify(error.message)
  setSaved(image);setDraft(image);notify(image?'Background published.':'Default restored.')
 }
 return <section className="artPanel"><h2>{name}</h2>
 <img alt={name+' login preview'} src={draft||'https://cdn.akamai.steamstatic.com/steam/apps/1174180/library_hero.jpg'}/>
 <fieldset disabled={busy}><PhotoImport onApply={image=>{setDraft(image);notify('Preview only. Publish to make it live.')}} onBusy={cropping}/>
 <div className="refine"><button className="primary" disabled={crop||draft===saved} onClick={()=>publish(draft)}>Publish background</button>
 {draft!==saved&&<button disabled={crop} onClick={()=>{setDraft(saved);notify('')}}>Discard</button>}
 {saved&&<button disabled={crop} onClick={()=>publish('')}>Restore default</button>}</div></fieldset>
 <p role="status">{message}</p></section>
}
export default function LoginArt(){
 return <><p>Choose a wide photo for each public sign-in and registration page. A 16∶9 crop works best. Keep important details near the centre for mobile.</p>
 <div className="artGrid"><Background name="SaveFile"/><Background name="ScreenFile"/></div></>
}
