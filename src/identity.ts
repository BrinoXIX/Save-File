function identity(){
 const screen=location.hash.startsWith('#screenfile')
 const name=screen?'ScreenFile':'SaveFile'
 const base='/'+name.toLowerCase()
 for(const [rel,suffix] of Object.entries({'icon':'-mark.svg','apple-touch-icon':'-180.png',manifest:'.webmanifest'})){
  const link=document.querySelector<HTMLLinkElement>('link[rel="'+rel+'"]')
  if(link&&link.getAttribute('href')!==base+suffix+'?v=31')link.href=base+suffix+'?v=31'
 }
 document.title=screen?'ScreenFile — Movies & series':'SaveFile — Your games. Your story.'
}
identity()
window.addEventListener('hashchange',identity)
