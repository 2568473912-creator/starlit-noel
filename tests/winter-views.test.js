import test from 'node:test';
import assert from 'node:assert/strict';
import { sceneAt, scenes, sceneWindow, bindDaylight } from '../js/daylight.js';
import { christmas, createTapSequence, starPromptMs } from '../js/holiday.js';
import { qualityFor, renderRatio, CONFIG } from '../js/config.js';
import { orbitFit, spiralSlots, projectSlot, viewerFit } from '../js/orbit-layout.js';

const base=Date.parse('2026-12-24T16:00:00Z');
test('all five Beijing time boundaries and midnight agree regardless of device time zone',()=>{
    const cases=[[0,'night'],[330,'dawn'],[480,'day'],[990,'dusk'],[1110,'blue'],[1200,'night']];
    for(const days of [-10,0,1,11,365]){
        const day=base+days*86400000;
        for(const [i,[minute,scene]] of cases.entries()){
            const start=day+60000*minute;
            assert.equal(sceneAt(start-1),cases[(i+cases.length-1)%cases.length][1]);
            assert.equal(sceneAt(start),scene);
            assert.equal(sceneAt(start+59999),scene);
        }
    }
    assert.equal(sceneAt(Date.parse('2026-12-25T01:00:00-08:00')),'dusk');
    assert.deepEqual(sceneWindow('night'),{title:'星夜',start:'20:00',end:'05:30',next:'晨曦'});
    assert.deepEqual(sceneWindow('dusk'),{title:'落日',start:'16:30',end:'18:30',next:'蓝调'});
    assert.equal(sceneAt(base-1),sceneAt(base));
    assert.notEqual(christmas(base-1).open,christmas(base).open);
    assert.equal(christmas(base+86400000).open,false);
});

test('hidden tabs sleep, waking restores real time, a preview never changes the calendar',t=>{
    let now=base+990*60000-2108, serial=0, closeCount=0;
    const controls=['auto',...Object.keys(scenes)].map(light=>({
        textContent:scenes[light]?.title??'自动',
        dataset:{light},setAttribute(prop,text){if(prop==='aria-pressed')this.pressed=text;}
    }));
    const status={},dialog={close(){closeCount++;}},picker={setAttribute(prop,value){this[prop]=value;}};
    const parts={'daylight-label':status,guide:dialog,'sky-picker':picker,'sky-current':{},'daylight-next':{}};
    const doc=Object.assign(new EventTarget(),{
        hidden:false,querySelectorAll:()=>controls,
        getElementById:id=>parts[id]
    });
    const win=new EventTarget();
    const timers=new Map(),events=[];
    const fakes={document:doc,window:win,
        setTimeout:(fn,ms)=>{timers.set(++serial,{fn,ms});return serial;},
        clearTimeout:id=>timers.delete(id)};
    for(const [key,value] of Object.entries(fakes)){
        const old=Object.getOwnPropertyDescriptor(globalThis,key);
        Object.defineProperty(globalThis,key,{value,configurable:true});
        t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key];});
    }
    bindDaylight((name,animate)=>events.push([name,animate]),()=>now);
    assert.deepEqual(events,[['day',false]]);
    assert.equal(timers.size,1);
    const first=[...timers.values()][0];
    assert.equal(first.ms,2138);
    now+=first.ms;first.fn();
    assert.deepEqual(events.at(-1),['dusk',true]);
    assert.equal(status.textContent,'北京时间 · 落日');
    assert.equal(picker['aria-label'],'雪山时光，北京时间 · 落日');
    assert.equal(parts['daylight-next'].textContent,'18:30 转蓝调');
    assert.equal(controls.at(-1).dataset.range,'20:00–05:30');
    win.dispatchEvent(new Event('pageshow'));
    assert.equal(events.length,2);
    assert.equal(timers.size,1);
    doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
    assert.equal(timers.size,0);
    now=base+1115*60000;
    doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
    assert.deepEqual(events.at(-1),['blue',true]);
    const choose=name=>controls.find(b=>b.dataset.light===name).onclick();
    choose('dawn');
    assert.equal(timers.size,0);
    assert.equal(status.textContent,'预览 · 晨曦');
    now=base+86400000;
    win.dispatchEvent(new Event('pageshow'));
    assert.equal(christmas(now).open,false);
    assert.equal(events.at(-1)[0],'dawn');
    choose('auto');
    assert.equal(closeCount,2);
    assert.equal(events.at(-1)[0],'night');
    assert.equal(status.textContent,'北京时间 · 星夜');
    assert.deepEqual(controls.filter(c=>c.pressed==='true').map(b=>b.dataset.light),['auto']);
    assert.equal(timers.size,1);
    win.dispatchEvent(new Event('pagehide'));
    assert.equal(timers.size,0);
});

