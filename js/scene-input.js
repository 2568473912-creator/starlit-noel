import { doubleTapMs } from './holiday.js';

// Only a single tap on a frame needs to wait. Capture the index now, before the
// tree moves. The next press cancels it even when held across the deadline.
export function bindSceneInput(scene, {
    effects, focused, open, swipe, hitPhoto,
    setTimer = setTimeout, clearTimer = clearTimeout
}) {
    const doc = scene.ownerDocument;
    const win = doc.defaultView;
    let press, pending;
    function cancelPhoto() {
        if (pending !== undefined) clearTimer(pending);
        pending = undefined;
    }
    function reset() {
        cancelPhoto();
        press = null;
        effects.reset();
    }
    function moved(e) {
        return Math.hypot(e.clientX-press.clientX,e.clientY-press.clientY) > 7;
    }
    doc.addEventListener('pointerdown', e=>{
        if (e.target !== scene) reset();
    }, true);
    doc.addEventListener('keydown', reset, true);
    doc.addEventListener('visibilitychange', reset);
    for (const event of ['blur','resize','pagehide','hashchange']) win.addEventListener(event, reset);
    scene.addEventListener('wheel', reset, {passive:true});
    scene.addEventListener('pointerdown', e=>{
        if (!e.isPrimary || e.button !== 0) return reset();
        cancelPhoto();
        press = e;
    });
    scene.addEventListener('pointercancel', reset);
    scene.addEventListener('pointermove', e=>{
        if (press && !focused() && moved(e)) reset();
    });
    scene.addEventListener('pointerup', e=>{
        if (!press || press.pointerId !== e.pointerId) return reset();
        const start = press;
        if (!focused() && (moved(e) || e.timeStamp-start.timeStamp >= 500)) return reset();
        press = null;
        if (focused()) {
            const dx = e.clientX-start.clientX, dy = e.clientY-start.clientY;
            if (Math.abs(dx)>32 && Math.abs(dx)>Math.abs(dy)*1.3) swipe(dx>0 ? 'prev' : undefined);
            return;
        }
        if (effects.touchStar(start,e) || effects.touchSky(start,e)) return;
        const index = hitPhoto(e.clientX,e.clientY);
        if (index < 0) return;
        pending = setTimer(()=>{
            pending = undefined;
            effects.reset();
            if (!focused() && !doc.hidden && !doc.querySelector('dialog[open]')) open(index);
        }, doubleTapMs);
    });

    // Some mobile webviews synthesize a smart zoom after pointerup. There are
    // no click actions on the canvas. Never cancel a button, form or pinch here.
    scene.addEventListener('touchend', e=>{
        if (e.cancelable && !e.touches.length && e.changedTouches.length === 1) e.preventDefault();
    }, {passive:false});
    doc.addEventListener('dblclick', e=>{
        if (!e.target.closest('input, textarea, [contenteditable]')) e.preventDefault();
    }, true);
    return reset;
}
