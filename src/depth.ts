import type {PointerEvent} from 'react'

// Measure the frame rather than the zoomed artwork so the tilt stays stable.
export function tilt(event:PointerEvent<HTMLButtonElement>){
 if(event.pointerType!=='mouse'||!matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches)return
 const card=event.currentTarget
 const bounds=card.getBoundingClientRect()
 const x=Math.min(1,Math.max(0,(event.clientX-bounds.left)/bounds.width))
 const y=Math.min(1,Math.max(0,(event.clientY-bounds.top)/bounds.height))
 card.style.setProperty('--turn',(x*16-8)+'deg')
 card.style.setProperty('--lean',(14-y*11)+'deg')
 card.style.setProperty('--shine',x*100+'%')
}
export function resetTilt(event:PointerEvent<HTMLButtonElement>){
 for(const prop of ['--turn','--lean','--shine'])event.currentTarget.style.removeProperty(prop)
}
