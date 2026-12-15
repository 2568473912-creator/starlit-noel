import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CONFIG, STATE, portrait, renderRatio } from './config.js';
import { paintLayers } from './landscape.js';
import { orbitFit, viewerFit } from './orbit-layout.js';
import { fitView } from './view-fit.js';

export let scene, camera, renderer, controls, mainGroup;
export let viewRevision = 0;
export let gallery, viewer;
let paintedSize;
export const lens={x:0,y:0,width:0,height:0,zoom:1};
export const clock = new THREE.Clock();
let previousFit = 0;
let previousLayout = '';

export function initScene() {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, 1, 0.2, 160);
    camera.position.set(0, 1, 50);
    renderer = new THREE.WebGLRenderer({
        canvas: document.getElementById('scene'), antialias: true, alpha: true, powerPreference: 'high-performance'
    });
    mainGroup = new THREE.Group();
    scene.add(mainGroup);
    setupControls();
    onResize();
    let frame;
    function resize() {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(onResize);
    }
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', ()=>{
        if (Math.abs(window.visualViewport.scale - 1) < .01) resize();
    });
    if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(resize);
        for (const id of ['welcome','activation','gestures']) observer.observe(document.getElementById(id));
    }
}

function setupControls() {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.085;
    controls.enablePan = false;
    controls.minDistance = CONFIG.camera.minDistance;
    controls.maxDistance = CONFIG.camera.maxDistance;
    controls.minPolarAngle = Math.PI * .34;
    controls.maxPolarAngle = Math.PI * .66;
    controls.target.set(0, 0, 0);
    controls.addEventListener('start', () => { STATE.userControllingCamera = true; });
    controls.addEventListener('end', () => { STATE.userControllingCamera = false; });
    controls.update();
}

export function centerX() {
    return portrait() ? .5 : .568;
}

export function onResize() {
    if (innerWidth <= 0 || innerHeight <= 0) return;
    const width=innerWidth, height=innerHeight;
    const narrow = portrait();
    const rect=id=>document.getElementById(id).getBoundingClientRect();
    const heading=rect('christmas-time').bottom, actions=rect('activation').top, tray=rect('gestures').top;
    const header=document.querySelector('header').getBoundingClientRect(),cameraOpen=!document.getElementById('preview').hidden;
    const padding=rect('safe-measure');
    const key=[width,height,narrow,heading,actions,tray,header.bottom,padding.bottom,padding.left,cameraOpen].join('/');
    if (previousLayout===key) return;
    previousLayout=key;
    // Reproject instantly for physical viewport changes only. Opening the
    // viewer moves its toolbar but should not teleport a photograph.
    if(width!==lens.width || height!==lens.height) viewRevision++;
    const layout=fitView({width,height,narrow,heading,actions,tray});
    const {distance:fit,cy}=layout;
    const controlsY=padding.bottom-(narrow ? (height<=620 ? 87 : 97) : 43);
    const headerBottom=header.bottom+(cameraOpen && narrow ? Math.min(112,height*.115) : 0);
    const side=Math.max(padding.left,width-padding.right);
    viewer=viewerFit(width,height,headerBottom,controlsY,narrow?side:Math.max(side+91,width*.188));
    gallery=orbitFit(width,height,narrow,Math.max(heading,headerBottom),actions,tray,headerBottom,side);
    // Keep the lens fixed during the opening animation, even when the two
    // mobile toolbars merge. Slot coordinates use that very same lens.
    const inPlace=STATE.mode==='FOCUS' && width===lens.width && height===lens.height;
    lens.x=width*centerX();lens.y=inPlace ? lens.y : cy;lens.width=width;lens.height=height;
    const style=document.documentElement.style;
    style.setProperty('--controls-y',controlsY+'px');
    if (narrow) {
        style.setProperty('--palette-y',layout.paletteY+'px');
        style.setProperty('--preview-y',layout.previewY+'px');
    }
    if(!inPlace) {
        controls.maxDistance=Math.max(CONFIG.camera.maxDistance,fit*1.15);
        camera.position.multiplyScalar(fit / (previousFit || camera.position.length()));
        previousFit = fit;
    }
    camera.setViewOffset(width,height,width*(.5-centerX()),height*.5-lens.y,width,height);
    camera.updateProjectionMatrix();
    const canvasSize=width+'x'+height+'@'+devicePixelRatio;
    if (paintedSize!==canvasSize) {
        renderer.setDrawingBufferSize(width,height,renderRatio(width,height,window.devicePixelRatio));
        paintLayers(centerX());
        paintedSize=canvasSize;
    }
}

export function resetView() {
    // Flush any remaining orbit inertia before centering the full tree.
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
    camera.position.set(0, .02, 1).setLength(previousFit);
    STATE.turn=0;
    controls.update();
    viewRevision++;
}
