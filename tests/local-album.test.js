import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { albumPlan } from '../js/local-album.js';
test('importing 36 photos replaces the sample roll and additional selections append',()=>{
    assert.deepEqual(albumPlan('example','personal',9,36),{append:false,limit:36,confirm:false});
    assert.deepEqual(albumPlan('personal','personal',17,36),{append:true,limit:19,confirm:false});
    assert.equal(albumPlan('personal','personal',36,36).limit,0);
    assert.equal(albumPlan('empty','personal',0,36).limit,36);
});
test('switching away from personal photos always prompts first',()=>{
    for(const to of ['empty','example'])assert.equal(albumPlan('personal',to,4,36).confirm,true);
    assert.equal(albumPlan('example','empty',9,36).confirm,false);
});
test('no photo or video upload endpoint in the local build',async()=>{
    for(const name of ['ui','photos','sample-roll','gestures','local-album','postcard']){
        const code=await readFile(new URL('../js/'+name+'.js',import.meta.url),'utf8');
        assert.doesNotMatch(code,/\bfetch\s*\(|sendBeacon|XMLHttpRequest|WebSocket|indexedDB|\.localStorage|https?:\/\//);
    }
    const html=await readFile(new URL('../template.html',import.meta.url),'utf8');
    assert.match(html,/form-action 'none'/);
    assert.match(html,/connect-src 'self' blob: data:/);
    assert.doesNotMatch(html,/<(?:script|iframe|img) [^>]*src=.https?:/);
});
