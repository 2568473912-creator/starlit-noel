import { slideTime } from './holiday.js';

// One timer per run. Manual navigation keeps the current frame on screen for a
// full interval. Auto playback never skips ahead after a background suspension.
export function createShow({size, current, open, finish, change, music,
    setTimer = setTimeout, clearTimer = clearTimeout}) {
    let state = 'idle', ticket = 0, timer, left = 0, ownsMusic = false;
    function clear() { ticket++; clearTimer(timer); }
    function signal(value) {
        state = value;
        change(state);
        if (ownsMusic) music.play(state === 'playing');
    }
    function schedule() {
        clear();
        const id = ticket;
        timer = setTimer(() => {
            if (ticket !== id || state !== 'playing') return;
            if (--left <= 0 || !size()) {
                stop();
                finish();
                return;
            }
            open((current()+1) % size());
            schedule();
        }, slideTime);
    }
    function stop() {
        clear();
        if (state !== 'idle') signal('idle');
        ownsMusic = false;
        left = 0;
    }
    function pause() {
        if (state !== 'playing') return;
        clear();
        signal('paused');
    }
    function toggle() {
        if (state === 'playing') return pause();
        if (state === 'idle') {
            if (!size()) return;
            left = size();
            ownsMusic = music.auto();
            if (current() < 0) open(0);
        }
        signal('playing');
        schedule();
    }
    function manual() {
        if (state === 'playing') schedule();
    }
    return { toggle, stop, pause, manual, relinquishMusic() { ownsMusic = false; },
        get active() {return state !== 'idle';} };
}
