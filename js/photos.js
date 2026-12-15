import * as THREE from 'three';
import { CONFIG, STATE } from './config.js';
import { mainGroup, camera } from './scene.js';
import { spiralSlots } from './orbit-layout.js';
import { hangingLayout } from './photo-layout.js';
import { Particle, particleSystem } from './particle.js';
import { glint } from './sky.js';
import { albumPlan } from './local-album.js';
import { winterRoll } from './sample-roll.js';
import { random } from './utils.js';

const frameGeometry = new THREE.BoxGeometry(1.27, 1.27, .03);
const frameMaterial = new THREE.MeshBasicMaterial({color:0xffe1a2});
// A pair of fine cords and one gold pin, shared across all picture frames.
const cordGeometry = new THREE.BufferGeometry();
cordGeometry.setAttribute('position',new THREE.Float32BufferAttribute([
    -.4,0,0, -.345,0,0, 0,.245,0, 0,.29,0, .345,0,0, .4,0,0,
    0,.37,0, -.075,.29,0, 0,.21,0, .075,.29,0
],3));
cordGeometry.setIndex([0,1,2,0,2,3, 3,2,4,3,4,5, 6,7,8,6,8,9]);
const photos = [];
let card, nextIndex = 0, selected = -1, detail, loading;
const focusPoint = new THREE.Vector3();

// Keep one full-size texture, plus small thumbnails for every frame.
async function textureFor(file, maxSide) {
    const src = URL.createObjectURL(file);
    const img = new Image();
    try {
        img.src = src;
        await img.decode();
        const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        return texture;
    } finally {
        img.removeAttribute('src');
        URL.revokeObjectURL(src);
    }
}

export function releaseDetail() {
    loading = null;
    if (!detail) return;
    const material = detail.mesh.children[1].material;
    const large = material.map;
    material.map = detail.thumb;
    large.dispose();
    large.image.width = large.image.height = 0;
    detail = null;
}

async function sharpen(p) {
    releaseDetail();
    const call = loading = {};
    try {
        const big = await textureFor(p.file, 1280);
        if (call !== loading) { big.dispose(); big.image.width = big.image.height = 0; return; }
        detail = p;
        p.mesh.children[1].material.map = big;
    } catch { /* The thumbnail remains available even if the device is low on memory. */ }
}

export function hitPhoto(x,y) {
    let best = -1, score = Infinity;
    for (const [i, p] of photos.entries()) {
        if (!p.mesh.visible || (STATE.mode==='TREE' && p.mesh.scale.x<.36)) continue;
        p.mesh.getWorldPosition(focusPoint);
        const d = focusPoint.applyMatrix4(camera.matrixWorldInverse).z;
        if (d >= 0) continue;
        focusPoint.applyMatrix4(camera.projectionMatrix);
        const dx = Math.abs((focusPoint.x+1)*innerWidth/2 - x);
        const dy = Math.abs((1-focusPoint.y)*innerHeight/2 - y);
        const length = 1.27*p.mesh.scale.x*camera.projectionMatrix.elements[5]*innerHeight/(-4*d);
        const frame = p.mesh.children[0];
        const dist = dx*dx+dy*dy;
        const pad=STATE.mode==='SCATTER' ? 18 : 14;
        if (dx <= Math.max(pad,length*frame.scale.x+3) && dy <= Math.max(pad,length*frame.scale.y+3) && dist < score) {
            best=i; score=dist;
        }
    }
    return best;
}

export function photoCount() {
    return photos.length;
}

export function currentPhoto() {
    return STATE.mode === 'FOCUS' ? selected : -1;
}

export function photoFile(index) {
    return photos[index]?.file;
}

export function thumbnails() {
    return photos.map(p=>p.thumb.image);
}

// Shared frame geometry and material remain in use by the other photographs.
function clearPhotos() {
    releaseDetail();
    for (const p of photos.splice(0)) {
        const i = particleSystem.indexOf(p);
        if (i !== -1) particleSystem.splice(i, 1);
        mainGroup.remove(p.mesh);
        const photo = p.mesh.children[1];
        photo.material.map.dispose();
        photo.material.map.image.width = photo.material.map.image.height = 0;
        photo.geometry.dispose();
        photo.material.dispose();
    }
    nextIndex = 0;
    selected = -1;
}

function addPhoto(texture, isCard = false, file = null) {
    texture.colorSpace = THREE.SRGBColorSpace;
    const aspect = texture.image.width / texture.image.height;
    const width = 1.2 * Math.min(1, aspect);
    const height = 1.2 * Math.min(1, 1 / aspect);
    const frame = new THREE.Mesh(frameGeometry, frameMaterial);
    frame.scale.set(width / 1.2, height / 1.2, 1);
    const photo = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({ map: texture })
    );
    photo.position.z = .026;
    const group = new THREE.Group();
    group.add(frame, photo);
    group.scale.setScalar(isCard ? 0 : 1.17);
    mainGroup.add(group);
    const p = new Particle(group,'PHOTO');
    particleSystem.push(p);
    if (!isCard) {
        p.cord = new THREE.Mesh(cordGeometry,frameMaterial);
        p.cord.position.y = .635 * frame.scale.y;
        p.cord.scale.x = frame.scale.x;
        group.add(p.cord);
        p.file=file;
        p.thumb=texture;
        p.mesh.visible=false;
        photos.push(p);
    }
    return p;
}

