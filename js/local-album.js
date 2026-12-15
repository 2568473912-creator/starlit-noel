// No local storage, network uploads or cloud identifiers. The first valid
// import replaces examples only; an invalid selection never discards photos.
export function albumPlan(mode,action,count,limit) {
    if(!['example','personal','empty'].includes(mode))throw RangeError('Unknown album state');
    if(!['example','personal','empty'].includes(action))throw RangeError('Unknown album action');
    const append=action==='personal' && mode==='personal';
    return {
        append,limit:append?Math.max(0,limit-count):limit,
        confirm:mode==='personal' && count>0 && !append
    };
}
