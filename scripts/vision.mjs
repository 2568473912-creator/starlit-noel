import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const wasmRoot = new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url);
const modelFile = new URL('../vendor/vision/hand_landmarker.task', import.meta.url);
const modelHash = 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1';

function dataTag(id, bytes) {
    const encoded = gzipSync(bytes).toString('base64');
    return `<script type="application/octet-stream" id="vision-${id}">${encoded}</script>`;
}

// 将模型和两套运行库写入单个 HTML。构建和运行时均无需访问模型服务器。
export async function visionTags() {
    const model = await readFile(modelFile);
    if (createHash('sha256').update(model).digest('hex') !== modelHash) {
        throw new Error('手势模型校验失败，请从 licenses/MediaPipe.txt 中的原始链接重新下载。');
    }
    const tags = [dataTag('model', model)];
    for (const variant of ['simd', 'nosimd']) {
        const name = variant === 'simd' ? 'vision_wasm_internal' : 'vision_wasm_nosimd_internal';
        for (const ext of ['js', 'wasm']) {
            const bytes = await readFile(new URL(`${name}.${ext}`, wasmRoot));
            tags.push(dataTag(`${variant}-${ext}`, bytes));
        }
    }
    return tags.join('\n');
}
