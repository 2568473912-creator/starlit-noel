import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

// 只在启用摄像头后解压当前浏览器需要的运行库。
async function unpack(id) {
    if (!document.getElementById('vision-model')) {
        const response = await fetch('./vision/' + id + '.bin');
        if (!response.ok) throw new Error('手势资源暂时不可用');
        return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }
    const data = document.getElementById(`vision-${id}`).textContent;
    const raw = atob(data);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; ++i) bytes[i] = raw.charCodeAt(i);
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).arrayBuffer();
}

export async function createHandLandmarker() {
    const variant = await FilesetResolver.isSimdSupported() ? 'simd' : 'nosimd';
    const [loader, wasm, model] = await Promise.all([
        unpack(`${variant}-js`), unpack(`${variant}-wasm`), unpack('model'),
    ]);
    // MediaPipe 需要可加载的脚本和 WASM URL。Blob URL 也适用于双击打开的 file:// 页面。
    const wasmLoaderPath = URL.createObjectURL(new Blob([loader], { type: 'text/javascript' }));
    const wasmBinaryPath = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
    try {
        return await HandLandmarker.createFromOptions({ wasmLoaderPath, wasmBinaryPath }, {
            baseOptions: { modelAssetBuffer: new Uint8Array(model), delegate: 'CPU' },
            runningMode: 'VIDEO',
            numHands: 1,
        });
    } finally {
        URL.revokeObjectURL(wasmLoaderPath);
        URL.revokeObjectURL(wasmBinaryPath);
    }
}
