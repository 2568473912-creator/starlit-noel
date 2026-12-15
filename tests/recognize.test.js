import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, stabilizer } from '../js/recognize.js';

// Synthetic normalized keypoints. Only the wrist, middle-finger base,
// fingertips and joints measured by the classifier are needed here.
function pose(closed, touching, scale=1, aspect=4/3) {
    const points = Array.from({length:21},()=>({x:.52,y:.8}));
    function place(i,x,y) {
        points[i].x += scale*x/aspect;
        points[i].y -= scale*y;
    }
    place(9,0,.22);
    for (let i=0;i<4;i++) {
        place(6+4*i,(i-1)*.055,.30);
        place(8+4*i,(i-1)*.055,closed ? .14 : .45);
    }
    place(4,touching ? -.055 : -.25, touching ? (closed ? .14 : .45) : .29);
    return points;
}

test('a closed fist wins over touching thumb and index finger',()=>{
    assert.equal(classify(pose(true,true)).action,'TREE');
});
test('palm, pinch and lateral movement work across video aspect ratios',()=>{
    for (const ratio of [4/3,16/9,9/16]) {
        for (const size of [.5,1,1.3]) {
            const open = classify(pose(false,false,size,ratio),ratio);
            assert.equal(open.action,'SCATTER');
            assert.ok(open.x<0);
            assert.equal(classify(pose(false,true,size,ratio),ratio).action,'FOCUS');
        }
    }
    assert.equal(classify(pose(false,false,.1)),null);
    assert.equal(classify(undefined),null);
});
test('one trigger per pinch, ignore a single noisy frame, re-arm after leaving',()=>{
    const latch = stabilizer();
    const pinched = {action:'FOCUS'};
    assert.equal(latch(pinched,0),undefined);
    assert.equal(latch({action:'TREE'},25),undefined);
    assert.equal(latch(pinched,60),undefined);
    assert.equal(latch(pinched,170),'FOCUS');
    assert.equal(latch(pinched,270),undefined);
    assert.equal(latch(null,630),undefined);
    assert.equal(latch(pinched,670),undefined);
    assert.equal(latch(pinched,800),'FOCUS');
});
