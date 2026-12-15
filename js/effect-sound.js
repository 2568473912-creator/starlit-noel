import {audioSession} from './audio-session.js';
import {cueRate, renderCue} from './sound-design.js';

const preference = 'starlit-noel.effects';
const maxVoices = 6;

export function createEffectSound({session=audioSession, storage=()=>window.localStorage,
    hidden=()=>document.hidden, now=()=>performance.now(), unavailable=()=>{}}={}) {
    let enabled = true, output, warned = false;
    const clips = new Map(), voices = new Set();
    try { enabled = storage().getItem(preference) !== 'off'; } catch { /* private tab */ }

    function channel(ctx) {
        if (output) return output;
        // Keep rapid taps and simultaneous holiday bursts below the score's headroom.
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -12;
        limiter.knee.value = 6;
        limiter.ratio.value = 8;
        limiter.attack.value = .002;
        limiter.release.value = .18;
        // Compensate for compressor makeup gain on small speakers.
        const trim=ctx.createGain();
        trim.gain.value=.63;
        limiter.connect(trim).connect(ctx.destination);
        output = limiter;
        return output;
    }
    function clip(ctx,name,kind,lift) {
        const key = name + ':' + kind + ':' + lift;
        if (!clips.has(key)) {
            const data=renderCue(name,kind,lift);
            const buffer=ctx.createBuffer(1,data.length,cueRate);
            buffer.getChannelData(0).set(data);
            clips.set(key,buffer);
        }
        return clips.get(key);
    }
    function retire(v) {
        if (!voices.delete(v)) return;
        clearTimeout(v.deadline);
        if (v.source) {
            v.source.onended = null;
            v.source.disconnect();
            v.volume.disconnect();
            v.pan?.disconnect();
        }
        if (!voices.size) session.rest('effects');
    }
    function stop(v) {
        if (!voices.has(v) || v.stopping) return;
        v.stopping=true;
        if (!v.source || session.context.state!=='running') return retire(v);
        const at = session.context.currentTime;
        v.volume.gain.setTargetAtTime(0,at,.004);
        v.source.stop(at+.024);
        // Clean up even if a background suspension prevents 'ended'.
        clearTimeout(v.deadline);
        v.deadline=setTimeout(()=>retire(v),80);
    }
    function fail(v) {
        if (!voices.has(v)) return;
        retire(v);
        if (enabled && !hidden() && !warned) {
            warned=true;
            unavailable();
        }
    }
    function play(name,{kind=0,lift=0,delay=0,position=.5,radius=1}={}) {
        if (!enabled || hidden()) return;
        const at = now();
        const v = {};
        if (voices.size >= maxVoices) retire(voices.values().next().value);
        voices.add(v);
        // Never replay a blocked gesture when the tab becomes audible much later.
        v.deadline=setTimeout(()=>fail(v),650);
        try {
            const awake=session.wake('effects');
            const ctx=session.context;
            awake.then(()=>{
                if (!voices.has(v)) return;
                clearTimeout(v.deadline);
                if (!enabled || hidden() || now()-at>650) return retire(v);
                if (ctx.state!=='running') return fail(v);
                const clipBuffer=clip(ctx,name,kind,lift);
                const out=channel(ctx);
                v.volume=ctx.createGain();
                v.volume.gain.value=name==='firework' ? .70*Math.min(1.12,radius) : name==='heart' ? .78 : .94;
                v.source=ctx.createBufferSource();
                v.source.buffer=clipBuffer;
                v.source.connect(v.volume);
                if (ctx.createStereoPanner && position!==.5) {
                    v.pan=ctx.createStereoPanner();
                    v.pan.pan.value=Math.max(-.55,Math.min(.55,(position-.5)*1.1));
                    v.volume.connect(v.pan).connect(out);
                } else v.volume.connect(out);
                v.source.onended=()=>retire(v);
                const wait=(delay-(now()-at))/1000;
                // Skip only the missed millisecond-scale lead-in, never a bell attack.
                const offset = lift && wait<0 ? Math.min(lift,-wait) : 0;
                v.source.start(ctx.currentTime+Math.max(0,wait),offset);
            }).catch(()=>fail(v));
        } catch { fail(v); }
        return ()=>stop(v);
    }
    function clear() {
        for (const voice of voices) stop(voice);
    }
    return {
        get enabled(){return enabled;},
        setEnabled(value) {
            enabled=Boolean(value);
            if (!enabled) clear();
            try { storage().setItem(preference,enabled ? 'on' : 'off'); } catch { /* tab only */ }
        },
        star:kind=>play(kind),
        burst:options=>play('firework',options),
        clear
    };
}
