import test from 'node:test';
import assert from 'node:assert/strict';
import { christmas, createTapSequence, slideTime } from '../js/holiday.js';
import { createShow } from '../js/show.js';
import { heartPoints } from '../js/sparks.js';

test('Christmas opens at Beijing midnight, stays open all day and rolls into next year',()=>{
    const start = Date.parse('2026-12-24T16:00:00Z');
    assert.equal(christmas(start-1).label,'距圣诞 0 天  00:00:01');
    assert.equal(christmas(start-86400000).label,'距圣诞 1 天  00:00:00');
    assert.equal(christmas(start).open,true);
    assert.equal(christmas(start+86400000-1).open,true);
    assert.equal(christmas(start+86400000).open,false);
    assert.equal(christmas(start+86400000).year,2027);
    assert.equal(christmas(Date.parse('2027-12-25T00:00:00+08:00')).open,true);
    assert.equal(christmas(Date.parse('2028-02-29T00:00:00+08:00')).target,Date.parse('2028-12-25T00:00:00+08:00'));
});
test('star and night taps cannot combine, cancelled and distant taps are discarded',()=>{
    const tap=createTapSequence();
    assert.equal(tap('star',100,201,100),'wish');
    assert.equal(tap('star',100,201,500),'again');
    assert.equal(tap('star',101,201,850),'heart');
    assert.equal(tap('star',100,201,900),'wish');
    assert.equal(tap('sky',100,201,1000),'');
    assert.equal(tap('sky',101,202,1180),'firework');
    assert.equal(tap('sky',104,202,1220),'');
    tap('reset');
    assert.equal(tap('sky',100,201,1300),'');
    assert.equal(tap('sky',100,201,1800),'');
    assert.equal(tap('sky',100,270,1900),'');
    assert.equal(tap('star',100,201,2000),'wish');
    assert.equal(tap('star',100,201,3010),'wish');
});
test('particle ribbon is finite, two-sided, with depth and room for drift',()=>{
    const pts = heartPoints(243,680);
    assert.equal(pts.length,680);
    assert.ok(pts.every(p=>Math.abs(p.x)<1.15 && Math.abs(p.y)<1.15 && Math.abs(p.z)<.13));
    assert.ok(pts.some(p=>p.z>.09) && pts.some(p=>p.z<-.09));
    assert.ok(pts.some(p=>p.x>1) && pts.some(p=>p.x<-1));
});
function rig(size=36,selected=-1,auto=true) {
    let i=0,space=new Map(),audio=[],changes=[],opened=[],done=0;
    const show=createShow({
        size:()=>size, current:()=>selected, open:n=>{selected=n;opened.push(n);},
        finish:()=>done++, change:t=>changes.push(t),music:{auto:()=>auto,play:on=>audio.push(on)},
        setTimer(fn,time) {assert.equal(time,slideTime);space.set(++i,fn);return i;},
        clearTimer(id) {space.delete(id);}
    });
    return {show,space,audio,changes,opened,done:()=>done, tick(){
        assert.equal(space.size,1);
        const [id,fn]=space.entries().next().value;
        space.delete(id); fn();
    }};
}
test('one full run plays 36 distinct photos in order and releases music and timer',()=>{
    const r=rig();
    r.show.toggle();
    for(let i=0;i<36;i++) r.tick();
    assert.equal(r.done(),1);
    assert.deepEqual(r.opened,Array.from({length:36},(_,i)=>i));
    assert.deepEqual(r.audio,[true,false]);
    assert.equal(r.space.size,0);
    assert.equal(r.show.active,false);
});
test('pause on modal/background, manual swipe, resume from current, old timers inert',()=>{
    const r=rig(3,2);
    r.show.toggle();
    const stale=[...r.space.values()][0];
    r.show.manual();
    stale();
    assert.deepEqual(r.opened,[]);
    r.tick();
    assert.deepEqual(r.opened,[0]);
    r.show.pause();
    assert.equal(r.space.size,0);
    r.show.toggle();
    r.tick();
    r.tick();
    assert.deepEqual(r.opened,[0,1]);
    assert.deepEqual(r.audio,[true,false,true,false]);
    assert.deepEqual(r.changes,['playing','paused','playing','idle']);
});
test('manual music preference survives stopping and replaying the show',()=>{
    const r=rig(1,-1,false);
    r.show.toggle();r.tick();
    assert.deepEqual(r.audio,[]);
    assert.equal(r.done(),1);
    const t=rig(17);
    t.show.toggle();t.show.relinquishMusic();t.show.pause();t.show.toggle();t.show.stop();
    assert.deepEqual(t.audio,[true]);
    assert.equal(t.space.size,0);
});
