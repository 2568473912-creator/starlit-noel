import { random } from './utils.js';
import { glint } from './sky.js';
import { liftTime } from './sound-design.js';

const palettes = [
    ['#ffe1a3','#ffb746','#fdfbf5'],
    ['#faa2cb','#ff609d','#fff3bf'],
    ['#8ce4ff','#9a9bff','#fff7ec'],
    ['#85ffee','#68e9b4','#ffe6a1']
];
const tau = 2*Math.PI;
function stamp(color) {
    const tile=document.createElement('canvas');
    tile.height=tile.width=40;
    const c=tile.getContext('2d');
    const bloom=c.createRadialGradient(20,20,0,20,20,20);
    for(const [f,ink] of [[0,'#ffffff'],[.1,'#fffbe9'],[.19,color],[.37,color+'60'],[1,color+'00']]) bloom.addColorStop(f,ink);
    c.fillStyle=bloom;
    c.fillRect(0,0,40,40);
    return tile;
}
function spray(kind,rng) {
    // Spiral sampling over a sphere gives the firework a shell as well as a core.
    const n = 85;
    return Array.from({length:n},(_,i)=>{
        const phi = 2.399963*i + rng()*.13;
        const z = i*2/n - 1;
        const r = Math.sqrt(1-z*z) * (.78+.28*rng()) * (i%4===0 ? .59 : 1);
        return {vx:r*Math.cos(phi),vy:r*Math.sin(phi),z,
            life:1.15+.68*rng(),ink:palettes[kind][i%5<2 ? 0 : i%5===2 ? 2 : 1]};
    });
}
export function heartPoints(seed,count) {
    const rng=random(seed);
    return Array.from({length:count},(_,i)=>{
        // Ribbon around a parametric heart, with varying radial depth.
        const a=tau*i/count, phase = tau*rng();
        const thickness = .03 + rng()**2*.095;
        const k = (1+Math.sin(phase)*thickness);
        return {
            x:k*Math.sin(a)**3,
            y:k*(-13*Math.cos(a)+5*Math.cos(2*a)+2*Math.cos(3*a)+Math.cos(4*a)-2)/16,
            z:thickness*Math.cos(phase),
            wait:rng()*.4, phase, size:4+rng()**2*10, color:i%7<2 ? '#ffe1a3' : i%3 ? '#ff609d' : '#faa2cb'
        };
    });
}

