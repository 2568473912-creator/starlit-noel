// Separate painted strata behind WebGL. Only the transforms change on a drag.
import { paintSky, pine, haze, glint } from './sky.js';
import { random, damp } from './utils.js';
import { STATE } from './config.js';
import { scenes, sceneAt } from './daylight.js';

let sceneName=sceneAt(Date.now()),colors=scenes[sceneName],panoramaCenter=.5;
let dissolve, previousFrame;
function closeDissolve(){
    dissolve?.cancel();
    previousFrame?.remove();
    if(previousFrame)previousFrame.width=previousFrame.height=0;
    previousFrame=dissolve=null;
}
// A single, temporary composite captures the previous view only while the
// hour changes. No second permanent stack of high-resolution canvases.
export function lightLandscape(key,transition) {
    document.body.dataset.light=key;
    STATE.glow=scenes[key].glow;
    if(key===sceneName)return;
    closeDissolve();
    if(transition && !STATE.reduced && !document.hidden && Element.prototype.animate){
        const old=previousFrame=document.createElement('canvas');
        old.id='afterglow'; old.setAttribute('aria-hidden','true');
        old.width=innerWidth;old.height=innerHeight;
        const c=old.getContext('2d');
        if(c){
            for (const canvas of [document.getElementById('sky'),...strata.map(s=>s.canvas)]) {
                const p=canvas.getBoundingClientRect();
                c.drawImage(canvas,p.left,p.top,p.width,p.height);
            }
            document.getElementById('meteor').before(old);
            dissolve=old.animate([{opacity:1},{opacity:0}],{duration:1120,easing:'ease-in-out'});
            dissolve.onfinish=()=>{if(previousFrame===old)closeDissolve();};
        } else closeDissolve();
    }
    sceneName=key;
    colors=scenes[key];
    paintLayers(panoramaCenter);
}

