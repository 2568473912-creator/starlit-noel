// Music and effects share one device context but own independent lifetimes.
// Pausing the music must not suspend a firework that is still ringing out.
export function createAudioSession(make=()=>new (window.AudioContext || window.webkitAudioContext)()) {
    let context, idle;
    const active=new Set();
    return {
        get context() {return context ||= make();},
        wake(channel) {
            const audio=this.context;
            clearTimeout(idle);
            active.add(channel);
            // Keep resume() in the original tap handler for mobile WebKit.
            return audio.state==='running' ? Promise.resolve() : audio.resume();
        },
        rest(channel) {
            if (!active.delete(channel) || active.size) return;
            idle=setTimeout(()=>{
                if (!active.size && context.state==='running') context.suspend().catch(()=>{});
            },140);
        }
    };
}

export const audioSession = createAudioSession();
