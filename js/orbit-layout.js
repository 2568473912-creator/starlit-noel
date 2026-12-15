import { PHOTO_LIMIT } from './photo-layout.js';

// Match the angular spacing between neighbours to the separation of the
// three arms. With a crowded album this leaves larger, near-equal targets.
export function spiralAngle(count,r,arm) {
    const pitch=count<=6 ? 1.49 : count<=12 ? 1.17 : count<=21 ? 1.25 : 1.22;
    return arm*Math.PI*2/3+(r-.3)*Math.sqrt(count)*pitch;
}

export function spiralSlots(count) {
    if (!Number.isInteger(count)||count<0||count>PHOTO_LIMIT) throw new RangeError('Album size');
    const slots=[];
    const first = count<=6 ? .65 : count<=12 ? .35 : .85;
    for(let i=0;i<count;i++){
        const row = Math.floor(i/3);
        const r = count===1 ? 0 : Math.sqrt((row+first)/(Math.ceil(count/3)+first+.15));
        const theta = spiralAngle(count,r,i%3);
        slots.push({r,theta,room:Math.min(.63,1.11-r)});
    }
    // Calculate clearances once. Normalized distances are rotation invariant.
    for(let i=1;i<count;i++) for(let j=0;j<i;j++){
        const a=slots[i],b=slots[j];
        const half=.5*Math.sqrt(a.r*a.r+b.r*b.r-2*a.r*b.r*Math.cos(a.theta-b.theta));
        a.room=Math.min(a.room,half);
        b.room=Math.min(b.room,half);
    }
    return slots;
}
export function projectSlot(slot,frame,phase,out={}) {
    const a=slot.theta+phase;
    const z=Math.sin(a)*.72+Math.cos(a*2)*.23;
    const hw=frame.width*.5,hh=frame.height*.5;
    // Reserve a fixed margin outside the orbit, including clearance for the
    // front edge of a frame. Change depth in camera space, not the safe bounds.
    const rx=hw*.89,ry=hh*.89;
    const margin=Math.min(rx,ry);
    out.x=frame.x+hw+Math.cos(a)*rx*slot.r;
    out.y=frame.y+hh+Math.sin(a)*ry*slot.r;
    out.depth=17-4*z;
    out.size=Math.min(115,margin*slot.room*1.36*(.945+.055*z));
    return out;
}

// The physical camera may be tilted, off-axis or zoomed. Coordinates here
// are CSS pixels in the visible viewport, before the perspective conversion.
export function viewerFit(width,height,headerBottom,dockTop,side=14) {
    const top=headerBottom+10,bottom=Math.max(top+44,dockTop-13);
    return {x:width*.5,y:(top+bottom)*.5,width:Math.max(44,width-2*side),
        height:bottom-top,depth:9};
}
export function orbitFit(width,height,narrow,heading,actions,tray,headerBottom,side=16){
    const top=narrow ? heading+3 : headerBottom;
    const bottom=narrow ? actions-5 : tray-5;
    const h=Math.max(64,bottom-top);
    const x=narrow ? side : Math.max(side,width*.345);
    const w=Math.max(72,width-x-side);
    return {x,y:top,width:w,height:h};
}
