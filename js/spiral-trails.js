import { random } from './utils.js';
import { spiralAngle } from './orbit-layout.js';
import { glint, haze } from './sky.js';

// The luminous arms share the exact geometry and rotation of the photograph
// slots. Paint them only on entry / when the album changes. The browser can
// composite a single rotating texture instead of drawing every star per frame.
let canvas, lastCount, bounds;
const span=1024, radius=span*.438;
function renderArms(count) {
    if(!canvas) {
        canvas=document.createElement('canvas');
        canvas.id='galaxy';
        canvas.setAttribute('aria-hidden','true');
        document.getElementById('scene').before(canvas);
    }
    canvas.width=canvas.height=span;
    const c=canvas.getContext('2d');
    if(!c)return;
    const rand=random(764);
    const arms=count<4 ? 12 : count;
    c.translate(span/2,span/2);
    c.globalCompositeOperation='lighter';
    haze(c,0,0,radius,radius,'#28377c93');
    for(let arm=0;arm<3;arm++) {
        const hue=['#6190ff','#ae90ff','#fdb276'][arm];
        for(let j=0;j<210;j++){
            const r=.06+.97*j/210,angle=spiralAngle(arms,r,arm);
            const x=Math.cos(angle)*r*radius,y=Math.sin(angle)*r*radius;
            const breadth=(.42+Math.sin(Math.PI*r)*.9)*47;
            haze(c,x,y,breadth,breadth,hue+'0c');
        }
        for(let i=0;i<1820;i++) {
            const r=Math.sqrt(rand())*1.03;
            const angle=spiralAngle(arms,r,arm)+(rand()-rand())*(rand()**3*.49+.093);
            const x=Math.cos(angle)*r*radius,y=Math.sin(angle)*r*radius;
            const hot=rand()**8, s=.48+hot*1.83;
            c.globalAlpha=(rand()*.57+.18)*Math.min(1,Math.max(0,(1.035-r)*13));
            c.fillStyle=rand()>.5?'#fef4c6':'#d4ecff';
            c.beginPath();c.arc(x,y,s,0,Math.PI*2);c.fill();
            if(hot>.89){
                haze(c,x,y,14,14,hue+'98');
                glint(c,x,y,s*3.7,'#ffefcd');
            }
        }
        c.globalAlpha=1;
    }
    haze(c,0,0,76,76,'#ffbf6d99');
    haze(c,0,0,23,23,'#ffe1a7bb');
    glint(c,0,0,24,'#ffedbf');
    lastCount=count;
}
export function orbitTrails(frame,phase,count,show,amount) {
    if(!show) {
        if(canvas){
            canvas.remove();
            canvas.width=canvas.height=0;
            canvas=bounds=lastCount=undefined;
        }
        return;
    }
    if(lastCount!==count)renderArms(count);
    if(bounds!==frame){
        bounds=frame;
        const width=frame.width*.89*span/(2*radius);
        canvas.style.width=canvas.style.height=width+'px';
        canvas.style.left=(frame.x+(frame.width-width)/2)+'px';
        canvas.style.top=(frame.y+(frame.height-width)/2)+'px';
    }
    canvas.style.transform='scaleY('+frame.height/frame.width+') rotate('+phase+'rad)';
    canvas.style.opacity=String(Math.min(1,amount));
}