const strata=[];
const TAU=Math.PI*2;
function wash(c,top,bottom,colors) {
    const fill=c.createLinearGradient(0,top,0,bottom);
    for(const [y,color] of colors) fill.addColorStop(y,color);
    c.fillStyle=fill;
}
function shape(c,points,color) {
    if(color) c.fillStyle=color;
    c.beginPath();
    for (const [x,y] of points) c.lineTo(x,y);
    c.closePath();
    c.fill();
}
function heavens(canvas,center,w,h,ratio) {
    if(sceneName==='night'){
        paintSky(canvas,center,w,h,ratio);
        moon(canvas.getContext('2d'),w,h);
        return;
    }
    canvas.width=Math.ceil(w*ratio);canvas.height=Math.ceil(h*ratio);
    const c=canvas.getContext('2d'),rand=random(579);
    c.scale(ratio,ratio);
    wash(c,0,h,colors.sky.map((color,i)=>[[0,.18,.385,.54,1][i],color]));
    c.fillRect(0,0,w,h);
    const lit=colors.sun;
    if(lit) {
        const x=w*(w>h ? .776 : lit[0]),y=h*(w>h ? lit[1]-.065 : lit[1]);
        const radius=Math.min(w*.044,h*.038);
        haze(c,x,y,radius*9,radius*7,lit[3]+'ab');
        haze(c,x,y,radius*3.25,radius*3.25,'#ffefbece');
        c.fillStyle=lit[2];c.beginPath();c.arc(x,y,radius,0,TAU);c.fill();
        haze(c,x,y,radius*5,1.4,'#fffaca91');
    } else {
        moon(c,w,h);
        for(let i=0;i<w*h/810;i++){
            c.fillStyle='#cbe9ff'; c.globalAlpha=rand()*.61;
            c.beginPath();c.arc(rand()*w,rand()*h*.44,.3+rand()**4,0,TAU);c.fill();
        }
        c.globalAlpha=1;
    }
    // Wind-sheared, layered cloud banks, with gaps around the winter sun.
    for(let i=0;i<13;i++) {
        const baseX=rand()*w,baseY=h*(.255+.265*rand());
        for(let j=0;j<21;j++){
            const k=(rand()-.5)*.44;
            const x=baseX+w*k,y=baseY-h*k*.065+h*(rand()-.5)*.007;
            const alpha=Math.abs(k)<.14?'32':'18';
            haze(c,x,y,(.016+rand()*.158)*w,h*(.002+.011*rand()),colors.cloud+alpha);
        }
    }
}
function moon(c,w,h) {
    const x=w*(w>h ? .779 : .143), y=h*(w>h ? .285 : .345);
    const r=Math.min(w*.037,h*.034);
    haze(c,x,y,r*5.7,r*5.7,'#9ccfff63');
    haze(c,x,y,r*2.7,r*2.7,'#ffeda547');
    c.save();
    c.translate(x,y); c.rotate(-.5);
    c.beginPath();
    c.arc(0,0,r,.25*Math.PI,1.34*Math.PI);
    c.bezierCurveTo(-r*.95,-r*.1,-r*.05,r*.94,r*.707,r*.707);
    c.fillStyle='#fff1c9';c.fill();
    c.restore();
    glint(c,x+r*.63,y-r*.45,r*.23,'#fcf5dd');
}
// Subdivide ridge edges, then split each snow face along a different fall line.
function crag(c,left,top,right,base,peak,rand,distant) {
    const silhouette=[];
    function broken(x,y,u,v,depth) {
        if (!depth) {silhouette.push([x,y]);return;}
        const k=.33+.34*rand(), mid=x+(u-x)*k, my=y+(v-y)*k+(rand()-.49)*Math.min(tall*.45,Math.hypot(u-x,v-y))*.43;
        broken(x,y,mid,my,depth-1);broken(mid,my,u,v,depth-1);
    }
    const tall=base-top;
    broken(left,base,peak,top,6);broken(peak,top,right,base,6);
    wash(c,top,base,[[0,distant ? colors.ice : colors.rock],[.54,distant ? colors.rock : colors.shade],[1,colors.pines[1]]]);
    shape(c,[...silhouette,[right,base],[left,base]]);
    c.save();c.clip();
    // Snow follows the cliff and its erosion lines instead of an even cap.
    const nose=peak-(right-left)*.08;
    shape(c,[[peak,top],[peak+tall*.075,top+.19*tall],[peak-.052*tall,top+.29*tall],
        [peak-.018*tall,top+.37*tall],[nose,top+.565*tall],[nose+.024*tall,top+.58*tall],
        [peak-.23*tall,base],[left,base],[left,top]],colors.ice+(distant?'22':'50'));
    for(let j=0;j<62;j++){
        const axis=peak+(.06-rand()*.12)*tall, u=rand()*.75;
        const x=axis+u*(rand()-.52)*tall*.87, y=top+u*tall;
        const zig=(rand()-.64)*.061*tall, drop=(.025+rand()*.17)*tall;
        const grain=x<peak || rand()>.64 ? colors.ice+'59' : colors.shade+'b2';
        shape(c,[[x,y],[x+zig,y+drop*.43],[x+zig*.7,y+drop*.39],[x+zig*1.88,y+drop],
            [x+zig*.56-2,y+drop*.43],[x+zig-1,y+drop*.42]],grain);
    }
    for (let i=0;i<silhouette.length-1;i++) {
        const [x,y]=silhouette[i], [u,v]=silhouette[i+1];
        const lit=x<peak, slope=lit ? -.29 : .36;
        const len=tall*(.14+Math.pow(rand(),2)*.68);
        const end=x+slope*len+(rand()-.5)*len*.56;
        shape(c,[[x,y],[u+.55,v],[end,y+len]],lit?colors.ice+'52':colors.shade+'77');
        const ice=Math.max(0,(base-y)/tall-.42);
        if(ice>0){
            const z=ice*tall*(.09+rand()**2*.62);
            shape(c,[[x,y-.5],[u+2,v-.5],[x+z*slope*.5+1,y+z*.38],[x+z*slope,y+z]],
                lit ? colors.ice+(rand()>.45?'dc':'a6') : colors.ice+'6f');
        }
    }
    wash(c,top,base,[[0,colors.mist+'00'],[.52,colors.mist+'2a'],[1,colors.mist+'bb']]);
    c.fillRect(left,top,right-left,tall);
    c.restore();
}
function mountains(c,w,h,pad,rand) {
    const base=.72*h;
    const peakY=w<h ? .488 : .439;
    haze(c,w*.45,h*.603,w*.89,h*.23,'#84bced8c');
    for(const [x,y,span] of [[-.15,.45,.54],[.26,.489,.63],[.78,.44,.55],[1.11,.39,.57],[.56,.51,.49]]) {
        crag(c,w*(x-span),y*h,w*(x+span*.8),base,x*w,rand,true);
    }
    for(const [x,y,s] of [[.083,peakY,.348],[.27,.535,.28],[.64,.562,.31],[.796,peakY+.023,.328],[1.026,.484,.271]]) {
        crag(c,w*(x-s),h*y,w*(x+s),base,x*w,rand,false);
    }
    for(let i=0;i<42;i++) haze(c,rand()*w,(.566+rand()*.104)*h,w*(.08+.25*rand()),h*.023,colors.mist+'21');
    wash(c,h*.594,base,[[0,colors.mist+'00'],[.8,colors.mist+'b3'],[1,colors.pines[0]]]);
    c.fillRect(-pad,h*.594,w+2*pad,base-h*.594+1);
}
function cabin(c,x,y,s,rand) {
    c.save();c.translate(x,y);c.scale(s,s);
    shape(c,[[-12,0],[-12,-9],[-5,-15],[12,-8],[12,0]],'#162c48');
    c.fillStyle='#172941'; c.fillRect(4,-16,2.3,7);
    shape(c,[[-15,-8],[-5,-17],[8,-16],[16,-8],[1,-9],[-5,-14]],'#d4e5eb');
    shape(c,[[-4,-15],[8,-15],[15,-9],[2,-10]],'#83acd6');
    for(const p of [-8,-4,4,9]){
        if(rand()<.17)continue;
        c.fillStyle='#ffe1a1';c.fillRect(p,-7,1.9,3.2);
        haze(c,p+1,-6,6,6,'#ffc0679c');
    }
    haze(c,0,0,24,4,'#ffcc8044');
    c.restore();
}
function forest(c,w,h,pad,rand){
    const unit=Math.min(w*1.68,h);
    // Continuous ridges ensure no gaps between layers even when viewed obliquely.
    for(let i=0;i<3;i++){
        const color=colors.pines[i];
        const y=x=>h*(.656+i*.036-.094*(2*x/w-1)**2+.011*Math.sin(x/w*17+i));
        const path=[[-pad,h]];
        for(let x=-pad;x<w+pad+4;x+=3)path.push([x,y(x)]);
        shape(c,[...path,[w+pad+4,h]],color);
        for(let x=-pad;x<w+pad;){
            const ht=unit*(.009+.01*i)*(.52+rand()*1.28);
            shape(c,[[x-ht*.21,y(x)+3],[x,y(x)-ht],[x+ht*.21,y(x)+3]],color);
            x+=Math.max(1,ht*rand()*.24);
        }
        if(i===1 && sceneName!=='day'){
            // Cabin and pine positions must stay fixed between day and night.
            const light=random(115);
            for(let j=0;j<74;j++){
                const x=light()*w;
                haze(c,x,y(x)-2,5,4,'#ffc47765');
                c.fillStyle=light()>.5?'#ffe1a2':'#ffac4e';c.fillRect(x,y(x)-3,1.8,1.4);
            }
        }
    }
    for(let x=-pad;x<w+pad;){
        const f=Math.abs(2*x/w-1);
        const h0=unit*(.015+.091*f**3)*(.55+rand()*.67);
        pine(c,x,h*(.747-.016*f),h0,'#102847','#aed3ff62',rand);
        x+=Math.max(2,h0*(.11+.17*rand()));
    }
    wash(c,.727*h,h,[[0,colors.lake[0]],[.14,colors.lake[1]],[.57,colors.lake[2]],[1,'#0b1c37']]);
    c.fillRect(-pad,.729*h,w+pad*2,.28*h);
    haze(c,w*.5,h*.735,w*.8,h*.031,'#c1e8ff81');
    if(colors.sun)haze(c,(w>h ? .776 : colors.sun[0])*w,h*.765,w*.071,.07*h,colors.sun[2]+'b3');
    for(const [x,k] of [[.113,.84],[.165,.55],[.835,.62],[.912,1.08]]){
        cabin(c,x*w,h*(.732+rand()*.005),k*unit/550,rand);
        haze(c,x*w,h*.782,w*.018,h*.068,'#ffcd8456');
    }
    for(let j=0;j<950;j++){
        const x=rand()*w,t=rand()**2;
        c.fillStyle=rand()>.85?'#ffda8654':'#a2d9ff52';
        c.fillRect(x,(.742+.16*t)*h,(1+10*t)*rand(),.5+.8*rand());
    }
}
function drifts(c,w,h,pad,rand) {
    const unit=Math.min(h,w*1.4);
    for(const sign of [-1,1]){
        c.save();
        if(sign===1){c.translate(w,0);c.scale(-1,1);}
        for(const [pos,t] of [[.094,.14],[.01,.248],[.058,.171],[-.04,.33],[-.1,.25]]){
            const x=w*pos,y=h*(.785+.012*rand());
            pine(c,x,y,unit*t*(.83+rand()*.36),'#061731','#95caff8f',rand);
        }
        c.restore();
    }
    wash(c,.75*h,h,[[0,colors.snow],[.085,colors.rock],[.29,colors.lake[2]],[.78,'#081a35'],[1,'#030917']]);
    c.beginPath();c.moveTo(-pad,.752*h);c.quadraticCurveTo(w*.07,h*.74,w*.32,h*.814);
    c.bezierCurveTo(w*.6,h*.88,w*.876,h*.717,w+pad,h*.765);
    c.lineTo(w+pad,h*1.04);c.lineTo(-pad,h*1.04);c.fill();
    haze(c,w*.5,h*.818,w*.42,.061*h,'#95c9ff63');
    haze(c,w*.5,h*.802,w*.25,.032*h,'#ffd58e55');
    for(let i=0;i<600;i++){
        const x=rand()*(w+2*pad)-pad,y=(.8+rand()*.195)*h;
        c.globalAlpha=rand()*(1-(y/h-.8)*4.95);
        if(i%73===0)glint(c,x,y,rand()*4+1,'#ffeaba');
        else{c.fillStyle='#caeaff';c.fillRect(x,y,.56+rand(),.65);}
    }
    c.globalAlpha=1;
    // Out-of-focus light from snow-covered branches at the edges of the lens.
    for (let i=0;i<27;i++) {
        const x=w*((i%2 ? 1 : 0)+(rand()-.5)*.22), y=h*(.782+.23*rand()), r=1+rand()**2*unit*.021;
        haze(c,x,y,r*2,r*2,i%3?'#7caaff57':'#ffbd6085');
        c.fillStyle=i%3?'#90ddff21':'#ffcd853d';c.beginPath();c.arc(x,y,r*.82,0,TAU);c.fill();
    }
}

