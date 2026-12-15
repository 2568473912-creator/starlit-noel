import {build} from 'esbuild';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {visionTags} from './vision.mjs';
const read = path => readFile(path, 'utf8');
const bundled = await build({
    entryPoints: ['js/main.js'], platform: 'browser', bundle:true, write:false,
    minify:true, format:'iife', target:'es2022', legalComments:'inline',
    supported: { 'inline-script': false }
});
const css = (await read('style.css')).replace('FONT_DATA',(await readFile('assets/GreatVibes.ttf')).toString('base64'));
const credit = 'Adapted from Timo8848/gesture-Christmas_tree-3d_with_photo d5e6ebfe8409 (modified visuals, UI, camera and offline packaging).\n' +
    (await Promise.all(['LICENSE','licenses/Three.txt','licenses/MediaPipe.txt','licenses/GreatVibes.txt'].map(read))).join('\n\n');
const pages=process.argv.includes('--pages');
const output=pages?'dist/pages':'dist';
const model=await visionTags();
const atlas=(await readFile('assets/winter.jpg')).toString('base64');
const html = (await read('template.html'))
    .replace('/* style */', () => css)
    .replace('<!-- licenses -->', () => '<script type="text/plain" id="credits">' + credit + '</script>')
    .replace('SAMPLE_JPEG',()=>atlas)
    .replace('<!-- model -->', () => pages?'':model)
    .replace('/* script */', () => bundled.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'));
await mkdir(output,{recursive:true});
if(pages) {
    await mkdir(output+'/vision',{recursive:true});
    let count=0;
    for(const match of model.matchAll(/id="vision-([a-z-]+)">([^<]+)</g)) {
        await writeFile(output+'/vision/'+match[1]+'.bin',Buffer.from(match[2],'base64'));
        count++;
    }
    if(count!==5)throw Error('Incomplete gesture bundle');
    await writeFile(output+'/.nojekyll','');
}
await writeFile(output+'/index.html',html);
console.log(output+'/index.html ready, '+Buffer.byteLength(html)+' bytes');
