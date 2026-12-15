// A share request always carries exactly the rendered JPEG, never original
// photos or an album/management URL. A cancellation leaves the preview intact.
export function shareMode(client,file,clipboardItem) {
    try {
        if (client.share && client.canShare?.({files:[file]})) return 'file';
    } catch { /* Some webviews expose the API but reject file probes. */ }
    return clipboardItem && client.clipboard?.write ? 'copy' : 'save';
}

export async function shareCard(client,file,mode,copy) {
    try {
        if (mode==='file') {
            await client.share({files:[file],title:'圣诞快乐'});
            return '';
        }
        if (mode==='copy') {
            await copy();
            return '图片已复制，可以粘贴给朋友。';
        }
    } catch (e) {
        if (e?.name==='AbortError') return '';
    }
    return '请长按预览保存图片，再从相册分享。';
}
