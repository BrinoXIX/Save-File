export default function Brand({screen=false}:{screen?:boolean}){
 const name=screen?'ScreenFile':'SaveFile'
 const base='/'+name.toLowerCase()
 return <span className="brandPair"><img className="boneLogo" src={base+'.svg?v=31'} alt={name}/><img className="inkLogo" src={base+'-ink.svg?v=31'} alt={name}/></span>
}
