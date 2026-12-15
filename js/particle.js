// The baubles and the photographs follow the original project's instancing
// model. The more numerous points follow the same transition on the GPU.
import * as THREE from 'three';
import { CONFIG, STATE } from './config.js';
import { camera, mainGroup, viewRevision, gallery, viewer, lens } from './scene.js';
import { projectSlot } from './orbit-layout.js';
import { orbitTrails } from './spiral-trails.js';
import { damp } from './utils.js';
import { facingScale } from './photo-layout.js';

const tmpScale = new THREE.Vector3();
const tmpTarget = new THREE.Vector3();
const invMatrix = new THREE.Matrix4();
const invRotation = new THREE.Quaternion();
const view = new THREE.Vector3();
let renderedView = -1;
const frameSlot={};
let phase=0;
// Convert an on-screen slot to a point attached to the current 3D camera.
// The inverse group transform keeps the card facing the lens after an orbit.
function toCameraSlot(slot) {
    const px=(lens.height*.5)*camera.projectionMatrix.elements[5]/slot.depth;
    tmpTarget.set((slot.x-lens.x)/px,(lens.y-slot.y)/px,-slot.depth);
    tmpTarget.applyMatrix4(camera.matrixWorld).applyMatrix4(invMatrix);
    return px;
}
export const particleSystem = [];
const instancedMeshes = [];
export function registerInstancedMesh(mesh) {
    instancedMeshes.push(mesh);
    return mesh;
}

export function radius(t) {
    const u = 1 - t;
    return CONFIG.particles.treeRadius * Math.pow(u, 1.12) *
        (1 + .07 * Math.sin(6.25 * Math.PI * 2 * u - .5)) + .06;
}

export class Particle {
    constructor(mesh, type, instanced = null) {
        this.mesh = mesh;
        this.type = type;
        this.instanced = instanced;
        this.posTree = new THREE.Vector3();
        this.posScatter = new THREE.Vector3();
        this.baseScale = mesh.scale.x;
        this.randomizeScatterPosition(9, 14);
    }
    randomizeScatterPosition(minR, spread) {
        const r = minR + Math.random() * spread;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        this.posScatter.set(
            r * Math.sin(phi) * Math.cos(theta),
            r * Math.cos(phi) * .72,
            r * Math.sin(phi) * Math.sin(theta)
        );
    }
    update(dt, mode, focusTargetMesh) {
        const isFocused = mode === 'FOCUS' && this.mesh === focusTargetMesh;
        let scale = this.baseScale;
        if (isFocused) {
            const px=toCameraSlot(viewer);
            const frame=this.mesh.children[0];
            scale=.976*Math.min(viewer.width/frame.scale.x,viewer.height/frame.scale.y)/(1.27*px);
            this.mesh.position.lerp(tmpTarget, renderedView===viewRevision && !STATE.reduced ? damp(16,dt) : 1);
        } else if (this.slot && mode==='SCATTER') {
            projectSlot(this.slot,gallery,phase,frameSlot);
            const px=toCameraSlot(frameSlot);
            scale=frameSlot.size/(1.27*px);
            const settle=STATE.reduced || renderedView!==viewRevision || STATE.scatter>.94;
            this.mesh.position.lerp(tmpTarget,settle ? 1 : damp(8,dt));
            if (settle) this.mesh.scale.setScalar(scale);
        } else {
            // Hidden frames stay with their branches. From the spiral, travel
            // straight back to each hook instead of bouncing through random dust.
            if(this.hook) tmpTarget.copy(this.posTree);
            else tmpTarget.lerpVectors(this.posTree, this.posScatter, STATE.scatter);
            if (!STATE.reduced && this.type === 'PHOTO' && (mode!=='TREE' || STATE.scatter > .005)) this.mesh.position.lerp(tmpTarget, damp(9, dt));
            else this.mesh.position.copy(tmpTarget);
            if (this.hook && STATE.scatter < 1) {
                const front = facingScale(this.hook, view.x, view.z);
                scale *= front;
            }
            if (mode === 'FOCUS') scale *= this.hook ? .008 : .25;
            if (mode === 'SCATTER' && this.type !== 'PHOTO') scale *= .42;
            if(mode==='TREE' && STATE.entry<1) {
                const t=(this.posTree.y+12)/24;
                const g=Math.min(1,Math.max(0,(STATE.entry-.22-t*.42)*6));
                scale*=g*g*(3-2*g);
            }
        }
        if (this.type === 'PHOTO') this.mesh.quaternion.copy(invRotation).multiply(camera.quaternion);
        if (STATE.reduced || (isFocused && renderedView !== viewRevision) || (this.hook && mode==='TREE' && STATE.scatter <= .005)) {
            this.mesh.scale.setScalar(scale);
        } else this.mesh.scale.lerp(tmpScale.setScalar(scale), damp(isFocused ? 13 : 8, dt));
        if (this.hook) {
            this.mesh.visible = isFocused || this.mesh.scale.x > .055;
            this.cord.visible = mode==='TREE' && STATE.scatter < .045;
        }
        if (this.instanced) {
            this.mesh.updateMatrix();
            this.instanced.mesh.setMatrixAt(this.instanced.index, this.mesh.matrix);
        }
    }
}

export function updateParticles(dt, mode, focusTarget) {
    invMatrix.copy(mainGroup.matrixWorld).invert();
    invRotation.copy(mainGroup.quaternion).invert();
    view.copy(camera.position).applyMatrix4(invMatrix);
    view.y = 0;
    view.normalize();
    phase=-Math.atan2(view.x,view.z);
    let count=0;
    for (const p of particleSystem) {
        if(p.slot)count++;
        p.update(dt, mode, focusTarget);
    }
    orbitTrails(gallery,phase,count,mode==='SCATTER',STATE.scatter);
    renderedView = viewRevision;
    for (const m of instancedMeshes) m.instanceMatrix.needsUpdate = true;
}
