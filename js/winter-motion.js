import { STATE } from './config.js';
import { damp } from './utils.js';
import { musicLight } from './music.js';

const entryTime=3000;
const clamp=t=>Math.max(0,Math.min(1,t));
let start, strike, love, lastBar=-1, idle=false, pressed=false;
let entryPending=false;
export function lightWave(kind) {
    strike=performance.now();
    STATE.cue=kind==='wish' ? .78 : kind==='again' ? 1.1 : 1.6;
    if (kind==='heart') love=strike;
}
export function endWave() {
    strike=love=undefined;
    STATE.wave=-1;
    STATE.rose=STATE.cue=0;
}
export function startIntro() {
    if(STATE.reduced || document.hidden)return;
    entryPending=true;
    start=undefined;
    STATE.entry=0;
    document.body.classList.add('arriving');
}
export function skipIntro() {
    if(!entryPending)return;
    entryPending=false;
    STATE.entry=1;
    document.body.classList.remove('arriving');
}
export function updateLight(dt, accent) {
    const now=performance.now();
    if (entryPending) {
        start??=now;
        STATE.entry=clamp((now-start)/entryTime);
        if (STATE.entry>=1 || STATE.mode!=='TREE' || STATE.reduced)skipIntro();
    }
    if (strike!==undefined) {
        const wave=(now-strike)/1180;
        STATE.wave=wave<=1.34 && !STATE.reduced ? wave : -1;
        if (wave>1.34)strike=undefined;
    }
    if(love!==undefined) {
        const t=(now-love)/1000;
        STATE.rose=Math.min(clamp(t*2.3),clamp((4.8-t)/1.54));
        if (t>4.8)love=undefined;
    }
    STATE.wind*=Math.exp(-3.25*dt);
    STATE.touchX*=Math.exp(-1.36*dt);
    STATE.touchY*=Math.exp(-1.36*dt);
    const target=idle && !STATE.reduced && STATE.mode==='TREE' ? 1 : 0;
    if(!pressed) STATE.cinema+=(target-STATE.cinema)*damp(target ? 2.5 : 6,dt);
    const bar=musicLight(STATE);
    if(bar!==lastBar && bar>=0 && !STATE.reduced && STATE.mode==='TREE' &&
        STATE.entry===1 && STATE.rose<.01 && !document.querySelector('dialog[open]')) {
        if(bar===8 || bar===9)accent?.(bar===8 ? .19 : .81);
    }
    lastBar=bar;
    if(STATE.reduced)STATE.beat=0;
}
export function bindAtmosphere() {
    const reduced=matchMedia('(prefers-reduced-motion:reduce)');
    const body=document.body, scene=document.getElementById('scene');
    const restore=document.getElementById('restore-tools');
    const album=document.getElementById('album-tools');
    const camera=document.getElementById('camera');
    let deadline;
    function schedule() {
        clearTimeout(deadline);
        deadline=setTimeout(()=>{
            const busy=pressed || album.open || document.hidden ||
                document.querySelector('dialog[open]') || camera.getAttribute('aria-pressed')==='true' ||
                document.getElementById('upload').disabled || STATE.mode!=='TREE' || STATE.reduced ||
                document.activeElement?.matches('button:focus-visible,summary:focus-visible,a:focus-visible');
            if (busy) {schedule();return;}
            conceal(true);
        },6100);
    }
    function conceal(value) {
        idle=value;
        body.classList.toggle('cinema',value);
        restore.hidden=!value;
        clearTimeout(deadline);
        if(!value) schedule();
    }
    function wake(){
        if(idle)conceal(false);
        else schedule();
    }
    function preference() {
        STATE.reduced=reduced.matches;
        if(STATE.reduced) {skipIntro();STATE.cinema=0;endWave();}
        wake();
    }
    preference();
    reduced.addEventListener?.('change',preference);
    document.addEventListener('pointerdown',e=>{
        if(e.target===restore || restore.contains(e.target))return;
        if(!album.contains(e.target))album.open=false;
        pressed=true;
        skipIntro();
        wake();
    },true);
    function release(){pressed=false;if(!idle)schedule();}
    for(const event of ['pointerup','pointercancel'])document.addEventListener(event,release,true);
    window.addEventListener('blur',release);
    document.addEventListener('visibilitychange',()=>{release();skipIntro();wake();});
    window.addEventListener('hashchange',()=>{album.open=false;wake();});
    window.addEventListener('resize',wake);
    scene.addEventListener('wheel',()=>{skipIntro();wake();},{passive:true});
    document.addEventListener('keydown',e=>{
        if(e.key==='Escape' && album.open){album.open=false;album.querySelector('summary').focus();e.stopPropagation();}
        skipIntro();
        if(e.key.toLowerCase()==='h' && !e.ctrlKey && !e.metaKey && !e.altKey &&
            !document.querySelector('dialog[open]') && camera.getAttribute('aria-pressed')!=='true'){
            if(!e.repeat)conceal(!idle);
            return;
        }
        wake();
    },true);
    album.addEventListener('click',e=>{
        if(e.target.closest('button,a'))album.open=false;
    });
    album.addEventListener('focusout',e=>{
        if(e.relatedTarget && !album.contains(e.relatedTarget))album.open=false;
    });
    restore.onclick=()=>{wake();};
    document.addEventListener('focusin',e=>{
        if(e.target!==restore && e.target.matches(':focus-visible'))wake();
    });
    initTravel(scene);
    startIntro();
}

// Sparse, pooled CSS sparks. No persistent transparent full-screen drawing buffer.
function initTravel(scene) {
    let prev, last=0, cursor=0;
    const pool=[];
    function dust(x,y,dx,dy) {
        const t=performance.now();
        if(t-last<17 || !Element.prototype.animate)return;
        last=t;
        for(let i=0;i<2;i++){
            if(!pool[cursor]){
                const node=document.createElement('i');
                node.className='comet-dust';node.setAttribute('aria-hidden','true');
                scene.after(node);
                pool.push(node);
            }
            const node=pool[cursor];cursor=(cursor+1)%38;
            node.getAnimations().forEach(a=>a.cancel());
            const offset=i===0 ? 0 : Math.random()*15-7.5;
            const tx=x+offset,ty=y+offset;
            node.animate([
                {transform:'translate3d('+tx+'px,'+ty+'px,0) rotate(0deg)',opacity:.98},
                {transform:'translate3d('+(tx-dx*.8+offset)+'px,'+(ty-dy*.68+17)+'px,0) rotate(96deg) scale(.35)',opacity:0}
            ],{duration:i===0?510:355,easing:'ease-out'});
        }
    }
    scene.addEventListener('pointerdown',e=>{
        prev=e.isPrimary ? {x:e.clientX,y:e.clientY,id:e.pointerId} : null;
    },true);
    scene.addEventListener('pointermove',e=>{
        if(STATE.reduced || STATE.mode==='FOCUS' || !prev || prev.id!==e.pointerId || !e.buttons)return;
        const dx=e.clientX-prev.x,dy=e.clientY-prev.y;
        if(Math.hypot(dx,dy)<2)return;
        prev.x=e.clientX;prev.y=e.clientY;
        STATE.wind=Math.max(-1,Math.min(1,STATE.wind+dx*.025));
        STATE.touchX=Math.max(-1,Math.min(1,STATE.touchX+dx*.024));
        STATE.touchY=Math.max(-1,Math.min(1,STATE.touchY+dy*.022));
        dust(e.clientX,e.clientY,dx,dy);
    });
    for(const kind of ['pointercancel','pointerup','lostpointercapture'])scene.addEventListener(kind,()=>{prev=null;});
}
