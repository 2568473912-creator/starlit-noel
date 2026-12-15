// Branched sprays of pine needles. Each whorl has a different phase and
// its own droop. Draw all triangles in one call, with depth occlusion.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { random } from './utils.js';
import { radius } from './particle.js';

export function foliage() {
    const rand = random(2408);
    const positions = [], tone = [];
    const h = CONFIG.particles.treeHeight;
    function triangle(a,b,c,shade) {
        positions.push(...a,...b,...c);
        tone.push(shade*.55,shade*.72,shade*1.27);
    }
    const rings = 28;
    for(let l = 0; l < rings; l++) {
        const t = (l + .42) / rings;
        const n = Math.floor((1 - t) * 21 + 8);
        const phase = rand() * 6;
        for(let j = 0; j < n; j++) {
            const y = (t - .5) * h + rand() * .58;
            const a = phase + (j + rand() * .38) * 2 * Math.PI / n;
            const co = Math.cos(a), si = Math.sin(a);
            const length = radius(t) * (.85 + rand() * .22);
            const reach = Math.min(.24 + length * .15, 1.1);
            const strength = (.56 + rand() * .44) * (l % 4 === 0 ? .87 : 1);
            const point = (u,v,up) => [
                co*u*length - si*v*reach, y + up*reach + (1-u) ** 2 * 2.75 * (1-t) - .6*u * reach,
                si*u*length + co*v*reach
            ];
            const root = point(0,0,0);
            triangle(root, point(.8,-.87,0), point(.9,.83,0), .12);
            const sprays = 10 + Math.floor(8 * (1-t));
            for (let k=0;k<sprays;k++) {
                const u = .36 + k / sprays * .63;
                const alt = k%2 ? 1 : -1;
                const lift = rand() * .74 - .26;
                const width = (.19 + (1-u)*1.6) * alt;
                const start = point(u-.14,0,0);
                const end = point(u+.024,width,lift);
                const val = (.15 + rand()*.28) * strength;
                triangle(start,point(u-.08,width*.6,lift-.16),end,val);
                triangle(start,point(u+.015,width*.6,lift+.12),end,val*.85);
                const steps = CONFIG.particles.count > 220 ? 12 : 7;
                for (let m=0;m<steps;m++) {
                    const f = rand();
                    const side = m%2 ? 1 : -1;
                    const mid = point(u-.14+.16*f, width*f, lift*f);
                    const edge = point(u-.02+.11*f, width*f+(.25*side+rand()*.18), lift*f+rand()*.47);
                    const across = point(u-.14+.16*f, width*f+side*.095, lift*f-.075);
                    triangle(mid,across,edge, val * (.55 + rand()**3*2.1));
                }
            }
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('tone',new THREE.Float32BufferAttribute(tone,1));
    return new THREE.Mesh(geo,new THREE.ShaderMaterial({
        uniforms: {leaf:{value:new THREE.Color()}, fraction:{value:1}},
        vertexShader:`
          attribute float tone;
          varying float vShade;
          uniform float fraction;
          void main(){
            vShade = tone;
            vec3 p = position;
            p.xz *= fraction;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
          }
        `,
        fragmentShader:`
          varying float vShade;
          uniform vec3 leaf;
          uniform float fraction;
          void main(){
            gl_FragColor = vec4((.045 + vShade * .66)*leaf + vec3(.005,.014,.032),fraction);
          }
        `,
        side:THREE.DoubleSide,transparent:true,forceSinglePass:true
    }));
}
