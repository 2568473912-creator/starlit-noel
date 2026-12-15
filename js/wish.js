import { Vector3 } from 'three';
import { CONFIG, STATE } from './config.js';
import { camera, mainGroup, centerX } from './scene.js';
import { createTapSequence, starPromptMs } from './holiday.js';
import { createSparks } from './sparks.js';
import { lightWave, endWave } from './winter-motion.js';

// Project the same point used by createStar, including the camera's view offset.
const point = new Vector3();
function starAt(rect) {
    point.set(0, CONFIG.particles.treeHeight / 2 + 1.29, 0)
        .applyMatrix4(mainGroup.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    const radius = .78 * rect.height * camera.projectionMatrix.elements[5] / -point.z;
    point.applyMatrix4(camera.projectionMatrix);
    return {x: rect.left + (1 + point.x) * rect.width / 2,
            y: rect.top + (1 - point.y) * rect.height / 2, radius};
}

export function initWish(sound) {
    const scene = document.getElementById('scene');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const taps=createTapSequence();
    const sparks=createSparks(sound);
    let frame, canvas, message;
    function stop() {
        cancelAnimationFrame(frame);
        document.body.classList.remove('star-wish');
        canvas?.remove();
        message?.remove();
        canvas = message = null;
    }
    function light(text,trail=true,duration=starPromptMs) {
        stop();
        const rect = scene.getBoundingClientRect();
        const span = Math.min(260, rect.width * .48, rect.height * .36);
        const dpr = Math.min(devicePixelRatio, 2);
        canvas = document.createElement('canvas');
        canvas.setAttribute('aria-hidden', 'true');
        canvas.width = Math.ceil(2 * span * dpr);
        canvas.height = Math.ceil((span + 54) * dpr);
        canvas.style.cssText = `position:fixed;inset:0 auto auto 0;pointer-events:none;width:${2*span}px;height:${span+54}px`;
        const ctx = canvas.getContext('2d');
        if (!ctx) return stop();
        ctx.scale(dpr, dpr);
        ctx.translate(span, span);
        const halo = ctx.createRadialGradient(0,0,0,0,0,48);
        halo.addColorStop(0, '#fffefa');
        halo.addColorStop(.25, '#ffd87580');
        halo.addColorStop(1, '#ffb84e00');
        message = document.createElement('output');
        message.textContent = text;
        document.body.classList.add('star-wish');
        message.style.cssText = 'position:fixed;inset:0 auto auto 0;pointer-events:none;white-space:nowrap;transform:translate(-50%,-50%);color:#fff2c6;font:500 clamp(13px,4vw,18px)/1.5 "Songti SC",serif;text-shadow:0 1px 4px #020917,0 0 12px #ffbb51';
        scene.after(canvas, message);
        const title = document.querySelector('#welcome h1')?.getBoundingClientRect();
        const tools = document.querySelector('header nav').getBoundingClientRect();
        const size = message.offsetWidth;
        const start = performance.now();
        function paint(now) {
            const t = (now-start)/duration;
            if (t >= 1 || document.hidden || STATE.mode !== 'TREE') return stop();
            const {x,y,radius} = starAt(rect);
            canvas.style.transform = 'translate('+(x-span)+'px,'+(y-span)+'px)';
            // On short phones use the space beside the star instead of the photo area.
            const side = title && title.left < x && title.right > x && y-radius-30 < title.bottom && x-radius>size+10;
            const top = side ? y : Math.max(16,y-radius-18);
            const right = top-12<tools.bottom && top+12>tools.top ? tools.left-6 : innerWidth;
            const left = Math.max(size/2+5,Math.min(right-size/2-5,side ? (x-radius)/2 : x));
            message.style.transform = 'translate('+left+'px,'+top+'px) translate(-50%,-50%)';
            const fade = Math.min(1, t*9, (1-t)*4);
            message.style.opacity = duration>starPromptMs ? Math.min(fade,Math.max(0,2.8-5*t)) : fade;
            ctx.clearRect(-span,-span,span*2,span+54);
            ctx.globalAlpha = fade * .9;
            ctx.fillStyle = halo;
            ctx.fillRect(-48,-48,96,96);
            if (trail && !reduced.matches) {
                // Each trail stays in the sky above the photos.
                for (let i=0;i<28;i++) {
                    const u = (t - (i%7)*.043) / .7;
                    if (u<=0 || u>=1) continue;
                    const angle = Math.PI * ((i*13)%29 + .5)/29;
                    const d = span * (.46 + .5*(i%5)/4) * (1-(1-u)**3);
                    const dx = Math.cos(angle)*d, dy = -Math.sin(angle)*d + 14*u*u;
                    const size = 1.3 + 2.6*Math.sin(Math.PI*u);
                    ctx.globalAlpha = Math.sin(Math.PI*u)**.8;
                    ctx.fillStyle = ctx.strokeStyle = i%3 ? '#ffe19f' : '#fffdf6';
                    ctx.lineWidth = .85;
                    ctx.beginPath();
                    ctx.moveTo(dx*.9,dy*.9);
                    ctx.lineTo(dx,dy);
                    ctx.stroke();
                    ctx.fillRect(dx-size,dy-.55,2*size,1.1);
                    ctx.fillRect(dx-.55,dy-size,1.1,2*size);
                }
            }
            frame = requestAnimationFrame(paint);
        }
        paint(start);
    }
    function reset() { taps('reset'); }
    function clear() {stop();reset();endWave();sparks.clear();sound.clear();}
    document.addEventListener('visibilitychange',clear);
    window.addEventListener('resize',clear);
    window.addEventListener('blur',clear);
    window.addEventListener('pagehide',clear);
    return {
        reset, clear,
        accent(side){
            if(reduced.matches || document.hidden || STATE.mode!=='TREE')return;
            // A visual accent only. Never layer a loud effect over the music.
            sparks.bloom(innerWidth*side,innerHeight*(side<.5 ? .365 : .315),0,.74,false);
        },
        touchStar(start,e) {
            if (STATE.mode !== 'TREE' || STATE.scatter > .25) return false;
            const star=starAt(scene.getBoundingClientRect());
            const hits=p=>Math.hypot(p.clientX-star.x,p.clientY-star.y)<=Math.max(24,star.radius+5);
            if (!hits(start) || !hits(e)) return false;
            const result=taps('star',star.x,star.y,e.timeStamp);
            sound.star(result);
            lightWave(result);
            if (result==='heart') {
                sparks.love(star,innerWidth*centerX());
                light('心愿已点亮',false,4110);
            } else light(result==='again' ? '再点一下星星' : '星光伴你，圣诞快乐');
            return true;
        },
        touchSky(start,e) {
            if (taps('sky',e.clientX,e.clientY,e.timeStamp,start.timeStamp)!=='firework') return false;
            sparks.bloom(e.clientX,e.clientY);
            if (STATE.mode==='TREE') light('烟花绽放',false);
            return true;
        },
        finale(audible=false) {
            sparks.finale(innerWidth*centerX(),audible);
            light('今夜极光，圣诞快乐',false);
        }
    };
}
