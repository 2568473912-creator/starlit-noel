// Calendar dates for this tree are always in Beijing, including abroad.
const hour = 3600000, day = 24 * hour, offset = 8 * hour;
export const slideTime = 4860; // Two bars of the built-in music box.
export const doubleTapMs = 350;
export const starPromptMs = 2600;

export function christmas(now) {
    const year = new Date(now + offset).getUTCFullYear();
    const midnight = y => Date.UTC(y, 11, 25) - offset;
    const current = midnight(year);
    if (now >= current && now < current + day)
        return {year, open:true, label:'圣诞快乐 · 重播极光烟花秀', target:current};
    const nextYear = now < current ? year : year + 1;
    const target = midnight(nextYear);
    const total = Math.ceil((target - now) / 1000);
    const days = Math.floor(total / 86400);
    const clock = [Math.floor(total / 3600) % 24, Math.floor(total / 60) % 60, total % 60]
        .map(i=>String(i).padStart(2,'0')).join(':');
    return {year:nextYear,open:false,days,clock,target,label:'距圣诞 ' + days + ' 天  ' + clock};
}

// Count discrete taps, never camera rotation, swipes or multitouch.
export function createTapSequence() {
    let last;
    return function tap(kind, x, y, now, began = now) {
        const star = kind === 'star';
        const elapsed = last ? (star ? now : began)-last.time : Infinity;
        // Only extend the third tap, while the invitation to complete the heart is visible.
        const limit = star ? (last?.count===2 ? starPromptMs : 750) : doubleTapMs;
        const count = last && last.kind === kind && elapsed >= 0 && elapsed <= limit
            && (star || Math.hypot(x-last.x, y-last.y) <= 30) ? last.count+1 : 1;
        if (kind === 'reset' || count === (star ? 3 : 2)) {
            last = null;
            return kind === 'reset' ? '' : star ? 'heart' : 'firework';
        }
        last = {kind, x, y, time:now, count};
        return star ? (count === 1 ? 'wish' : 'again') : '';
    };
}

export function initHoliday(effects, canPlay, notify, now = Date.now) {
    const badge = document.getElementById('christmas-time');
    let opened = false, playedYear = 0, timer;
    function refresh() {
        clearTimeout(timer);
        if (document.hidden) return;
        const time = now();
        const state = christmas(time);
        if (badge.textContent !== state.label) badge.textContent = state.label;
        if (opened !== state.open || !badge.title) {
            opened = state.open;
            document.body.classList.toggle('christmas-day',opened);
            badge.title = opened ? '重播极光烟花秀' : '北京时间 12 月 25 日零点开启圣诞惊喜';
        }
        if (opened && playedYear !== state.year && canPlay()) {
            playedYear = state.year;
            effects.finale();
        }
        timer = setTimeout(refresh, 1020 - time % 1000);
    }
    badge.onclick = () => {
        if (!christmas(now()).open) return notify('北京时间 12 月 25 日零点，树下会亮起极光与烟花。');
        if (canPlay()) {
            playedYear=christmas(now()).year;
            effects.finale(true);
        }
        else notify('请先收回照片或聚合成树，再重播烟花秀。');
    };
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('pageshow',refresh);
    window.addEventListener('pagehide',()=>clearTimeout(timer));
    refresh();
}
