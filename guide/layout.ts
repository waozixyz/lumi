export interface Rectangle {x:number;y:number;width:number;height:number;}
export function spotlightFocus(anchor:Rectangle,width:number,height:number):Rectangle {
  const left=Math.max(0,anchor.x-8),top=Math.max(0,anchor.y-8);
  const right=Math.min(width,anchor.x+anchor.width+8),bottom=Math.min(height,anchor.y+anchor.height+8);
  return {x:left,y:top,width:Math.max(0,right-left),height:Math.max(0,bottom-top)};
}
export function spotlightPanel(focus:Rectangle,width:number,height:number,panelHeight:number):Rectangle {
  const w=Math.min(320,width-24),h=Math.min(height-24,panelHeight);
  let x=Math.max(12,Math.min(width-w-12,focus.x)),y=focus.y+focus.height+12;
  if(y+h>height-12) y=focus.y-h-12;
  if(y<12) {
    if(focus.x+focus.width+12+w<=width-12) {x=focus.x+focus.width+12;y=Math.min(focus.y,height-h-12);}
    else {x=Math.max(12,focus.x-w-12);y=Math.min(focus.y+focus.height+12,height-h-12);}
  }
  return {x,y:Math.max(12,y),width:w,height:h};
}

// The hole and its outline share one radius, including circular and pill targets.
export function spotlightRadius(focus:Rectangle,shape:"pill"|"rounded"):number {
  return Math.max(0,Math.min(shape==="pill"?Math.min(focus.width,focus.height)/2:16,focus.width/2,focus.height/2));
}
// Opposite winding cuts a truly rounded hole out of one continuous scrim.
// This uses standard nonzero SVG filling, shared by browser, X11 and Android.
export function spotlightScrim(focus:Rectangle,width:number,height:number,radius:number):string {
  const x=focus.x,y=focus.y,right=x+focus.width,bottom=y+focus.height;
  const r=Math.max(0,Math.min(radius,focus.width/2,focus.height/2));
  return `M0 0H${width}V${height}H0Z M${x+r} ${y}A${r} ${r} 0 0 0 ${x} ${y+r}V${bottom-r}A${r} ${r} 0 0 0 ${x+r} ${bottom}H${right-r}A${r} ${r} 0 0 0 ${right} ${bottom-r}V${y+r}A${r} ${r} 0 0 0 ${right-r} ${y}Z`;
}