// Freeze the chosen light for the keepsake, without reading the live WebGL
// surface or modifying the parallax layers behind a dialog.
export function paintKeepsake(canvas,center,w,h) {
    heavens(canvas,center,w,h,1);
    const c=canvas.getContext('2d');
    for (const [i,draw] of [mountains,forest,drifts].entries()) draw(c,w,h,0,random(1234+i));
    wash(c,0,h,[[0,'#04102b65'],[.21,'#04102b00'],[.72,'#04102b00'],[.88,'#04102b9a'],[1,'#030c21e8']]);
    c.fillRect(0,0,w,h);
}

export function paintLayers(center) {
    const w=innerWidth,h=innerHeight;
    if(!w || !h)return;
    const ratio=Math.min(2,devicePixelRatio,3072/Math.max(w,h));
    const sky=document.getElementById('sky');
    panoramaCenter=center;
    heavens(sky,center,w,h,ratio);
    strata.length=0;
    for(const [id,top,bottom,reach,paint] of [
        ['peaks',.32,.75,.031,mountains],['shore',.31,1,.075,forest],['banks',.34,1.06,.136,drifts]
    ]){
        const canvas=document.getElementById(id);
        const range=Math.min(w,740)*reach, pad=Math.ceil(range+4);
        const wide=w+pad*2, tall=Math.ceil(h*(bottom-top));
        canvas.style.cssText='left:'+-pad+'px;top:'+top*h+'px;width:'+wide+'px;height:'+tall+'px';
        canvas.width=Math.ceil(wide*ratio);canvas.height=Math.ceil(tall*ratio);
        const c=canvas.getContext('2d');
        c.scale(ratio,ratio);c.translate(pad,-h*top);
        paint(c,w,h,pad,random(1234+strata.length));
        strata.push({canvas,range});
    }
}
let px=0,py=0;
export function moveLayers(dt,camera,time) {
    const calm=STATE.reduced;
    const angle=Math.atan2(camera.position.x,camera.position.z);
    const tilt=camera.position.y/camera.position.length()-.02;
    const sway=Math.sin(time*.177)*.103;
    const x=calm ? 0 : -.7*Math.sin(angle)+STATE.touchX*.22+sway;
    const y=calm ? 0 : tilt*.44+STATE.touchY*.078;
    px+=(Math.max(-1,Math.min(1,x))-px)*damp(6,dt);
    py+=(y-py)*damp(6,dt);
    for (const {canvas,range} of strata){
        const next='translate3d('+(px*range).toFixed(2)+'px,'+(py*range).toFixed(2)+'px,0)';
        if(canvas.style.transform!==next)canvas.style.transform=next;
    }
}