function updatePhotoLayout() {
    // A slow connection may let the tree turn before the first batch arrives.
    // Set the starting azimuth just once, never on subsequent animation frames.
    const phase = Math.atan2(camera.position.x,camera.position.z)-mainGroup.rotation.y;
    const {treeHeight,treeRadius} = CONFIG.particles;
    const cells = hangingLayout(photos.length,treeHeight,treeRadius,phase);
    const slots=spiralSlots(photos.length);
    photos.forEach((p, i) => {
        p.slot=slots[i];
        const hook = p.hook = cells[i];
        p.posTree.set(hook.x,hook.y,hook.z);
        p.baseScale = hook.size;
        // First render computes whether this side of the tree is visible.
        p.mesh.visible = false;
    });
    document.body.classList.toggle('has-photos',photos.length>0);
    document.getElementById('scene').setAttribute('aria-label',photos.length ?
        '3D 圣诞树，已挂 ' + photos.length + ' 张照片，拖动旋转，单击照片放大' :
        '3D 圣诞树，点亮树顶星星，或放大圣诞贺卡');
}

// Only expose a batch to hit testing and navigation once all thumbnails are ready.
async function prepareThumbnails(files,remaining) {
    const batch = [];
    for (const file of files) {
        if (batch.length === remaining) break;
        if (!/^image\/(png|jpe?g|webp|avif|gif)$/i.test(file.type)) continue;
        try {
            batch.push({texture:await textureFor(file,256),file});
        } catch {
            // Invalid or unsupported photos are skipped without interrupting the others.
        }
    }
    return batch;
}

function commitPhotos(batch) {
    nextIndex = photos.length;
    for (const {texture,file} of batch) addPhoto(texture,false,file);
    updatePhotoLayout();
}

let albumMode='empty';
export async function setAlbum(action,files,beforeChange) {
    const plan=albumPlan(albumMode,action,photos.length,CONFIG.photos.maxCount);
    if(plan.confirm && !window.confirm('这会收起本次选的照片，手机原图不受影响。继续吗？'))return '';
    if(!plan.limit)return '树上已挂满 36 张照片。';
    if(action==='example') files=await winterRoll();
    const batch=await prepareThumbnails(files,plan.limit);
    if(action!=='empty' && !batch.length)return '没有可显示的照片，请选择 JPG、PNG 或 WebP 图片。';
    beforeChange();
    if(!plan.append)clearPhotos();
    commitPhotos(batch);
    albumMode=action;
    const sample=action==='example',mine=action==='personal';
    document.getElementById('samples').hidden=sample;
    document.getElementById('empty-tree').hidden=action==='empty';
    document.getElementById('upload').textContent=mine?'继续添加 · '+photos.length+'/36':'选我的照片';
    const hint=document.getElementById('album-hint');
    hint.hidden=!sample;
    hint.textContent='冬日样片 · 点右上角相册换成你的照片';
    if(!mine)return '';
    const skipped=files.length-batch.length;
    return '已挂上 '+photos.length+' 张'+(skipped?'，跳过 '+skipped+' 张':'')+' · 刷新后清除';
}

function greeting(index) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 800;
    const ctx = canvas.getContext('2d');
    const color = ['#21224d','#103447','#511a32'][index];
    const gradient = ctx.createLinearGradient(0,0,0,800);
    gradient.addColorStop(0,'#050e22');
    gradient.addColorStop(.73,color);
    gradient.addColorStop(1,'#070c1d');
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,1080,800);
    const rand = random(index+352);
    ctx.fillStyle = '#ffdf94';
    for(let i=0;i<600;i++){
        const x=rand()*1080,y=rand()*800;
        ctx.globalAlpha = Math.min(1,Math.hypot((x-540)/640,(y-400)/370)**2)*rand();
        glint(ctx,x,y,rand()**5*10+2,'#ffe8b8');
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffe6b6';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#fdaa54';
    ctx.shadowBlur = 19;
    glint(ctx,540,182,58,'#ffe4a8');
    ctx.font = '132px Vibes, cursive';
    ctx.fillText(['Merry Christmas','Winter Wishes','Silent Night'][index],540,390);
    ctx.shadowBlur = 0;
    ctx.font = '40px "Songti SC", "Noto Serif CJK SC", serif';
    ctx.fillText(['愿每一份心愿，都在今夜闪闪发光','愿你所遇皆暖，所行皆安','愿岁岁平安，年年有你'][index],540,520);
    ctx.strokeStyle = '#ffdda67f';
    ctx.lineWidth = 2;
    ctx.strokeRect(22,22,1036,756);
    glint(ctx,540,646,12,'#ffe4a8');
    return new THREE.CanvasTexture(canvas);
}

export function nextPhoto(choice) {
    const count = photos.length || 3;
    const index = typeof choice === 'number' ? choice : choice === 'prev' ? selected-1 : nextIndex;
    selected = (index + count) % count;
    nextIndex = (selected+1) % count;
    document.getElementById('photo-number').textContent=(selected+1)+' / '+count;
    if (photos.length) {
        const p=photos[selected];
        sharpen(p);
        return p.mesh;
    }
    const texture = greeting(selected);
    if (!card) card = addPhoto(texture, true);
    else {
        const material = card.mesh.children[1].material;
        material.map.dispose();
        texture.colorSpace = THREE.SRGBColorSpace;
        material.map = texture;
    }
    if (STATE.mode !== 'FOCUS') card.mesh.position.set(0,0,0);
    return card.mesh;
}
