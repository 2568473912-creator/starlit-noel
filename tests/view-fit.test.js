import test from 'node:test';
import assert from 'node:assert/strict';
import {fitView} from '../js/view-fit.js';

test('camera leaves the star, branches, magnified picture and buttons inside the usable portrait space',()=>{
    // CSS pixel measurements from the browser with and without large insets.
    const layouts=[
        [320,568,128,430], [320,568,184,400], [375,667,192,486],
        [393,852,210,647], [430,740,203,545], [440,810,209,609],
        [440,956,218,741], [430,932,160,747]
    ];
    for(const [width,height,heading,actions] of layouts){
        const {distance,cy,controlsY,focusHeight,paletteY}=fitView({width,height,heading,actions,narrow:true});
        const focal=height/(2*Math.tan(21*Math.PI/180));
        const tip=cy-(15.1*focal)/(distance-.32);
        const base=cy+12.7*focal/(distance-10);
        const halfFrame=.635*focusHeight*focal/(9-.026*2.8);
        assert.ok(tip>heading, 'crowns the countdown at '+height);
        assert.ok(base<actions, 'branches cover actions at '+height);
        assert.ok(cy-halfFrame>heading && cy+halfFrame+5<controlsY, 'photo sits under controls at '+height);
        assert.ok(controlsY+42<actions);
        assert.ok(paletteY>heading && paletteY<actions);
    }
});
test('short landscape screens keep photo paging above the home indicator and gesture bar',()=>{
    for(const [width,height,tray] of [[844,390,336],[956,440,364],[852,340,264],[667,375,299]]){
        const {cy,controlsY,focusHeight}=fitView({width,height,tray,narrow:false});
        const bottom=cy+.635*focusHeight*height/(2*Math.tan(21*Math.PI/180)*(9-.026*2.8));
        assert.ok(controlsY+35<=tray-8);
        assert.ok(bottom<controlsY-5);
    }
});