test('high quality starts at native 3x on large phones and remains bounded on larger displays',()=>{
    for(const query of ['','?utm=abc','?quality=unknown','?quality=constructor'])assert.equal(qualityFor(query),'high');
    assert.equal(qualityFor('?quality=medium'),'medium');
    assert.equal(qualityFor('?quality=low'),'low');
    const cap=CONFIG.quality.high.pixelRatio;
    assert.equal(renderRatio(440,956,3,cap),3);
    assert.equal(renderRatio(956,440,3,cap),3);
    assert.equal(renderRatio(390,844,2,cap),2);
    for(const [w,h] of [[480,1080],[1440,3200],[4280,2160],[8256,1180]]){
        const k=renderRatio(w,h,4,cap);
        assert.ok(k<=3 && k*Math.max(w,h)<=4096.00001);
        assert.ok(k*k*w*h<=4300000.001);
    }
});

test('the full spiral stays inside the gallery without overlapping at every album size and orientation',()=>{
    const frames=[
        orbitFit(320,568,true,182,415,478,113,18),
        orbitFit(440,956,true,224,784,864,114,24),
        orbitFit(956,440,false,230,280,365,52,78),
        orbitFit(1280,720,false,430,474,624,67,28)
    ];
    assert.deepEqual(spiralSlots(0),[]);
    for(const n of [-1,1.5,37])assert.throws(()=>spiralSlots(n),RangeError);
    for(let n=1;n<=36;n++) {
        const slots=spiralSlots(n);
        for(const frame of frames)for(let turn=0;turn<72;turn++) {
            const cards=slots.map(slot=>projectSlot(slot,frame,turn*Math.PI/36));
            for(const [i,a] of cards.entries()) {
                const r=.504*a.size;
                assert.ok(a.size>0 && a.x>=frame.x+r && a.x<=frame.x+frame.width-r);
                assert.ok(a.y>=frame.y+r && a.y<=frame.y+frame.height-r);
                if(n===36 && frame===frames[1])assert.ok(a.size>=29);
                for(let j=0;j<i;j++) {
                    const b=cards[j];
                    assert.ok(Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))>r+.504*b.size);
                }
            }
        }
    }
});

test('viewer clears header, landscape side buttons, bottom pager and phone safe area',()=>{
    for(const [w,h,header,pager,side] of [[320,568,112,439,18],[440,956,114,817,24],[956,440,50,365,180],[768,1024,60,900,28]]){
        const a=viewerFit(w,h,header,pager,side);
        assert.ok(a.x-a.width/2>=side && a.x+a.width/2<=w-side);
        assert.ok(a.y-a.height/2>header && a.y+a.height/2<pager);
    }
});
test('only the third star tap has the longer invitation window',()=>{
    const tap=createTapSequence(),star=ms=>tap('star',96,91,ms);
    assert.equal(star(0),'wish');
    assert.equal(star(751),'wish');
    assert.equal(star(1060),'again');
    assert.equal(star(1060+starPromptMs),'heart');
    assert.equal(star(5000),'wish');
    assert.equal(star(5500),'again');
    assert.equal(star(5501+starPromptMs),'wish');
});
