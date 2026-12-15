import {audioSession} from './audio-session.js';

// 《平安夜》(Franz Xaver Gruber, 1818)。每小节 6 个八分音符，旋律用 [拍位, MIDI 音高] 表示。
const beat = 0.405;
const theme = [[0, 67], [1.5, 69], [2, 67], [3, 64]];
const answer = [[0, 69], [2, 69], [3, 72], [4.5, 71], [5, 69]];
const score = [
    [theme, 'C', 'C'],
    [theme, 'C', 'Am'],
    [[[0, 74], [2, 74], [3, 71]], 'G', 'G7'],
    [[[0, 72], [2, 72], [3, 67]], 'C', 'C/E'],
    [answer, 'F', 'F'],
    [theme, 'C', 'Am'],
    [answer, 'F', 'F'],
    [theme, 'C', 'C/E'],
    [[[0, 74], [2, 74], [3, 77], [4.5, 74], [5, 71]], 'G', 'G7'],
    [[[0, 72], [3, 76]], 'C', 'Am'],
    [[[0, 72], [1, 67], [2, 64], [3, 67], [4.5, 65], [5, 62]], 'C/E', 'G7'],
    [[[0, 60]], 'C', null],
];
const chords = {
    C: [36, 43, 52], 'C/E': [40, 48, 55], Am: [45, 52, 60],
    F: [41, 48, 57], G: [43, 50, 59], G7: [43, 53, 59],
};

// 钟声的高频泛音先衰减，留下柔和的基音。伴奏使用更缓的起音。
const bell = [[1, 1, 4.8], [2, 0.18, 1.9], [3.01, 0.06, 1.1], [4.16, 0.09, 0.65]];
const harp = [[1, 1, 3.6], [2, 0.31, 2.4], [3, 0.09, 0.8]];
let context, instruments, master, timer;
let nextBar = 0, bar = 0, revision = 0, enabled = false;
const bars=[];
// Read the scheduled Web Audio timeline; long frames never move the downbeat.
export function musicLight(state) {
    if(!enabled || !context || context.state!=='running' || document.hidden){
        state.beat=state.rhythm=0;
        state.playing=false;
        return -1;
    }
    const now=context.currentTime;
    while(bars.length>1 && bars[1].start<=now) bars.shift();
    const active=bars[0];
    if(!active || active.start>now || now>=active.start+beat*6) {
        state.playing=false;state.beat=state.rhythm=0;return -1;
    }
    const t=(now-active.start)/beat;
    let impulse=0;
    for(const [offset,note] of score[active.index][0]){
        if(t<offset)break;
        impulse=Math.max(impulse,(.65+(note-60)*.022)*Math.exp(-(t-offset)*3.25));
    }
    state.beat=Math.max(impulse,.43*Math.exp(-(t%1)*4));
    state.rhythm=active.index+t/6;
    state.playing=true;
    return active.index;
}

function note(midi, start, volume, lead = false) {
    const frequency = 440 * 2 ** ((midi - 69) / 12);
    for (const [ratio, level, duration] of lead ? bell : harp) {
        const tone = context.createOscillator();
        const envelope = context.createGain();
        tone.frequency.value = frequency * ratio;
        envelope.gain.setValueAtTime(0, start);
        envelope.gain.linearRampToValueAtTime(volume * level, start + (lead ? 0.009 : 0.04));
        envelope.gain.exponentialRampToValueAtTime(0.00001, start + duration);
        tone.connect(envelope).connect(instruments);
        tone.start(start);
        tone.stop(start + duration);
    }
}

// 由音频时钟精准定时，预排下一小节，避免渲染和手势识别造成节奏抖动。
function schedule() {
    nextBar = Math.max(nextBar, context.currentTime + 0.04);
    while (nextBar < context.currentTime + 6 * beat) {
        const [melody, first, second] = score[bar];
        bars.push({start:nextBar,index:bar});
        if(bars.length>5)bars.shift();
        for (const [offset, midi] of melody) {
            note(midi, nextBar + offset * beat, offset % 3 === 0 ? 0.17 : 0.12, true);
        }
        [first, second].forEach((name, half) => {
            if (!name) return;
            chords[name].forEach((midi, i) => {
                note(midi, nextBar + (3 * half + i) * beat, i === 0 ? 0.105 : 0.068);
            });
        });
        nextBar += 6 * beat;
        bar = (bar + 1) % score.length;
    }
    timer = setTimeout(schedule, 500);
}

async function syncPlayback() {
    const current = ++revision;
    clearTimeout(timer);
    if (enabled && !document.hidden) {
        try {
            await audioSession.wake('music');
            if (current !== revision) return enabled;
            master.gain.setTargetAtTime(0.65, context.currentTime, 0.024);
            schedule();
        } catch {
            if (current === revision) {
                enabled = false;
                audioSession.rest('music');
            }
        }
    } else {
        master.gain.setTargetAtTime(0, context.currentTime, 0.018);
        audioSession.rest('music');
    }
    return enabled;
}

export async function setMusic(on) {
    if (!context) {
        if (!on) return false;
        try {
            context = audioSession.context;
            master = context.createGain();
            master.gain.value = 0;
            master.connect(context.destination);
            instruments = context.createGain();
            instruments.connect(master);
            // 低音量的短回声，让琴音在乐句之间自然消散。
            const echo = context.createDelay();
            const mix = context.createGain();
            echo.delayTime.value = beat * 0.66;
            mix.gain.value = 0.14;
            instruments.connect(echo).connect(mix).connect(master);
            document.addEventListener('visibilitychange', syncPlayback);
        } catch {
            context = null;
            return false;
        }
    }
    enabled = Boolean(on);
    return syncPlayback();
}
