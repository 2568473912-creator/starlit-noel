// Scene boundaries are Beijing wall time and deliberately independent of the
// device's time zone. The Christmas calendar is separate from preview mode.
export const scenes={
    dawn: {title:'晨曦',from:330,sky:['#202e62','#796f9e','#ffb79d','#ffe299','#ffd2ad'],
        sun:[.159,.428,'#fff1c4','#ffbe88'], cloud:'#ffe6ce', ice:'#ffe7c9', shade:'#695e9e', rock:'#b98cb1', mist:'#fec09e',
        pines:['#896f92','#594f7b','#26365d'],lake:['#fac8a9','#9a89b3','#464c88'],snow:'#ffe4df', glow:.91},
    day: {title:'晴雪',from:480,sky:['#113970','#2866a0','#77bfe7','#e1f5fc','#cce5fa'],
        sun:[.164,.315,'#ffffe5','#fff1bb'], cloud:'#f3fbff', ice:'#fbfdff', shade:'#4283b8', rock:'#91c9f2', mist:'#bddff6',
        pines:['#5f95b6','#32618b','#164561'],lake:['#caeafe','#68a8d6','#195585'],snow:'#ebfbff', glow:.84},
    dusk: {title:'落日',from:990,sky:['#261739','#78476f','#f78267','#ffd184','#fea573'],
        sun:[.18,.414,'#fff3b2','#ff8142'], cloud:'#ffb388', ice:'#ffd186', shade:'#6d3e67', rock:'#e59374', mist:'#ff9078',
        pines:['#834863','#4f2a55','#301d43'],lake:['#ffc280','#b85f74','#563966'],snow:'#ffbea3', glow:.94},
    blue: {title:'蓝调',from:1110,sky:['#070d39','#2d3582','#6062c5','#e8a6b9','#a383da'],
        cloud:'#ecbeea', ice:'#e6d9ff', shade:'#363a86', rock:'#898be1', mist:'#a19be4',
        pines:['#464998','#292963','#161f46'],lake:['#b2b0ff','#625bb1','#263671'],snow:'#b0bfff', glow:1},
    night: {title:'星夜',from:1200,sky:['#030817','#091631','#102548','#23518a','#102554'],
        cloud:'#8ca4db', ice:'#d1e7ff', shade:'#244572', rock:'#627fb5', mist:'#6c9fd6',
        pines:['#365b8b','#1f3f6d','#0b2142'],lake:['#608dc2','#2a5691','#16305a'],snow:'#96badc', glow:1}
};
const order=Object.keys(scenes);
export function sceneAt(now) {
    const minute=Math.floor((now+8*3600000)/60000)%1440;
    let key='night';
    for(const name of order)if(minute>=scenes[name].from)key=name;
    return key;
}

export function sceneWindow(key) {
    const {title,from}=scenes[key];
    const next=scenes[order[(order.indexOf(key)+1)%order.length]];
    const time=minutes=>[Math.floor(minutes/60),minutes%60].map(n=>String(n).padStart(2,'0')).join(':');
    return {title,start:time(from),end:time(next.from),next:next.title};
}

export function bindDaylight(change,now=Date.now) {
    const buttons=document.querySelectorAll('#daylight button[data-light]');
    const status=document.getElementById('daylight-label');
    const picker=document.getElementById('sky-picker');
    const currentLabel=document.getElementById('sky-current');
    const nextLabel=document.getElementById('daylight-next');
    for(const b of buttons){
        const key=b.dataset.light;
        if(key==='auto')b.dataset.range='随时间';
        else {
            const {start,end}=sceneWindow(key);
            b.dataset.range=start+'–'+end;
        }
        b.setAttribute('aria-label',b.textContent);
        b.title=b.textContent+' · '+b.dataset.range;
    }
    let timer,mode='auto',current;
    function refresh() {
        clearTimeout(timer);
        if(document.hidden)return;
        const time=now(),key=mode==='auto'?sceneAt(time):mode;
        if(current!==key) {
            change(key,current!==undefined);
            current=key;
        }
        const {title,end,next}=sceneWindow(key);
        const preview=mode!=='auto';
        const label=(preview?'预览 · ':'北京时间 · ')+title;
        if(status.textContent!==label){
            status.textContent=label;
            currentLabel.textContent=title+(preview?' · 预览':' · 自动');
            picker.setAttribute('aria-label','雪山时光，'+label);
            nextLabel.textContent=preview?'本次预览':end+' 转'+next;
            for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.light===mode));
        }
        if(mode==='auto')timer=setTimeout(refresh,60030-time%60000);
    }
    for (const b of buttons)b.onclick=()=>{
        mode=b.dataset.light;
        refresh();
        document.getElementById('guide').close();
    };
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('pageshow',refresh);
    window.addEventListener('pagehide',()=>clearTimeout(timer));
    refresh();
}
