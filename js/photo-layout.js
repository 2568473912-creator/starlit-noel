// The postcard uses a flat layout so the whole album fits into one print.
export const PHOTO_LIMIT = 36;
export const PART_SIZE = 8;
export const PARTS = Math.ceil(PHOTO_LIMIT / PART_SIZE);

export function photoLayout(count) {
    if (!Number.isInteger(count) || count < 0 || count > PHOTO_LIMIT) throw RangeError('Photo count');
    if (!count) return [];
    const rows = Math.ceil((Math.sqrt(8 * count + 1) - 1) / 2);
    const size = Math.min(1.55, 1.23 + (8 - rows) * .07);
    const step = Math.min(2.9, 15 / Math.max(1,rows-1));
    const cells = [];
    for (let row = 0; row < rows; row++) {
        const left = count - cells.length;
        const n = Math.max(1, Math.round(left * (row + 1) * 2 / ((rows + row + 1) * (rows - row))));
        const level = rows === 1 ? .5 : row / (rows - 1);
        const y = rows === 1 ? 0 : Math.min(9.35,(rows-1)*2.1) * (1 - 2*level) - .35;
        for (let col = 0; col < n; col++) {
            const side = n===1 ? 0 : col*2/(n-1)-1;
            const x = (col-(n-1)/2) * step;
            cells.push({x, y: y + .36 * side*side, size, row, side, col, columns:n});
        }
    }
    return cells;
}

// Each hook is fixed in tree space. Only the faces turn toward the viewer.
// Stagger adjacent rings, with enough clearance for the garland and baubles.
export function hangingLayout(count, height, radius, phase = 0) {
    const cells = photoLayout(count);
    if (!count) return [];
    const rows = cells.at(-1).row+1;
    const gap = Math.min(3.75, 17.4/Math.max(1,rows-1));
    const size = Math.min(1.82, gap * .563);
    return cells.map(({row,col,columns})=>{
        const y = ((rows-1)/2-row)*gap;
        const r = radius * 1.09 * (0.5-y/height)**1.08 + 1.13;
        const stagger = row === 0 ? 0 : (row%2 ? -.37 : .37);
        const angle = phase + Math.PI*(2*col+stagger)/columns;
        const nx = Math.sin(angle), nz = Math.cos(angle);
        return {x:r*nx, y, z:r*nz, nx, nz, size};
    });
}

// Shrink at the silhouette and hide frames on the far side, including from
// hit-testing. The transition is continuous when the user drags past a branch.
export function facingScale(hook, viewX, viewZ) {
    const t = Math.max(0,Math.min(1,(hook.nx*viewX+hook.nz*viewZ+.04)/.47));
    return t*t*(3-2*t);
}
