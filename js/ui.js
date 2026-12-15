import { STATE } from './config.js';
import { changeTheme } from './tree.js';
import { setAlbum, hitPhoto, nextPhoto, releaseDetail, photoCount, currentPhoto } from './photos.js';
import { setMusic } from './music.js';
import { createEffectSound } from './effect-sound.js';
import { initGestures } from './gestures.js';
import { bindDaylight } from './daylight.js';
import { lightLandscape } from './landscape.js';
import { startIntro, bindAtmosphere, skipIntro } from './winter-motion.js';
import { resetView, controls, onResize } from './scene.js';
import { createShow } from './show.js';
import { initHoliday, slideTime } from './holiday.js';
import { initWish } from './wish.js';
import { initPostcard } from './postcard.js';
import { bindSceneInput } from './scene-input.js';

const el = id => document.getElementById(id);
const actions = document.querySelectorAll('[data-action]');
let toastTimer, show, effects, progress, resetInput;
function notify(message) {
    clearTimeout(toastTimer);
    el('notice').textContent = message;
    el('notice').hidden = !message;
    if (message) toastTimer = setTimeout(()=>{el('notice').hidden = true;}, 4800);
}

function perform(mode,choice,auto=false) {
    if (!auto && document.querySelector('dialog[open]')) return;
    resetInput?.();
    skipIntro();
    if (mode !== 'FOCUS') show?.stop();
    if (mode !== 'TREE') effects?.clear();
    if (mode === 'TURN') {
        if (STATE.mode === 'FOCUS') perform('TREE');
        STATE.turn += Math.PI*.84;
        return;
    }
    if (mode!=='FOCUS') releaseDetail();
    STATE.focusTarget = mode === 'FOCUS' ? nextPhoto(choice) : null;
    controls.enableRotate = mode!=='FOCUS';
    controls.enableZoom = mode==='TREE';
    STATE.mode = mode;
    document.body.classList.toggle('focus',mode==='FOCUS');
    document.body.classList.toggle('cloud',mode==='SCATTER');
    el('photo-controls').hidden = mode !== 'FOCUS';
    onResize();
    if (mode==='FOCUS' && !auto) show?.manual();
    refreshProgress();
    for (const b of actions) {
        if (b.dataset.action !== 'TURN') b.setAttribute('aria-pressed', b.dataset.action === mode);
    }
}

