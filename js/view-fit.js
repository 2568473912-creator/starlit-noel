// Measure only when the viewport changes. The title, countdown and action bar
// reserve their actual height, so the tree fits even when browser chrome moves.
export function fitView({width,height,narrow,heading,actions,tray}) {
    const aspect=width/height;
    const focal=height/(2*Math.tan(21*Math.PI/180));
    if (!narrow) {
        const cy=height*(height<640 ? .44 : .468);
        const controlsY=Math.min(height*(height<550 ? .7 : .71),tray-48);
        return {distance:Math.max(52,58/aspect,height<640 ? 58 : 0),cy,controlsY,
            focusHeight:Math.min(2.35,Math.max(1,(controlsY-cy-9)*10.7/height))};
    }
    const top=heading+6, bottom=actions-12;
    // The star tip sits 15 units above the origin and the near branches
    // project nearly as far below it. Fit both before positioning the camera.
    const distance=Math.max(height<720 ? 69 : 66,32/aspect,30.5*focal/Math.max(110,bottom-top));
    const px=focal/distance;
    const cy=Math.max(top+15.3*px,Math.min(height*.478,bottom-15.2*px));
    const controlsY=Math.min(cy+height*.192,bottom-46);
    const margin=Math.min(cy-top,controlsY-cy);
    return {distance,cy,controlsY,focusHeight:Math.max(.8,Math.min(1.88,(margin-9)*10.7/height)),
        paletteY:top+(bottom-top)*.35,previewY:top};
}
