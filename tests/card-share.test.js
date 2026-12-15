import test from 'node:test';
import assert from 'node:assert/strict';
import { shareCard, shareMode } from '../js/card-share.js';

const card=new File(['test-encoded-card'], 'Starlit-Noel-2026.jpg', {type:'image/jpeg'});
test('single-file sharing passes the rendered JPEG alone',async()=>{
    const calls=[];
    const client={canShare:({files})=>files.length===1 && files[0]===card,share:async p=>{calls.push(p);}};
    const mode=shareMode(client,card,undefined);
    assert.equal(mode,'file');
    assert.equal(await shareCard(client,card,mode), '');
    assert.deepEqual(Object.keys(calls[0]).sort(),['files','title']);
    assert.equal(calls[0].files.length,1);
    assert.equal(calls[0].files[0], card);
});
test('cancel is quiet and retryable; denied file sharing keeps a save instruction',async()=>{
    let reason='AbortError';
    const client={share:async ()=>{throw new DOMException('test',reason);}};
    assert.equal(await shareCard(client,card,'file'),'');
    reason='NotAllowedError';
    assert.match(await shareCard(client,card,'file'),/保存/);
    assert.equal(card.name,'Starlit-Noel-2026.jpg');
    assert.equal(await card.text(),'test-encoded-card');
});
test('no native file share uses supported clipboard or long-press only',async()=>{
    const client={share(){},canShare(){throw Error('unsupported')},clipboard:{write(){}}};
    assert.equal(shareMode(client,card,true),'copy');
    let copies=0;
    assert.match(await shareCard(client,card,'copy',()=>{copies++;}),/已复制/);
    assert.equal(copies,1);
    assert.equal(shareMode({},card,true),'save');
    assert.match(await shareCard({},card,'save'),/长按/);
});
