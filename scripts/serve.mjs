import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
const pages=process.argv.includes('--pages');
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
createServer((req,res)=>{
  const path=req.url.split('?')[0];
  const asset=pages && /^\/vision\/(model|(no)?simd-(js|wasm))\.bin$/.test(path);
  if(!asset && !['/', '/index.html'].includes(path)) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('Content-Type',asset?'application/octet-stream':'text/html; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  const filename='../dist'+(pages?'/pages':'')+(asset?path:'/index.html');
  createReadStream(new URL(filename,import.meta.url)).on('error',()=>res.writeHead(404).end('Run npm run build first.')).pipe(res);
}).listen(port, host, () => console.log('http://' + host + ':' + port));
