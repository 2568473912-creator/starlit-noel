import * as THREE from 'three';
import { CONFIG, STATE } from './config.js';
import { scene, clock } from './scene.js';
import { glowTexture } from './utils.js';

const AREA = { x: 100, y: 60, z: 60 };
const systems = [];

export function createSnow() {
    const texture = glowTexture();
    for (const [amount, size, opacity] of [[.82, .32, .93],[.16, .69, .61],[.02, 2.15, .23]]) {
        const count = Math.floor(CONFIG.particles.snowCount * amount);
        const positions = new Float32Array(count * 3);
        const fallSpeeds = new Float32Array(count);
        const swayAmounts = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = THREE.MathUtils.randFloatSpread(AREA.x);
            positions[i * 3 + 1] = THREE.MathUtils.randFloatSpread(AREA.y);
            positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(AREA.z);
            fallSpeeds[i] = .48 + Math.random() * 1.78;
            swayAmounts[i] = .17 + Math.random() * .63;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const material = new THREE.PointsMaterial({
            color: 0xe2f4ff, map: texture, size, opacity, transparent: true,
            blending: THREE.AdditiveBlending, depthWrite: false
        });
        const system = new THREE.Points(geometry, material);
        system.frustumCulled = false;
        scene.add(system);
        systems.push({geometry, positions, fallSpeeds, swayAmounts, count});
    }
}
export function updateSnow(dt) {
    if (STATE.reduced) return;
    for (const {geometry, positions, fallSpeeds, swayAmounts, count} of systems) {
        for (let i = 0; i < count; i++) {
            positions[i * 3 + 1] -= fallSpeeds[i] * dt;
            positions[i * 3] += (Math.sin(clock.elapsedTime * .87 + i) + STATE.wind*8) * swayAmounts[i] * dt;
            if (Math.abs(positions[i*3])>AREA.x*.5) positions[i*3]*=-.993;
            if (positions[i * 3 + 1] < -30) {
                positions[i * 3] = THREE.MathUtils.randFloatSpread(AREA.x);
                positions[i * 3 + 1] = 30;
                positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(AREA.z);
            }
        }
        geometry.attributes.position.needsUpdate = true;
    }
}
