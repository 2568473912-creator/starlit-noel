import { initUI } from "./ui.js";
import { STATE, applyQuality } from './config.js';
import { initScene, scene, camera, renderer, controls, mainGroup, clock } from './scene.js';
import { createTree, createDust, updateTree } from './tree.js';
import { createSnow, updateSnow } from './snow.js';
import { updateParticles } from './particle.js';
import { damp } from './utils.js';
import { moveLayers } from './landscape.js';
import { updateLight } from './winter-motion.js';

let accent;
function boot() {
    applyQuality();
    initScene();
    createTree();
    createDust();
    createSnow();
    accent=initUI();
    animate();
}

const postcard = document.getElementById('card-panel');
function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), .22);
    if (postcard.open || document.hidden) return;
    updateLight(dt,accent);
    STATE.scatter += ((STATE.mode === 'TREE' ? 0 : 1) - STATE.scatter) * (STATE.reduced ? 1 : damp(5.7,dt));
    updateRotation(dt);
    if (STATE.mode !== 'FOCUS') controls.update();
    const zoom=1+.088*STATE.cinema;
    if(Math.abs(camera.zoom-zoom)>.00025){
        camera.zoom=zoom;
        camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld(true);
    moveLayers(dt,camera,clock.elapsedTime);
    mainGroup.updateMatrixWorld(true);
    updateParticles(dt, STATE.mode, STATE.focusTarget);
    updateSnow(dt);
    updateTree(dt);
    renderer.render(scene,camera);
}

function updateRotation(dt) {
    if (!STATE.userControllingCamera && STATE.mode !== 'FOCUS') {
        if (STATE.hand.detected) {
            const x = STATE.hand.x;
            STATE.rotation.y += Math.sign(x) * Math.max(0, Math.abs(x) - .14) * 3.6 * dt;
        } else if (!STATE.reduced) {
            STATE.rotation.y += (STATE.mode === 'TREE' ? .115 : .065) * dt;
        }
    }
    const turn = STATE.turn * (STATE.reduced ? 1 : damp(3.2, dt));
    STATE.turn -= turn;
    STATE.rotation.y += turn;
    mainGroup.rotation.y = STATE.rotation.y;
}
try {
    boot();
} catch (e) {
    const toast = document.getElementById('notice');
    toast.hidden = false;
    toast.textContent = '无法启动 3D 场景。请使用支持 WebGL 的浏览器，并开启硬件加速。';
    console.error(e);
}
