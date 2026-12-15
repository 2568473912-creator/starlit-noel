import { PHOTO_LIMIT } from './photo-layout.js';
export const CONFIG = {
    quality: {
        high:   { count: 320, dustCount: 24500, snowCount: 1250, pixelRatio: 3 },
        medium: { count: 225, dustCount: 17700, snowCount: 850,  pixelRatio: 1.6 },
        low:    { count: 160, dustCount: 11800, snowCount: 510,  pixelRatio: 1.45 },
    },
    particles: { treeHeight: 24, treeRadius: 9.0 },
    camera: { minDistance: 23, maxDistance: 105 },
    photos: { maxCount: PHOTO_LIMIT },
    render: {},
    gestures: {
        fistExtensionRatio: 1.43,
        openExtensionRatio: 1.60,
        pinchRatio: 0.36,
        minHandSize: 0.04,
    }
};

export const STATE = {
    mode: 'TREE',
    focusTarget: null,
    hand: { detected: false, x: 0, y: 0 },
    rotation: { x: 0, y: 0 },
    userControllingCamera: false,
    scatter: 0,
    turn: 0,
    theme: 0,
    entry: 1, // 0 = open sky, 1 = the interactive tree
    reduced: false, cinema: 0, wind: 0, touchX: 0, touchY: 0,
    glow:1, wave: -1, cue: 0, rose: 0, beat: 0, rhythm: 0, playing: false
};

export function qualityFor(search) {
    const requested = new URLSearchParams(search).get('quality');
    return Object.hasOwn(CONFIG.quality, requested) ? requested : 'high';
}

// Native phone detail up to 3x. Bound the drawing buffer on large displays.
export function renderRatio(width,height,dpr,tier=CONFIG.render.pixelRatio) {
    return Math.min(dpr,tier,Math.sqrt(4300000/(width*height)),4096/Math.max(width,height));
}

export function applyQuality() {
    const tier = qualityFor(location.search);
    document.documentElement.dataset.quality = tier;
    const { count, dustCount, snowCount, pixelRatio } = CONFIG.quality[tier];
    Object.assign(CONFIG.particles, { count, dustCount, snowCount });
    CONFIG.render.pixelRatio = pixelRatio;
}

export function portrait() {
    return matchMedia('(max-aspect-ratio: 11/10), (max-width: 719px) and (min-height: 551px)').matches;
}
