// Synthesise each short cue once. No downloads or sample decoding on a tap.
export const cueRate = 24000;
export const liftTime = .28;
const tau = Math.PI * 2;
const phrases = {
    // G5 → C6, E6 → G6, C7. The third tap resolves back to a softer C major.
    wish: [[0, 79, .105]],
    again: [[0, 84, .124], [.113, 88, .087]],
    heart: [[0, 91, .089], [.115, 96, .048], [.235, 84, .087], [.32, 79, .076], [.43, 76, .061]]
};
function chime(samples, start, midi, level) {
    const hz=440 * 2**((midi-69)/12);
    const begin=Math.round(start*cueRate);
    const length=Math.min(samples.length-begin, Math.round(1.54*cueRate));
    for (let i=0;i<length;i++) {
        const t=i/cueRate, a=t*tau*hz;
        const attack=Math.min(1,t/.004);
        const tail=Math.exp(-4.2*t)*Math.min(1,(length-i)/240);
        // Two lightly detuned modes ring together, with a shorter bright strike.
        const bell=.74*Math.sin(a)+.26*Math.sin(a*1.0028)
            +.24*Math.sin(a*2.016)*Math.exp(-4*t)
            +.13*Math.sin(a*3.83)*Math.exp(-14*t);
        samples[begin+i]+=level*attack*tail*bell;
    }
}
function firework(data, lift, seed) {
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const burst=Math.round(lift*cueRate);
    let hiss=0, low=0, air=0, phase=0;
    const pitch=1+.13*(rand()-.5);
    for(let i=0;i<burst;i++) {
        const u=i/burst;
        const white=2*rand()-1;
        hiss+=.39*(white-hiss);
        phase+=tau*(415+923*u+36*Math.sin(18*u))*pitch/cueRate;
        data[i]=Math.sin(Math.PI*u)**.7*(.051*Math.sin(phase)+.104*(white-hiss)*(.95-u*.65));
    }
    for(let i=burst;i<data.length;i++) {
        const t=(i-burst)/cueRate;
        const noise=2*rand()-1;
        air+=.53*(noise-air);
        low+=.065*(air-low);
        // Weight the transient above sub-bass so small phone speakers carry it.
        const thump=Math.sin(tau*pitch*(78*t+2.9*(1-Math.exp(-47*t))));
        const shell=.175*thump*Math.exp(-15*t)+.36*air*Math.exp(-20*t);
        const rumble=.59*low*Math.exp(-4.9*t)+.064*air*Math.exp(-3.9*t);
        data[i]=Math.min(1,t/.0025)*(shell+rumble);
    }
    // Sparse late fizz with irregular spacing, amplitude and decay.
    for(let n=0;n<58;n++) {
        const t=.04+1.23*rand()**1.44;
        const start=burst+Math.floor(t*cueRate);
        const gain=(.065+.125*rand())*Math.exp(-1.64*t);
        const rate=130+410*rand();
        let previous=0;
        for(let i=0;i<840 && start+i<data.length;i++) {
            const noise=rand()*2-1;
            data[start+i]+=gain*Math.min(1,i/9)*(noise-.58*previous)*Math.exp(-rate*i/cueRate);
            previous=noise;
        }
    }
    // Two soft, non-recursive outdoor reflections.
    for(let i=data.length-1;i>=burst;i--) {
        if(i>=burst+3140) data[i]+=.19*data[i-3140];
        if(i>=burst+6132) data[i]+=.093*data[i-6132];
    }
}

export function renderCue(name, variant=0, lift=liftTime) {
    const samples = new Float32Array(Math.ceil(cueRate * (name==='firework' ? lift+1.78 : name==='heart' ? 2.08 : 1.72)));
    if (name==='firework') firework(samples,lift,429+variant*853);
    else for(const note of phrases[name]) chime(samples,...note);
    return samples;
}
