// All nine AI-generated scenes live in one local atlas, also inside the
// offline build. Create only ordinary image files, just like the file picker.
export async function winterRoll() {
    const image=new Image();
    image.src='data:image/jpeg;base64,'+document.getElementById('winter-samples').textContent;
    await image.decode();
    const cell=image.naturalWidth/3;
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=cell-6;
    const ctx=canvas.getContext('2d');
    const files=[];
    try{
        for(let i=0;i<9;i++){
            ctx.drawImage(image,(i%3)*cell+3,Math.floor(i/3)*cell+3,cell-6,cell-6,0,0,cell-6,cell-6);
            const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.96));
            if(!blob)throw Error('No image data');
            files.push(new File([blob],'winter-'+i+'.jpg',{type:blob.type}));
        }
        return files;
    } finally {
        canvas.width=canvas.height=0;
        image.removeAttribute('src');
    }
}
