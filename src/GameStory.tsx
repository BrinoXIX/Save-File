export default function GameStory({synopsis}:{synopsis:string;review?:string;onEdit?:()=>void;shared?:boolean}){
return <section className="overview"><h2>About the game</h2><p>{synopsis||'No synopsis added yet.'}</p></section>
}
