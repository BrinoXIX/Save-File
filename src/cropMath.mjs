export function cropRect(width,height,ratio,zoom=1,x=50,y=50){
 const baseWidth=Math.min(width,height*ratio),baseHeight=baseWidth/ratio;
 const w=baseWidth/Math.max(1,zoom),h=baseHeight/Math.max(1,zoom);
 return {x:(width-w)*Math.max(0,Math.min(100,x))/100,y:(height-h)*Math.max(0,Math.min(100,y))/100,width:w,height:h};
}
