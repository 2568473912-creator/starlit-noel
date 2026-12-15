import test from 'node:test';
import assert from 'node:assert/strict';
import {createEffectSound} from '../js/effect-sound.js';
import {createAudioSession} from '../js/audio-session.js';
import {cueRate,renderCue,liftTime} from '../js/sound-design.js';
import {createTapSequence} from '../js/holiday.js';

function rms(samples,from,to) {
    const span=samples.subarray(Math.round(cueRate*from),Math.round(cueRate*to));
    return Math.sqrt(span.reduce((a,x)=>a+x*x,0)/span.length);
}
test('regular and reduced-motion fireworks have a distinct burst aligned to the flight time',()=>{
    for (const lift of [0,liftTime]) for(let n=0;n<4;n++) {
        const data=renderCue('firework',n,lift);
        assert.ok(data.every(v=>Number.isFinite(v) && Math.abs(v)<.65));
        assert.ok(rms(data,lift,lift+.06)>.10);
        if (lift) assert.ok(rms(data,0,lift)>.015 && rms(data,0,lift)<.06);
        assert.ok(rms(data,lift+.45,lift+.8)>.003);
        assert.ok(rms(data,lift+1.56,lift+1.77)<.001);
    }
});
test('successive star taps are different bell phrases with a soft attack and release',()=>{
    const tap=createTapSequence();
    const cues=[1,2,3].map(i=>renderCue(tap('star',10,10,200*i)));
    for (const data of cues) {
        assert.ok(data.every(v=>Number.isFinite(v) && Math.abs(v)<.25));
        assert.equal(data[0],0);
        assert.ok(rms(data,.005,.055)>.025);
        assert.ok(rms(data,1.49,1.72)<.001);
    }
    assert.ok(rms(cues[1],.12,.2)>rms(cues[0],.12,.2));
    assert.ok(rms(cues[2],.43,.56)>rms(cues[1],.43,.56)*2);
});

const tick=()=>new Promise(r=>setImmediate(r));
function rig(opts={}) {
    let time=10, hidden=false, stored, pauses=0, wakes=0, made=0, errors=0;
    const sources=[],pans=[];
    const node=extra=>({
        connect(target){this.next=target;return target;},
        disconnect(){this.next=null;},
        ...extra
    });
    const ctx={
        currentTime:5,state:'suspended',destination:{},
        resume(){wakes++;this.state='running';return Promise.resolve();},
        suspend(){pauses++;this.state='suspended';return Promise.resolve();},
        createBuffer(n,size,rate){
            assert.equal(n,1);assert.equal(rate,cueRate);
            const buf=new Float32Array(size);
            return {getChannelData:()=>buf};
        },
        createStereoPanner(){const p=node({pan:{}});pans.push(p);return p;},
        createDynamicsCompressor:()=>node({threshold:{},ratio:{},knee:{},attack:{},release:{}}),
        createGain:()=>node({gain:{setTargetAtTime(v){this.value=v;}}}),
        createBufferSource(){
            const s=node({start(at,offset){this.at=at;this.offset=offset;},stop(at){this.stopped=at;}});
            sources.push(s);return s;
        }
    };
    const session=createAudioSession(()=>{made++;return ctx;});
    const storage=()=>({getItem:()=>stored,setItem:(_,v)=>{stored=v;}});
    const create=()=>createEffectSound({session,storage,now:()=>time,hidden:()=>hidden,unavailable:()=>errors++,...opts});
    return {ctx,session,sources,pans,create,sound:create(),advance:ms=>time+=ms,hide:()=>hidden=true,
        counts:()=>({pauses,wakes,made,errors})};
}

test('zero audio on initial load, one context on tap, cached samples and stereo launch scheduling',async()=>{
    const r=rig();
    assert.equal(r.counts().made,0);
    r.sound.burst({lift:liftTime,kind:2,position:.15,delay:730});
    assert.equal(r.counts().wakes,1);
    r.advance(20);
    await tick();
    assert.equal(r.sources[0].at,5.71);
    assert.equal(r.sources[0].offset,0);
    r.sound.burst({lift:liftTime,kind:2,position:.85});
    r.advance(30);
    await tick();
    assert.equal(r.sources[1].offset,.03);
    assert.equal(r.sources[0].buffer,r.sources[1].buffer);
    assert.ok(r.pans[0].pan.value<0 && r.pans[1].pan.value>0);
    assert.equal(r.counts().made,1);
    r.sources.forEach(s=>s.onended());
});
test('muting cancels current and scheduled sounds, persists across reloads and never wakes a hidden page',async()=>{
    const r=rig();
    r.sound.star('wish');r.sound.burst({delay:2920,lift:liftTime});
    await tick();
    r.sound.setEnabled(false);
    assert.ok(r.sources.every(s=>s.stopped===5.024));
    const reloaded=r.create();
    assert.equal(reloaded.enabled,false);
    reloaded.star('again');
    reloaded.burst({lift:0});
    reloaded.setEnabled(true);
    r.hide();
    reloaded.star('heart');
    await tick();
    assert.equal(r.sources.length,2);
    r.sources.forEach(s=>s.onended());
});
test('switching scenes during resume drops late cues, denied playback fails softly, private storage is optional',async()=>{
    const r=rig({storage:()=>{throw Error('denied');}});
    r.sound.star('again');r.sound.clear();
    await tick();
    assert.equal(r.sources.length,0);
    r.sound.setEnabled(false);
    r.sound.setEnabled(true);
    r.ctx.state='suspended';
    r.ctx.resume=()=>Promise.reject(Error('blocked'));
    r.sound.star('again');r.sound.star('heart');
    await tick();
    assert.equal(r.sources.length,0);
    assert.equal(r.counts().errors,1);
    r.ctx.resume=()=>{r.ctx.state='running';return Promise.resolve();};
    r.sound.star('wish');
    await tick();
    assert.equal(r.sources.length,1);
    r.sources[0].onended();
});
test('only six voices can overlap and the music cannot suspend a playing effect',async()=>{
    const r=rig();
    await r.session.wake('music');
    for(let i=0;i<12;i++) {r.sound.star('again');await tick();}
    const live=r.sources.filter(s=>s.next);
    assert.equal(live.length,6);
    r.session.rest('music');
    await new Promise(resolve=>setTimeout(resolve,175));
    assert.equal(r.counts().pauses,0);
    live.forEach(s=>s.onended());
    await new Promise(resolve=>setTimeout(resolve,175));
    assert.equal(r.counts().pauses,1);
    r.sound.star('wish');
    await tick();
    assert.equal(r.counts().wakes,2);
    assert.equal(r.counts().made,1);
    r.sources.at(-1).onended();
});
