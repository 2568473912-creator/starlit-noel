import { glint } from './sky.js';
import { paintKeepsake } from './landscape.js';
import { random } from './utils.js';
import { printTree } from './tree.js';
import { currentPhoto, photoFile, photoCount, thumbnails } from './photos.js';
import { photoLayout } from './photo-layout.js';
import { christmas } from './holiday.js';
import { shareMode, shareCard } from './card-share.js';

const W = 1200, H = 1600;
const gold = '#ffdda0';
const serif = ' "Songti SC","STSong","Noto Serif CJK SC","SimSun",serif';
const el = id=>document.getElementById('card-'+id);
function makeCanvas() {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return c;
}
function release(c) {
    if (c) c.width = c.height = 0;
}
function stroke(ctx,x,y,w,h,color,width) {
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.strokeRect(x,y,w,h);
}
function litText(ctx, text, x, y, font, ink, maxWidth=W-120) {
    ctx.save();
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#030714';
    ctx.textAlign = 'center';
    ctx.font = font;
    ctx.fillStyle = ink;
    ctx.fillText(text,x,y,maxWidth);
    ctx.restore();
}
function frame(ctx) {
    stroke(ctx,32,32,W-64,H-64,'#ffdda0bf',2);
    stroke(ctx,43,43,W-86,H-86,'#ffdda04c',1);
    for (const x of [43,W-43]) for(const y of [43,H-43]) glint(ctx,x,y,19,gold);
    for(const x of [218,W-218]) {
        ctx.fillStyle='#ffdda07a';
        ctx.fillRect(x-118,1440,236,2);
        glint(ctx,x+Math.sign(W/2-x)*139,1441,10,gold);
    }
}
function drawThumbs(ctx,sources,x0,y0,px) {
    const cells = photoLayout(sources.length);
    sources.forEach((image,i)=>{
        const {x,y,size}=cells[i];
        const k = px*size*1.29/Math.max(image.width,image.height);
        const w=k*image.width,h=k*image.height;
        const left=x0+x*px-w/2,top=y0-y*px-h/2;
        ctx.save();
        ctx.fillStyle='#ffe4b1';
        ctx.shadowColor='#020917';
        ctx.shadowBlur=11;
        ctx.fillRect(left-2,top-2,w+4,h+4);
        ctx.restore();
        ctx.drawImage(image,left,top,w,h);
    });
}
function drawBase(single,season) {
    const base=makeCanvas();
    const x=single ? 854 : 600, y=single ? 820 : 795;
    const ctx=base.getContext('2d');
    paintKeepsake(base,x/W,W,H);
    if (season.open || document.body.classList.contains('polar')) {
        const wash=ctx.createLinearGradient(70,110,300,680);
        wash.addColorStop(0,'#9f6ffe00');
        wash.addColorStop(.34,'#69f6c152');
        wash.addColorStop(.79,'#9775ff33');
        wash.addColorStop(1,'#5ebfff00');
        ctx.fillStyle=wash;
        ctx.fillRect(0,0,W,H);
    }
    const px=printTree(ctx,W,H,x,y,single ? 65 : 55);
    if (!single) drawThumbs(ctx,thumbnails(),x,y,px);
    const rand=random(1225);
    for(let i=0;i<270;i++) {
        const x=60+rand()*1080,y=205+rand()*1130;
        if(x>300 && x<900 && y>350 && y<1200) continue;
        const size=rand()**5;
        ctx.fillStyle='#eaf5ffac';
        ctx.beginPath();
        ctx.arc(x,y,1+size*3,0,Math.PI*2);ctx.fill();
        if(i%17===0) glint(ctx,x,y,10+size*16,gold);
    }
    const title=ctx.createLinearGradient(0,55,0,210);
    title.addColorStop(0,'#fff8e2');title.addColorStop(1,'#ffcc72');
    litText(ctx,'Merry Christmas',600,176,'126px Vibes, cursive',title,950);
    litText(ctx,'愿你所遇皆暖，所行皆安',600,1385,'500 48px'+serif,'#fff1ce');
    litText(ctx,'S T A R L I T    N O Ë L',600,1452,'30px Georgia, serif',gold);
    litText(ctx,season.year+'   ·   12   ·   25',600,1515,'32px Georgia, serif','#cadcf6');
    frame(ctx);
    return base;
}
function drawPrint(ctx,img) {
    const k=Math.min(540/img.naturalWidth,760/img.naturalHeight);
    const w=img.naturalWidth*k,h=img.naturalHeight*k;
    ctx.save();
    ctx.translate(388,733);
    ctx.rotate(-.086);
    ctx.shadowBlur=45;
    ctx.shadowOffsetY=16;
    ctx.shadowColor='#020716d9';
    ctx.fillStyle='#fff3d8';
    ctx.fillRect(-w/2-19,-h/2-19,w+38,h+96);
    ctx.shadowBlur=ctx.shadowOffsetY=0;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(img,-w/2,-h/2,w,h);
    stroke(ctx,-w/2,-h/2,w,h,'#8a6b42aa',2);
    glint(ctx,0,h/2+38,20,'#b68942');
    glint(ctx,-26,h/2+38,8,'#b68942');
    glint(ctx,26,h/2+38,8,'#b68942');
    ctx.restore();
}
async function withImage(file,fn) {
    const url=URL.createObjectURL(file);
    const img=new Image();
    try {
        img.src=url;
        await img.decode();
        fn(img);
    } finally {
        img.removeAttribute('src');
        URL.revokeObjectURL(url);
    }
}
function encode(canvas,mime) {
    return new Promise((resolve,reject)=>canvas.toBlob(b=>b ? resolve(b) : reject(Error('Encoding failed')),mime,.945));
}

