import { STATE } from './config.js';
import { createHandLandmarker } from './landmarker.js';
import { classify, stabilizer } from './recognize.js';

const video = document.querySelector('#webcam');
const preview = document.querySelector('#preview');
const button = document.querySelector('#camera');
const indicator = document.querySelector('#tracking');
const canvas = document.querySelector('#skeleton');
const ctx = canvas.getContext('2d');
const labels = { TREE:'握拳 · 聚合', SCATTER:'张掌 · 散开', FOCUS:'捏合 · 照片' };
const chains = [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]];

let session = null;
function drawJoints(lm) {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    if (!lm) return;
    ctx.strokeStyle = '#ffe2a6';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (const chain of chains) {
        chain.forEach((i,k) => {
            const x = lm[i].x*canvas.width, y = lm[i].y*canvas.height;
            if (!k) ctx.moveTo(x,y);
            else ctx.lineTo(x,y);
        });
    }
    ctx.stroke();
    ctx.fillStyle = '#fff9e5';
    for (const {x,y} of lm) {
        ctx.beginPath();
        ctx.arc(x*canvas.width,y*canvas.height,6,0,Math.PI*2);
        ctx.fill();
    }
}

function updateStatus(text, detected = false) {
    if (indicator.textContent !== text) indicator.textContent = text;
    indicator.classList.toggle('tracked',detected);
}

function stop() {
    const old = session;
    if (!old) return;
    session = null;
    cancelAnimationFrame(old.frame);
    old.stream?.getTracks().forEach(t => t.stop());
    video.srcObject = null;
    preview.hidden = true;
    drawJoints();
    STATE.hand.detected = false;
    button.querySelector('span').textContent = '开启手势互动';
    button.title = '开启手势互动';
    button.setAttribute('aria-label',button.title);
    button.setAttribute('aria-pressed','false');
    old.detector?.close();
}

function recognize(active, perform, notify) {
    let previousTime = -1, previousTS = -Infinity;
    let failures = 0;
    const stable = stabilizer();
    function predict(time) {
        if (active !== session) return;
        active.frame = requestAnimationFrame(predict);
        if (video.readyState < 2 || video.currentTime === previousTime || time - previousTS < 46) return;
        previousTime = video.currentTime;
        previousTS = time;
        let lm;
        try {
            lm = active.detector.detectForVideo(video,time).landmarks[0];
            failures = 0;
        } catch (error) {
            if (++failures === 10) {
                stop();
                notify('手势识别中断，请重新开启摄像头。');
            }
            return;
        }

        const measurement = classify(lm,video.videoWidth/video.videoHeight);
        const gesture = stable(measurement, time);
        const hand = STATE.hand;
        if (!preview.classList.contains('minimized')) drawJoints(lm);
        if (!measurement) {
            hand.detected = false;
            updateStatus('请举起一只手');
            return;
        }
        hand.x += (measurement.x-hand.x) * (hand.detected ? .48 : 1);
        hand.y = measurement.y;
        hand.detected = true;
        if (gesture) perform(gesture);
        updateStatus(labels[measurement.action] || '已识别手掌', true);
    }
    active.frame = requestAnimationFrame(predict);
}

function cameraMessage(e) {
    switch (e.name) {
        case 'NotAllowedError':
        case 'SecurityError': return '摄像头权限未开启。请在浏览器的网站设置中允许访问摄像头，然后重试。';
        case 'OverconstrainedError':
        case 'NotFoundError': return '未找到摄像头。请连接摄像头后重试，或点击下方手势按钮体验。';
        case 'NotReadableError':
        case 'AbortError': return '无法读取摄像头，请关闭占用它的其他应用后重试。';
        default: return '摄像头无法启动。请使用新版 Chrome 或 Edge，在本机服务页面重试。';
    }
}

async function start(perform,notify) {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        notify('此页面无法使用摄像头。请用 Chrome 或 Edge 打开本机 localhost 页面或 HTTPS 链接。');
        return;
    }
    const active = {};
    session = active;
    const label = button.querySelector('span');
    label.textContent = '取消开启';
    button.title = label.textContent;
    button.setAttribute('aria-label',button.title);
    button.setAttribute('aria-pressed','true');
    let modelStage = false;
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            audio:false,
            video:{facingMode:'user', width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}}
        });
        if (session !== active) {
            stream.getTracks().forEach(t=>t.stop());
            return;
        }
        active.stream = stream;
        stream.getVideoTracks()[0].addEventListener('ended',()=>{
            if (active !== session) return;
            stop();
            notify('摄像头连接已断开，请重新开启。');
        },{once:true});
        video.srcObject = stream;
        await video.play();
        if (session !== active) return;
        preview.hidden = false;
        document.getElementById('monitor').style.aspectRatio = video.videoWidth / video.videoHeight;
        updateStatus('正在加载手势模型…');
        modelStage = true;
        const detector = await createHandLandmarker();
        if (session !== active) {
            detector.close();
            return;
        }
        active.detector = detector;
        label.textContent = '关闭手势互动';
        button.title = label.textContent;
        button.setAttribute('aria-label',button.title);
        updateStatus('请举起一只手');
        recognize(active,perform,notify);
    } catch (err) {
        if (session !== active) return;
        stop();
        notify(modelStage ? '本地识别模型启动失败，请用新版 Chrome 或 Edge 打开。' : cameraMessage(err));
        console.warn('[camera]',err);
    }
}

export function initGestures(perform,notify) {
    button.addEventListener('click',()=>{
        notify('');
        if (session) stop();
        else start(perform,notify);
    });
    const hide = document.getElementById('hide-video');
    hide.addEventListener('click',()=>{
        const minimized = preview.classList.toggle('minimized');
        hide.title = minimized ? '显示取景画面' : '隐藏取景画面';
        hide.setAttribute('aria-label',hide.title);
    });
    window.addEventListener('pagehide', stop);
}
