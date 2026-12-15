import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {PHOTO_LIMIT,facingScale,hangingLayout} from '../js/photo-layout.js';
import {CONFIG} from '../js/config.js';

const {treeHeight,treeRadius}=CONFIG.particles;
const hooks=(n,phase)=>hangingLayout(n,treeHeight,treeRadius,phase);
test('hooks are fixed on rings and every frame travels through the front and back',()=>{
    assert.deepEqual(hooks(0),[]);
    assert.throws(()=>hooks(PHOTO_LIMIT+1),RangeError);
    for(let n=1;n<=PHOTO_LIMIT;n++) {
        const cells=hooks(n,.45);
        assert.equal(cells.length,n);
        assert.equal(new Set(cells.map(h=>[h.x,h.y,h.z].join(','))).size,n);
        for(const h of cells) {
            assert.equal(facingScale(h,h.nx,h.nz),1);
            assert.equal(facingScale(h,-h.nx,-h.nz),0);
            assert.ok(Math.abs(h.y)+h.size < treeHeight/2);
            const point=new THREE.Vector3(h.x,h.y,h.z);
            const turned=point.clone().applyAxisAngle(new THREE.Vector3(0,1,0),Math.PI);
            assert.ok(point.distanceTo(turned)>4);
            assert.equal(turned.y,point.y);
        }
    }
});

test('spin 1–36 photos through all 360 degrees, with no overlaps or unreachable images at normal view',()=>{
    for(let n=1;n<=PHOTO_LIMIT;n++){
        const cells=hooks(n);
        const seen=new Set();
        for(let deg=0;deg<360;deg++){
            const a=deg*Math.PI/180, s=Math.sin(a), c=Math.cos(a);
            const visible=[];
            for (const [i,h] of cells.entries()){
                const facing=facingScale(h,-s,c);
                if(facing===1) seen.add(i);
                if(facing*h.size<=.055) continue;
                const x=c*h.x+s*h.z, z=c*h.z-s*h.x;
                // Project a square (maximum footprint) at a 390 x 844 resting camera.
                const slope=Math.atan(.02);
                const y=Math.cos(slope)*h.y-Math.sin(slope)*z;
                const depth=Math.cos(slope)*z+Math.sin(slope)*h.y;
                const k=844/(2*Math.tan(21*Math.PI/180)*(32*844/390-depth));
                const p={x:195+x*k,y:844*.478-y*k,r:.635*h.size*facing*k};
                assert.ok(p.x-p.r>0 && p.x+p.r<390 && p.y-p.r>210 && p.y+p.r<650);
                for(const b of visible) {
                    if(Math.max(Math.abs(p.x-b.x),Math.abs(p.y-b.y))<=p.r+b.r)
                        assert.fail('overlap at count '+n+' yaw '+deg);
                }
                visible.push(p);
            }
        }
        assert.equal(seen.size,n);
    }
});