// Keep one base composition while browsing crops. Closing the dialog releases
// all derived buffers and URLs. Never serialize video or the DOM.
export function initPostcard({pause,notify}) {
    const panel=el('panel'), preview=el('image'), save=el('save'), share=el('share');
    const back=el('back'), forward=el('forward'), single=el('one'), all=el('all');
    let mode,index,version=0,base,url,file,sharing;
    let rendering=Promise.resolve();
    function clearFile() {
        if (url) URL.revokeObjectURL(url);
        url=file=null;
        preview.hidden=true;
        preview.removeAttribute('src');
        save.removeAttribute('href');
        share.disabled=true;
    }
    function clean() {
        version++;
        clearFile();
        release(base);
        base=null;
        share.hidden=true;
        el('message').textContent='';
    }
    function ready(blob,year) {
        const name='Starlit-Noel-'+year+(mode ? '-'+(index+1) : '')+'.jpg';
        file=new File([blob],name,{type:blob.type});
        url=URL.createObjectURL(blob);
        preview.src=url;
        preview.hidden=false;
        save.download=name;
        save.href=url;
        el('progress').hidden=true;
        sharing=shareMode(navigator,file,window.ClipboardItem);
        share.hidden=sharing==='save';
        share.disabled=false;
        share.textContent=sharing==='copy' ? '复制图片' : '分享图片';
        const scope=mode ? '只含选中的照片' : photoCount() ? '包含树上全部 '+photoCount()+' 张照片' : '圣诞树雪景';
        el('message').textContent=scope+' · 可长按图片保存';
    }
    function compose(one,offset=0) {
        if (!panel.open) return;
        const count=photoCount();
        const useOne=one && count>0;
        if (mode!==useOne) {
            release(base);
            base=null;
        }
        mode=useOne;
        index=count ? (index+offset+count)%count : 0;
        const source=mode && photoFile(index);
        const id=++version;
        const valid=()=>version===id && panel.open;
        clearFile();
        all.setAttribute('aria-pressed',!mode);
        single.setAttribute('aria-pressed',mode);
        single.parentNode.hidden=!count;
        el('picker').hidden=!mode || count<2;
        el('count').textContent=(index+1)+' / '+count;
        el('message').textContent='仅在本机制作';
        el('progress').textContent='正在制作明信片…';
        el('progress').hidden=false;
        // Serialize large decodes. Intermediate requests are dropped if a user
        // presses the arrows again while the phone is still encoding the JPEG.
        rendering=rendering.then(()=>valid() && render(source,valid));
    }
    async function render(source,valid) {
        let out;
        try {
            await document.fonts.load('126px Vibes');
            if (!valid()) return;
            const season=christmas(Date.now());
            base ||= drawBase(mode,season);
            out=makeCanvas();
            const ctx=out.getContext('2d');
            ctx.drawImage(base,0,0);
            if (source) await withImage(source,img=>{if(valid()) drawPrint(ctx,img);});
            if (!valid()) return;
            const jpeg=await encode(out,'image/jpeg');
            if (valid()) ready(jpeg,season.year);
        } catch {
            if (valid()) {
                clearFile();
                el('progress').textContent='制作失败，请关闭后重试';
                el('message').textContent='原照片没有改动。';
            }
        } finally {release(out);}
    }
    async function copyPng() {
        const out=makeCanvas();
        try {
            await preview.decode();
            out.getContext('2d').drawImage(preview,0,0);
            return await encode(out,'image/png');
        } finally {release(out);}
    }
    share.onclick=async()=>{
        if (!file) return;
        const id=version;
        share.disabled=true;
        try {
            const result=await shareCard(navigator,file,sharing,()=>
                navigator.clipboard.write([new ClipboardItem({'image/png':copyPng()})]));
            if (id===version && result) el('message').textContent=result;
        } finally {
            if (id===version) share.disabled=false;
        }
    };
    save.onclick=()=>{if(file) el('message').textContent='若浏览器未下载，请长按预览保存图片。';};
    single.onclick=()=>compose(true);
    all.onclick=()=>compose(false);
    back.onclick=()=>compose(true,-1);
    forward.onclick=()=>compose(true,1);
    el('close').onclick=()=>panel.close();
    panel.onclose=()=>{if (!panel.open) clean();};
    panel.onkeydown=e=>{
        if (mode && ['ArrowRight','ArrowLeft'].includes(e.key)) {
            e.preventDefault();
            compose(true,e.key==='ArrowLeft' ? -1 : 1);
        }
    };
    document.getElementById('postcard').onclick=()=>{
        if (panel.open) return;
        if (document.getElementById('upload').disabled) return notify('照片还在加载，挂好后即可制作明信片。');
        pause();
        index=Math.max(0,currentPhoto());
        panel.showModal();
        compose(currentPhoto()>=0);
    };
}
