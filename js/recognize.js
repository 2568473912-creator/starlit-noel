import { CONFIG } from './config.js';

// Normalize the image-space x coordinate for non-square video frames.
// A fist can touch the thumb to the index finger too, so verify the other
// fingers are extended before accepting a pinch.
export function classify(lm, aspect = 4/3) {
    if (!lm?.length) return null;
    const g = CONFIG.gestures;
    const distance = (a,b) => Math.hypot((lm[a].x-lm[b].x)*aspect, lm[a].y-lm[b].y);
    const palm = distance(0,9);
    if (palm < g.minHandSize) return null;
    const tips = [8,12,16,20].map(i => distance(i,0) / palm);
    const ext = tips.reduce((s,d) => s+d) / 4;
    const pinch = distance(4,8) / palm;
    const extended = [12,16,20].filter(i => distance(0,i) > 1.13 * distance(0,i-2)).length;
    let action = null;
    if (pinch < g.pinchRatio && extended >= 2 && ext > 1.27) action = 'FOCUS';
    else if (ext < g.fistExtensionRatio && extended < 2) action = 'TREE';
    else if (ext > g.openExtensionRatio && pinch > g.pinchRatio + .12) action = 'SCATTER';
    return {action, x:1 - lm[9].x*2, y:lm[9].y*2-1};
}

export function stabilizer() {
    let last = null, candidate, start = 0, count = 0, lastSeen = -Infinity;
    return (measurement, time) => {
        const gesture = measurement?.action;
        if (!gesture) {
            if (time - lastSeen > 300) last = null;
            candidate = null;
            return;
        }
        lastSeen = time;
        if (gesture !== candidate) {
            candidate = gesture;
            count = 1;
            start = time;
        } else if (++count >= 2 && time - start >= 85 && last !== gesture) {
            last = gesture;
            return gesture;
        }
    };
}
