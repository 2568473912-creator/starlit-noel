import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {bindSceneInput} from '../js/scene-input.js';
import {doubleTapMs,createTapSequence} from '../js/holiday.js';

function rig(){
    const scene=new EventTarget(), doc=new EventTarget(), win=new EventTarget();
    scene.ownerDocument=doc;
    doc.defaultView=win;
    doc.querySelector=()=>doc.modal;
    const taps=createTapSequence(), log=[], jobs=new Map();
    let time=0, timer=0, active=false;
    const reset=bindSceneInput(scene,{
        hitPhoto:x=>x===40 ? 8 : x===100 ? 7 : -1,
        focused:()=>active, open:i=>{active=true;log.push(['open',i]);},
        swipe:dir=>log.push(dir||'next'),
        setTimer(fn,delay){assert.equal(delay,doubleTapMs);jobs.set(++timer,{fn,at:time+delay});return timer;},
        clearTimer(id){jobs.delete(id);},
        effects:{
            reset(){taps('reset');},
            touchStar(start,e){
                if(e.clientX!==200) return false;
                log.push(taps('star',200,10,e.timeStamp));return true;
            },
            touchSky(start,e){
                const hit=taps('sky',e.clientX,10,e.timeStamp,start.timeStamp)==='firework';
                if(hit) log.push('bloom');
                return hit;
            }
        }
    });
    function advance(ms){
        time+=ms;
        for(const [key,{fn,at}] of jobs){
            if(at<=time){jobs.delete(key);fn();}
        }
    }
    function fire(target,name,props={}){
        const e=new Event(name,{cancelable:true});
        for(const [k,v] of Object.entries({...props,timeStamp:time})) Object.defineProperty(e,k,{value:v});
        target.dispatchEvent(e);
        return e.defaultPrevented;
    }
    const pointer=(type,x,props={})=>fire(scene,'pointer'+type,{clientX:x,clientY:10,button:0,isPrimary:true,pointerId:1,...props});
    const tap=(x,duration=40)=>{pointer('down',x);advance(duration);pointer('up',x);};
    return {pointer,tap,log,scene,doc,win,fire,advance,reset,jobs};
}

test('the same photo tapped twice or a moving photo followed by sky only fires one bloom',()=>{
    for (const [a,b] of [[40,40],[40,46],[52,40],[120,120]]) {
        const r=rig();
        r.tap(a);r.advance(doubleTapMs-10);r.tap(b,65);r.advance(800);
        assert.deepEqual(r.log,['bloom']);
        assert.equal(r.jobs.size,0);
    }
});
test('one frame opens once and keeps its index, repeated taps in the viewer do not zoom, swipes work',()=>{
    const r=rig();
    r.tap(40);r.advance(doubleTapMs-1);
    assert.deepEqual(r.log,[]);
    r.advance(1);r.tap(100);r.tap(100);r.advance(500);
    r.pointer('down',100);r.pointer('move',60);r.pointer('up',40);
    r.pointer('down',40);r.pointer('up',100);
    assert.deepEqual(r.log,[['open',8],'next','prev']);
});
test('a distant second photo replaces the first selection and stars keep independent tap counts',()=>{
    const r=rig();
    r.tap(40);r.tap(100);r.advance(400);
    assert.deepEqual(r.log,[['open',7]]);
    const other=rig();
    other.tap(40);other.tap(200);other.tap(200);other.tap(200);other.advance(500);
    assert.deepEqual(other.log,['wish','again','heart']);
});
test('no delayed focus after a drag, pinch, hold, cancellation, tool, resize, album change or page switch',()=>{
    for (const action of [
        r=>{r.pointer('down',40);r.pointer('move',60);r.pointer('up',40);},
        r=>{r.pointer('down',40);r.pointer('down',60,{isPrimary:false,pointerId:2});r.pointer('up',40);},
        r=>r.tap(40,580), r=>r.pointer('cancel',40), r=>r.fire(r.scene,'wheel'),
        r=>r.fire(r.doc,'pointerdown'),r=>r.fire(r.doc,'keydown'),r=>r.fire(r.doc,'visibilitychange'),
        r=>r.fire(r.win,'resize'),r=>r.fire(r.win,'blur'),r=>r.fire(r.win,'pagehide'),
        r=>{r.doc.modal=true;},r=>r.reset()
    ]) {
        const r=rig();r.tap(40);action(r);r.advance(810);
        assert.deepEqual(r.log,[],String(action));assert.equal(r.jobs.size,0);
    }
});
test('only suppress native zoom on non-editable double-clicks and the scene touch end',async()=>{
    const r=rig();
    assert.equal(r.fire(r.scene,'touchend',{touches:[],changedTouches:[{}]}),true);
    assert.equal(r.fire(r.scene,'touchend',{touches:[{}],changedTouches:[{}]}),false);
    assert.equal(r.fire(r.doc,'touchend',{touches:[],changedTouches:[{}]}),false);
    r.doc.closest=()=>null;
    assert.equal(r.fire(r.doc,'dblclick'),true);
    r.doc.closest=()=>({});
    assert.equal(r.fire(r.doc,'dblclick'),false);
    const page=await readFile(new URL('../template.html',import.meta.url),'utf8');
    const css=await readFile(new URL('../style.css',import.meta.url),'utf8');
    assert.doesNotMatch(page,/user-scalable\s*=\s*no|maximum-scale/i);
    assert.match(css,/\*\{[^}]*touch-action:manipulation/);
    assert.match(css,/#scene\{[^}]*touch-action:none/);
});
