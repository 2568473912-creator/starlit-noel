// Night sky shared by the interactive landscape and postcard.
import { random } from './utils.js';

export function haze(ctx, x, y, rx, ry, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const radial = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    radial.addColorStop(0, color);
    // Keep the same RGB at zero alpha, so the sun and cirrus have no grey rims.
    radial.addColorStop(1, color.startsWith('#') ? color.slice(0,7)+'00' : 'transparent');
    ctx.fillStyle = radial;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
}

export function pine(ctx, x, y, height, fill, snow, rand) {
    const w = height * (.14 + rand() * .11);
    ctx.fillStyle = fill;
    ctx.fillRect(x - w * .045, y - height, .09 * w, height);
    const start = y - height;
    for (let j = 0; j < 25; ++j) {
        const p = (j + 1) / 25;
        for (const sign of [-1, 1]) {
            const reach = w * sign * (.045 + p * (.42 + .55 * rand()));
            const top = start + height * (p * .88 - rand() * .02);
            const rise = height * (.04 + .08 * p);
            ctx.fillStyle = fill;
            ctx.beginPath();
            ctx.moveTo(x, top - rise * .6);
            for (let k = 1; k < 10; k++) {
                const t = k / 9;
                ctx.lineTo(x + reach * t, top + rise * (t * 1.2 - .38 + rand() * .28));
                ctx.lineTo(x + reach * t * .83, top + rise * t);
            }
            ctx.lineTo(x, top + rise);
            ctx.fill();
            ctx.fillStyle = snow;
            if (rand() > .5) {
                ctx.beginPath();
                ctx.moveTo(x, top - rise * .35);
                ctx.lineTo(x + reach, top + rise);
                ctx.lineTo(x + reach * .42, top + rise * .45);
                ctx.fill();
            }
        }
    }
}

export function glint(ctx, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
        ctx.moveTo(0, -r);
        ctx.quadraticCurveTo(.07 * r, -.06 * r, r, 0);
        ctx.lineTo(0, 0);
        ctx.fill();
        ctx.rotate(Math.PI / 2);
    }
    ctx.restore();
}

export function paintSky(canvas, center, w=innerWidth, h=innerHeight, density=Math.min(2, devicePixelRatio, 3000 / w)) {
    canvas.width = w * density;
    canvas.height = h * density;
    const ctx = canvas.getContext('2d');
    ctx.scale(density, density);
    const x0 = center * w;
    const rand = random(1221);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    for (const [offset, value] of [
        [0,'#030817'], [.38,'#0a1939'], [.65,'#152f58'], [.755,'#224877'], [1,'#060c1a']
    ]) grad.addColorStop(offset, value);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    haze(ctx, x0, h * .5, h * .62, h * .68, '#2755a865');
    haze(ctx, x0, h * .746, w * .57, h * .29, '#5e8cc18c');
    for (let i = 0; i < 84; i++) {
        const x = rand() * w, y = h * (.74 - .57 * x / w + (rand() - rand()) * .19);
        haze(ctx, x, y, h * .16, h * .09, '#5c84d505');
    }
    for (let i = 0; i < w * h / 420; i++) {
        const x = rand() * w, y = rand() * h * .8;
        const size = .22 + 1.12 * Math.pow(rand(), 7);
        const warm = rand() < .17;
        ctx.globalAlpha = .15 + .78 * rand();
        ctx.fillStyle = warm ? '#ffd087' : '#c0ddff';
        ctx.beginPath();
        ctx.arc(x, y, size, 0, 2 * Math.PI);
        ctx.fill();
        if (size > 1.17 && rand() > .68) {
            haze(ctx, x, y, 12, 12, warm ? '#ffac3c5c' : '#609dff70');
            glint(ctx, x, y, 2 + rand() * 4, warm ? '#ffe2b8' : '#cdecff');
        }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
}
