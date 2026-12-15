import * as THREE from 'three';

export function damp(k, dt) {
    return 1 - Math.exp(-k * dt);
}

// Repeatable landscapes and garlands on resize.
export function random(seed) {
    return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
}

export function glowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [stop, alpha] of [[0,1], [.08,.76], [.22,.35], [.48,.10], [1,0]]) {
        gradient.addColorStop(stop, 'rgba(255,255,255,' + alpha + ')');
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(canvas);
}