function refreshProgress() {
    progress?.cancel();
    if (document.body.classList.contains('playing') && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        progress = el('show').querySelector('i').animate?.(
            [{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:slideTime,fill:'forwards'});
}

function setShowState(state) {
    const active=state==='playing';
    const text=active ? '暂停放映' : state==='paused' ? '继续放映' : '回忆放映';
    const button=el('show');
    document.body.classList.toggle('playing',active);
    button.title=text;
    button.setAttribute('aria-label',text);
    button.querySelector('span').textContent=text;
    el('show-icon').setAttribute('d',active ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M6 4 20 12 6 20Z');
    refreshProgress();
}

export function initUI() {
    const sound = createEffectSound({unavailable:()=>notify('浏览器暂时无法播放音效，请再点一次试试。')});
    const soundSwitch = el('sound-effects');
    function updateSoundSwitch() {
        soundSwitch.setAttribute('aria-checked',sound.enabled);
        soundSwitch.querySelector('span').textContent=sound.enabled ? '开' : '关';
    }
    soundSwitch.onclick=()=>{
        sound.setEnabled(!sound.enabled);
        updateSoundSwitch();
        if (sound.enabled) sound.star('again');
    };
    updateSoundSwitch();
    effects=initWish(sound);
    bindDaylight(lightLandscape);
    bindAtmosphere();
    const resizeInputs=new MutationObserver(onResize);
    resizeInputs.observe(el('camera'),{attributes:true,attributeFilter:['aria-pressed']});
    resizeInputs.observe(el('preview'),{attributes:true,attributeFilter:['hidden']});
    initGestures(mode=>perform(mode),notify);
    for (const b of actions) b.onclick=()=>{
        if (b.dataset.action === 'TREE') resetView();
        perform(b.dataset.action);
    };
    el('return').onclick=()=>perform('TREE');
    el('next').onclick=()=>perform('FOCUS');
    el('prev').onclick=()=>perform('FOCUS','prev');
    resetInput=bindSceneInput(el('scene'), {
        effects, hitPhoto, focused:()=>STATE.mode==='FOCUS',
        open:index=>perform('FOCUS',index), swipe:direction=>perform('FOCUS',direction)
    });
    const themes = document.querySelectorAll('#themes button');
    themes.forEach((b,i) => b.onclick=()=>{
        themes.forEach(other=>other.setAttribute('aria-pressed',other === b));
        changeTheme(i);
    });
    const input = el('file-input');
    el('upload').onclick=()=>{show.pause();input.click();};
    async function loadAlbum(action,files=[]) {
        if(el('upload').disabled)return;
        const buttons=[el('upload'),el('samples'),el('empty-tree')];
        for (const b of buttons)b.disabled=true;
        try {
            const msg=await setAlbum(action,files,()=>{
                resetInput();
                if(STATE.mode==='FOCUS')perform('TREE',undefined,true);
            });
            if(msg)notify(msg);
        } catch {
            el('album-hint').hidden=true;
            notify('照片加载失败，请尝试较小的 JPG 图片。');
        } finally {
            for(const b of buttons)b.disabled=false;
        }
    }
    input.onchange=()=>{
        const files=Array.from(input.files||[]);
        input.value='';
        if(files.length)loadAlbum('personal',files);
    };
    el('samples').onclick=()=>loadAlbum('example');
    el('empty-tree').onclick=()=>loadAlbum('empty');
    let musicEnabled = false, muted=false, musicRevision=0;
    const music = el('music');
    async function playMusic(on) {
        const call=++musicRevision;
        musicEnabled = on;
        const enabled = await setMusic(musicEnabled);
        if (call!==musicRevision) return;
        if (musicEnabled && !enabled) notify('浏览器无法播放音乐。');
        musicEnabled = enabled;
        music.setAttribute('aria-pressed',enabled);
        music.title = enabled ? '暂停音乐' : '播放音乐';
        music.setAttribute('aria-label',music.title);
    }
    music.onclick = ()=>{
        show.relinquishMusic();
        muted=musicEnabled;
        playMusic(!musicEnabled);
    };
    show=createShow({
        size:()=>photoCount()||3,
        current:currentPhoto,
        open:index=>perform('FOCUS',index,true),
        finish:()=>perform('TREE'),
        change:setShowState,
        music:{auto:()=>!muted && !musicEnabled, play:playMusic}
    });
    const busy=()=>el('upload').disabled;
    el('show').onclick=()=>{
        if (!show.active && busy()) return notify('照片还在加载，挂好后即可放映。');
        show.toggle();
    };
    const pause=()=>{show.pause();effects.clear();};
    initPostcard({pause,notify});
    initHoliday(effects,()=>STATE.entry===1 && STATE.mode==='TREE' && STATE.scatter<.05 && !document.querySelector('dialog[open]'),notify);
    document.addEventListener('visibilitychange',()=>{ if (document.hidden) show.pause(); });
    window.addEventListener('pagehide',()=>show.stop());
    const full = el('full');
    if (!document.fullscreenEnabled) full.hidden = true;
    full.onclick = async()=>{
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
        } catch { notify('当前浏览器不支持全屏。'); }
    };
    const normal = el('full-icon').getAttribute('d');
    document.addEventListener('fullscreenchange',()=>{
        full.title = document.fullscreenElement ? '退出全屏' : '全屏';
        full.setAttribute('aria-label', full.title);
        el('full-icon').setAttribute('d', document.fullscreenElement ?
            'M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5' : normal);
    });
    const guide = el('guide');
    function openGuide(quick) {
        pause();
        guide.classList.toggle('quick-time',quick);
        el('guide-title').textContent=quick?'雪山时光':'圣诞树玩法';
        el('dismiss').setAttribute('aria-label',quick?'关闭时段选择':'关闭指南');
        guide.showModal();
        guide.scrollTop=0;
    }
    el('sky-picker').onclick=()=>openGuide(true);
    el('help').onclick=()=>openGuide(false);
    el('dismiss').onclick=()=>guide.close();
    el('replay-entry').onclick=()=>{
        guide.close();
        perform('TREE');
        resetView();
        if(STATE.reduced)notify('已开启减少动态效果，保留静态树景。');
        else startIntro();
    };
    const night=el('night');
    night.onclick=()=>{
        const on=document.body.classList.toggle('polar');
        night.setAttribute('aria-pressed',on);
        night.querySelector('span').textContent=on?'关闭极光':'点亮极光';
        guide.close();
    };
    guide.onclick = e => {
        const rect = guide.getBoundingClientRect();
        if (e.target === guide && (e.clientX < rect.left || e.clientX > rect.right ||
            e.clientY < rect.top || e.clientY > rect.bottom)) guide.close();
    };
    window.addEventListener('keydown',e=>{
        if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || e.repeat) return;
        switch (e.key.toLowerCase()) {
            case 'arrowright': if (STATE.mode==='FOCUS') perform('FOCUS');break;
            case 'arrowleft': if (STATE.mode==='FOCUS') perform('FOCUS','prev');break;
            case 'escape':
            case 't': perform('TREE');break;
            case 's': perform('SCATTER');break;
            case 'f': perform('FOCUS');break;
            case 'r': resetView();break;

        }
    });
    loadAlbum('example');
    return effects.accent;
}