export function createSparks(sound) {
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const stamps=new Map();
    const bursts=[];
    let ctx,canvas,handle=0,width,height,heart,cycle=0;
    function spark(x,y,r,col) {
        if (!stamps.has(col)) stamps.set(col,stamp(col));
        ctx.drawImage(stamps.get(col),x-r/2,y-r/2,r,r);
    }
    function start() {
        if (canvas) return;
        width=innerWidth; height=innerHeight;
        canvas=document.createElement('canvas');
        canvas.id='starlight';
        canvas.setAttribute('aria-hidden','true');
        canvas.style.cssText='pointer-events:none;position:fixed;inset:0;width:100%;height:100%';
        const scale=Math.min(1.65,devicePixelRatio,1600/Math.max(width,height));
        canvas.width=Math.ceil(width*scale); canvas.height=Math.ceil(height*scale);
        ctx=canvas.getContext('2d');
        if (!ctx) return clear();
        ctx.scale(scale,scale);
        ctx.globalCompositeOperation='lighter';
        document.getElementById('scene').after(canvas);
        handle=requestAnimationFrame(paint);
    }
    function clear() {
        cancelAnimationFrame(handle);
        canvas?.remove();
        if (canvas) canvas.width=canvas.height=0;
        canvas=ctx=heart=null;
        for (const b of bursts) b.stop?.();
        bursts.length=0;
    }
    function bloom(x,y,delay=0,radius=1,audible=true) {
        const kind=(cycle++)%palettes.length;
        const launch = reduced.matches ? 0 : liftTime;
        if (bursts.length===6) bursts.shift().stop?.();
        const startTime=performance.now()+delay;
        const stop=audible ? sound.burst({kind,lift:launch,delay,radius,position:x/innerWidth}) : null;
        bursts.push({x,y,delay:startTime,radius,kind,launch,stop,
            sparks:spray(kind,random(156+cycle*53))});
        start();
    }
    function firework(b,age) {
        if (age<0) return;
        const span=Math.min(width*.254,height*.156)*b.radius;
        const launch=b.launch;
        if (age<launch) {
            for(let i=0;i<12;i++) {
                const t=age/launch-.04*i;
                if(t<0) break;
                ctx.globalAlpha=(12-i)/12;
                spark(b.x-8*(1-t),b.y+span*1.55*(1-t)**1.65,14-i*.7,'#ffe1a3');
            }
            return;
        }
        const t=age-launch, f=reduced.matches ? .5 : t;
        const distance=span*(1-Math.exp(-3.3*f));
        const fall=span*.35*f*f;
        const length=span*.19*Math.exp(-2.5*f);
        ctx.globalAlpha=Math.max(0,.63-2.3*t);
        spark(b.x,b.y,span*1.5,palettes[b.kind][0]);
        ctx.lineWidth=1.15;
        for (const p of b.sparks) {
            if(t>=p.life) continue;
            const opacity=(1-(t/p.life)**2);
            const x=b.x+distance*p.vx, y=b.y+distance*p.vy+fall;
            ctx.globalAlpha=opacity*.62;
            ctx.strokeStyle=p.ink;
            ctx.beginPath();
            ctx.moveTo(x,y);
            ctx.lineTo(x-length*p.vx,y-length*p.vy-span*.038*f);
            ctx.stroke();
            ctx.globalAlpha=opacity;
            spark(x,y,(11+3*p.z)*(reduced.matches ? 1 : .92+.18*Math.cos(t*9+p.vy*20)),p.ink);
            if (p.z>.69 && p.vx>0) glint(ctx,x,y,3.2*opacity,'#ffedcc');
        }
    }
    function drawHeart(h,age) {
        const still=reduced.matches, t=still ? 1.7 : age;
        const r=Math.min(width*.365,height*.209);
        const y0=height*(.467-(still ? .045 : Math.min(1,Math.max(0,t-1.2)*.46)*.10)), x0=h.center;
        const swell=still ? 1 : 1+.042*Math.sin(6.1*t);
        const angle=still ? 0 : Math.sin(2.8*t)*.32;
        const fade=Math.min(1,Math.max(0,(4.5-age)/1.2),age*5);
        // Trace a faint inner ribbon under the sparks so that the silhouette
        // stays readable over the brightest garlands and busy photographs.
        const trace=Math.min(1,Math.max(0,(t-.75)*2.1))*fade;
        if (trace>0 && t<3.7) {
            ctx.beginPath();
            for(let i=0;i<=104;i++) {
                const a=tau*i/104, x=Math.sin(a)**3;
                const y=(-13*Math.cos(a)+5*Math.cos(2*a)+2*Math.cos(3*a)+Math.cos(4*a)-2)/16;
                const k=r*swell*3.25/(3.25-x*Math.sin(angle));
                ctx.lineTo(x0+k*x*Math.cos(angle),y0+k*y);
            }
            ctx.closePath();
            ctx.globalAlpha=trace*Math.min(1,(3.7-t)*2.4)*.62;
            ctx.lineWidth=1.3;
            ctx.strokeStyle='#ff90ba';
            ctx.stroke();
        }
        for (const p of h.points) {
            if (t < p.wait) continue;
            const u=1-Math.max(0,1-(t-p.wait)/1.05)**3;
            const z=p.z*Math.cos(angle)+p.x*Math.sin(angle);
            const k=r*swell*3.25/(3.25-z);
            const drift=still ? 0 : Math.max(0,t-3.23)**2*r*.31;
            const x=h.x+u*(x0-h.x+k*(p.x*Math.cos(angle)-p.z*Math.sin(angle)))+drift*Math.sin(p.phase);
            const y=h.y+u*(y0-h.y+k*p.y)-Math.sin(Math.PI*u)*r*.41-drift*(1.2+Math.cos(p.phase));
            ctx.globalAlpha=fade*Math.min(1,.42+.36*u+.17*Math.cos(p.phase+t*5));
            spark(x,y,p.size*(1+z*.52),p.color);
            if (p.size>13.5 && u>.88) glint(ctx,x,y,4.1,'#ffdcac');
        }
    }
    function paint(now) {
        ctx.clearRect(0,0,width,height);
        for(let i=bursts.length-1;i>=0;--i) {
            const age=(now-bursts[i].delay)/1000;
            if (age>=2.15) bursts.splice(i,1);
            else firework(bursts[i],age);
        }
        if (heart) {
            const age=(now-heart.start)/1000;
            if (age>=4.5) heart=null;
            else drawHeart(heart,Math.max(0,age));
        }
        if (!heart && !bursts.length) return clear();
        handle=requestAnimationFrame(paint);
    }
    for (const e of ['resize','pagehide']) window.addEventListener(e,clear);
    document.addEventListener('visibilitychange',clear);
    return {bloom,clear,
        love({x,y},center) {
            heart={x,y,center,start:performance.now(),points:heartPoints(243,innerWidth<600 ? 420 : 680)};
            start();
            if (!reduced.matches) {
                bloom(width*.225,height*.34,2420,.88);
                bloom(width*.775,height*.305,2770,.94);
            }
        },
        finale(center,audible) {
            clear();
            const d=reduced.matches ? 0 : 1;
            bloom(innerWidth*.19,innerHeight*.33,180*d,.85,audible);
            bloom(innerWidth*.81,innerHeight*.24,730*d,.95,audible);
            if (reduced.matches) return;
            bloom(innerWidth*.76,innerHeight*.5,1410,.8,audible);
            bloom(innerWidth*.24,innerHeight*.22,1970,1.1,audible);
            bloom(center,innerHeight*.275,2920,1.34,audible);
            bloom(innerWidth*.82,innerHeight*.34,3620,.85,audible);
        }
    };
}
