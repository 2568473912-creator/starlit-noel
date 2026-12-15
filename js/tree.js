import * as THREE from 'three';
import { CONFIG, STATE } from './config.js';
import { mainGroup, camera, clock, renderer, scene } from './scene.js';
import { Particle, particleSystem, registerInstancedMesh, radius } from './particle.js';
import { glowTexture, random } from './utils.js';

import { foliage } from './branches.js';

let star, baubles, dust, needles, strands;
// Shared values keep the studio highlights and the particle ribbon on the same beat.
const lightsState = {
    wave:{value:-1},cue:{value:0},rose:{value:0},beat:{value:0},rhythm:{value:0},
    progressLight:{value:1},playing:{value:0}
};
const themes = [
    // shadow, needles, ice, garland, lamps, ornaments
    [0x09357b, 0x3284fc, 0xade6ff, 0xff912e, 0xffd879, 0x266cea],
    [0x124936, 0x21a877, 0x8ef5ba, 0xffac39, 0xffef98, 0xe41732],
    [0x572592, 0xc270ea, 0xffbcfa, 0xff9564, 0xffdfaa, 0xf656a1]
];
function palette() {
    return themes[STATE.theme].map(hex => new THREE.Color(hex).convertLinearToSRGB());
}
export function changeTheme(i) {
    STATE.theme = i;
    const colors = palette();
    baubles.material.uniforms.tint.value = colors[5];
    needles.material.uniforms.leaf.value = colors[1];
    dust.material.uniforms.palette.value = colors;
}

// A view-space studio reflection. Unlike an environment map, this keeps
// the small ornaments legible while the user spins the tree.
function ornamentMaterial() {
    return new THREE.ShaderMaterial({
        uniforms: { tint: { value: palette()[5] },...lightsState },
        vertexShader: `
            varying vec3 n;
            varying float kind;
            attribute float finish;
            varying float lamp;
            uniform float beat, rhythm, wave, cue, playing;
            void main(){
                n = normalMatrix * mat3(instanceMatrix) * normal;
                kind = finish;
                float level=instanceMatrix[3].y / 24. + .5;
                float flare = wave<0. ? 0. : 1.-smoothstep(.0,.16,abs(level+wave*1.2-1.08));
                lamp=cue*flare + playing*beat*smoothstep(.52,.97,cos((level*1.5-rhythm)*6.28318+kind));
                gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
            }`,
        fragmentShader: `
            varying vec3 n;
            varying float kind;
            uniform vec3 tint;
            uniform float rose;
            varying float lamp;
            void main(){
                vec3 N = normalize(n);
                vec3 R = reflect(vec3(0,0,-1), N);
                vec3 base = kind < .53 ? vec3(1.,.72,.28) : kind < .77 ? vec3(.82,.91,1.) : tint;
                float sky = smoothstep(-.26,.32,R.y);
                float sheen = .26 + .61*sky + .55*exp(-abs(R.y+.69)*6.);
                float rim = pow(1.-max(N.z,0.),2.4);
                vec3 c = base * sheen + rim * vec3(.82,.79,.69);
                c += vec3(1.,.97,.83)*pow(max(0.,dot(N,normalize(vec3(-.46,.58,.72)))),39.)*1.35;
                c += vec3(.9,.84,.76)*pow(max(0.,dot(N,normalize(vec3(.8,.23,.6)))),38.)*.81;
                c += base * .52 * exp(-abs(R.y-.25-.25*R.x)*16.);
                c = mix(c,vec3(1.,.25+.4*kind,.44)*sheen+rim*.34,rose*.82);
                c += lamp * vec3(.89,.68,.34);
                gl_FragColor = vec4(c,1.);
            }`
    });
}

export function createTree() {
    const rand = random(155);
    const total = CONFIG.particles.count;
    const geometry = new THREE.SphereGeometry(.5, 18, 12);
    geometry.setAttribute('finish', new THREE.InstancedBufferAttribute(
        Float32Array.from({ length: total }, rand), 1));
    baubles = new THREE.InstancedMesh(geometry, ornamentMaterial(), total);
    baubles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    baubles.frustumCulled = false;
    mainGroup.add(baubles);
    registerInstancedMesh(baubles);
    for (let i = 0; i < total; i++) {
        const t = .02 + .935 * (1 - Math.sqrt(rand()));
        const theta = i * 2.39996;
        const r = radius(t) * (.91 + .17 * rand());
        const holder = new THREE.Object3D();
        holder.scale.setScalar((.145 + .74 * rand() ** 2) * (1.08 - t * .6));
        const particle = new Particle(holder, 'ORNAMENT', { mesh: baubles, index: i });
        particle.posTree.set(Math.cos(theta) * r, (t - .5) * CONFIG.particles.treeHeight, Math.sin(theta) * r);
        particleSystem.push(particle);
    }

    needles = foliage();
    needles.material.uniforms.leaf.value = palette()[1];
    needles.renderOrder = -2;
    mainGroup.add(needles);
    strands = garland();
    mainGroup.add(strands);
    star = createStar();
    mainGroup.add(star);
}

// Two fine filaments inside the denser golden points. These disappear
// before the lights scatter, so no connecting lines hang in the nebula.
function garland() {
    const group = new THREE.Group();
    for (let j=0; j<2; j++) {
        const points = [];
        for (let i=0; i<=1024; i++) {
            const t = .028 + .958 * i / 1024;
            const a = t * Math.PI * 8.3 + .32;
            const r = (1-t) ** 1.08 * 9.95 + .43;
            const y = (t - .5 + .009 * Math.cos(a * 2)) * CONFIG.particles.treeHeight;
            points.push(new THREE.Vector3(r*Math.cos(a), y + j * .13 * Math.cos(3*a), r*Math.sin(a)));
        }
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),
            new THREE.LineBasicMaterial({color:0xffbe53,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
        line.renderOrder = 1;
        group.add(line);
    }
    return group;
}

function createStar() {
    const group = new THREE.Group();
    const vertices = [], colors = [];
    const edge = [];
    for (let i = 0; i < 10; i++) {
        const angle = i * Math.PI / 5 + Math.PI / 2;
        const r = i % 2 === 0 ? 1.56 : .7;
        edge.push([Math.cos(angle) * r, Math.sin(angle) * r, 0]);
    }
    const facets = [0xffdc80,0xfffce0,0xffcf55,0xfff2a5,0xf79a16,0xffeb7c,0xffb531,0xffef9a,0xffd354,0xfffae0];
    for (let i = 0; i < 10; i++) {
        vertices.push(0, 0, .55, ...edge[i], ...edge[(i+1) % 10]);
        const base = new THREE.Color(facets[i]);
        colors.push(1, .99, .82, ...base.toArray(), ...base.toArray());
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const face = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    group.add(face);
    const glow = glowTexture();
    for (const [x,y,tint,opacity] of [[11,11,0xff9826,.52],[5.4,5.4,0xffca56,.7],[12,.19,0xffdf86,.9],[.16,8,0xffe597,.8]]) {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: glow, color: tint, opacity, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        sprite.scale.set(x, y, 1);
        sprite.position.z = -.1;
        group.add(sprite);
    }
    group.position.set(0, CONFIG.particles.treeHeight / 2 + 1.29, 0);
    return group;
}

// Render a whole set of points, including a soft halo and occasional
// diffraction spikes, without a full-screen bloom pass.
export function createDust() {
    const rand = random(1129);
    const count = CONFIG.particles.dustCount;
    const pos = [], far = [], data = [];
    const h = CONFIG.particles.treeHeight;
    for (let i = 0; i < count; i++) {
        const u = i / count;
        let t = 1 - Math.sqrt(rand()), angle = rand() * Math.PI * 2;
        let r = radius(t);
        let intensity = rand(), kind, size;
        if (u < .69) {
            // Clusters on hanging branches. Slight angular and radial
            // variations leave gaps between the layers of the tree.
            const layer = Math.floor(rand() ** .63 * 23);
            const branch = Math.floor(rand() * (8 + layer * 1.52));
            t = 1 - (layer + .62) / 23;
            angle = branch / Math.floor(8 + layer * 1.52) * Math.PI * 2 + layer * 8.47;
            angle += .17 * (rand() - rand());
            const s = .42 + .62 * Math.sqrt(rand());
            r = radius(t) * (s + rand() * .11);
            t += (.64 - s) * .072 + .04 * (rand() - .45) + .018 * Math.sin(angle * 4 + layer * 1.3);
            size = .06 + .115 * rand() ** 2;
            kind = intensity < .30 ? 0 : intensity < .71 ? 1 : intensity < .90 ? 2 : 3;
        } else if (u < .90) {
            // A tight luminous thread inside a wider stream of golden dust.
            const v = Math.sqrt(rand());
            t = .028 + .958 * (1 - v);
            const loose = u > .808;
            angle = t * Math.PI * 8.3 + .32;
            r = (1. - t) ** 1.08 * 9.95 + .43 + (rand() - .5) * (loose ? 1.2 : .15);
            t += (rand() - rand()) * (loose ? .041 : .0035) + .009 * Math.cos(angle * 2.);
            kind = rand() > .35 ? 3 : 4;
            size = (.053 + .123 * rand() ** 3) * (loose ? 1.18 : 1.1);
        } else if (u < .975) {
            r *= .94 + rand() * .21;
            kind = rand() < .35 ? 2 : rand() < .7 ? 3 : 4;
            size = .118 + .18 * rand() ** 3;
        } else {
            r += .9 + rand() ** 2 * 5;
            size = .032 + .11 * rand() ** 2;
            kind = rand() > .48 ? 2 : 3;
        }
        pos.push(r * Math.cos(angle), h * (t - .5), r * Math.sin(angle));
        const a = rand() * Math.PI * 2, vertical = rand() * 2 - 1;
        const d = 4 + 29 * Math.pow(rand(), .51);
        const plane = Math.sqrt(1 - vertical * vertical) * d;
        far.push(plane * Math.cos(a), vertical * d * .61, plane * Math.sin(a));
        data.push(size, kind, rand() * 100, u > .9 && u < .975 && rand() < .075 ? 1 : 0);
    }
    const geo = new THREE.BufferGeometry();
    for (const [name, array, n] of [['position',pos,3], ['spread',far,3], ['styleData',data,4]]) {
        geo.setAttribute(name, new THREE.Float32BufferAttribute(array, n));
    }
    const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: {
            ...lightsState,
            time:{value:0}, progress:{value:0}, pixelScale:{value:1}, fade:{value:1}, palette:{value:palette()}
        },
        vertexShader: `
          uniform float time, progress, pixelScale, fade;
          uniform float wave,cue,rose,beat,rhythm,progressLight,playing;
          attribute vec3 spread;
          attribute vec4 styleData;
          uniform vec3 palette[6];
          varying vec3 shade;
          varying float shine, flare;
          void main(){
            float seed = styleData.z;
            float phase = time*(1.5 + fract(seed)*2.) + seed;
            float sparkle = .5+.5*sin(phase);
            float level=clamp(position.y/24.+.5,.0,1.);
            float arrival=smoothstep(.025+level*.27,.5+level*.27,progressLight);
            float gather=(1.-arrival)*(1.-progress);
            vec3 p = mix(position,spread,progress);
            if(gather>.0) {
                float a=gather*(2.8+fract(seed)*1.25);
                vec2 cloud=mix(p.xz,spread.xz*1.4,gather);
                p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*cloud;
                p.y=mix(p.y,spread.y*1.5,gather)+sin(gather*3.14159)*2.2;
            }
            p.y += sin(phase*.33) * (.043 + .63*progress);
            p.xz += vec2(sin(phase*.27), cos(phase*.27)) * (.025 + progress*.51);
            vec4 viewPos = modelViewMatrix * vec4(p,1.);
            gl_Position = projectionMatrix * viewPos;
            flare = styleData.w;
            float rolling=wave<0. ? 0. : (1.-smoothstep(.01,.145,abs(level+wave*1.2-1.08)))*cue;
            float chase = smoothstep(.6,1.,cos((level*2.-rhythm)*6.28318))*playing;
            float pulse = min(1.18,rolling*.82+chase*(.2+.68*beat))*(1.-progress);
            float size = styleData.x*(.78+.37*sparkle)*(1.+progress*.24)*(.99+pulse*.235);
            gl_PointSize = max(1.6, size * pixelScale / max(2.,-viewPos.z) * (4.5 + flare*3.8));
            int kind = int(styleData.y+.1);
            shade = mix(palette[kind],vec3(1.,.615,.14),gather*.9);
            shade = mix(shade,kind>=3 ? vec3(1.,.75,.32) : vec3(1.,.21+.12*sparkle,.49),rose*.95);
            shade = mix(shade,vec3(1.,.74,.4),min(.56,pulse*.42));
            shine = (.39 + .68*sparkle) * (kind < 2 ? .43 : .77) * fade;
            if (kind == 0) shine *= .49;
            if (kind >= 3) shine *= 1.34;
            shine += flare * pow(sparkle,5.) * 1.4 * fade;
            if (kind>=3) shine *= mix(.16,1.,smoothstep(.32+.415*level,.46+.415*level,progressLight));
            shine += (.19+.48*sparkle)*pulse*fade;
            shine *= (1. - .36*progress)*smoothstep(.0,.19,progressLight);
          }`,
        fragmentShader: `
          varying vec3 shade;
          varying float shine, flare;
          void main(){
            vec2 v = abs(gl_PointCoord*2.-1.);
            float rr = dot(v,v);
            float alpha = exp(-rr*44.)+.175*exp(-rr*8.5)+.034*exp(-rr*3.5);
            if (flare > .5) alpha += .72 * exp(-min(v.x,v.y)*39.) * (1.-smoothstep(.0,1.,rr));
            gl_FragColor=vec4(shade + .06*exp(-rr*45.),alpha*shine);
          }`
    });
    dust = new THREE.Points(geo, mat);
    dust.frustumCulled = false;
    mainGroup.add(dust);
}

const inv = new THREE.Quaternion();
// Render a clean, fixed portrait view even if the live camera is zoomed or the
// particles are scattered. Only the tree geometry ever enters this render pass.
export function printTree(ctx, width, height, x, y, distance) {
    if (renderer.getContext().isContextLost()) throw Error('WebGL unavailable');
    const lens = new THREE.PerspectiveCamera(42,width/height,.2,160);
    lens.position.set(0,0,distance);
    lens.setViewOffset(width,height,width/2-x,height/2-y,width,height);
    const print = new THREE.Scene();
    const bulbs = baubles.clone();
    const transform = new THREE.Matrix4();
    for (const p of particleSystem) {
        if (p.type !== 'ORNAMENT') continue;
        transform.makeScale(p.baseScale,p.baseScale,p.baseScale).setPosition(p.posTree);
        bulbs.setMatrixAt(p.instanced.index,transform);
    }
    bulbs.instanceMatrix.needsUpdate = true;
    const pine = needles.clone(), lights = dust.clone(), crown = star.clone(), wire = strands.clone();
    pine.visible = wire.visible = crown.visible = true;
    crown.scale.setScalar(1);
    crown.quaternion.identity();
    print.add(pine,lights,bulbs,wire,crown);
    const oldSize = renderer.getSize(new THREE.Vector2());
    const oldRatio = renderer.getPixelRatio();
    const u = lights.material.uniforms, fraction = pine.material.uniforms.fraction;
    const old = [u.progress.value,u.pixelScale.value,u.fade.value,fraction.value];
    const oldOpacity = wire.children.map(l=>l.material.opacity);
    const oldDraw = wire.children.map(l=>l.geometry.drawRange.count);
    const snapshot=Object.values(lightsState).map(v=>v.value);
    const oldLeaf=pine.material.uniforms.leaf.value;
    const crownGlow=crown.children[1].material;
    const oldGlow=crownGlow.opacity;
    try {
        crownGlow.opacity=.56;
        pine.material.uniforms.leaf.value=palette()[1];
        lightsState.wave.value=-1;
        lightsState.rose.value=lightsState.beat.value=lightsState.playing.value=0;
        lightsState.progressLight.value=1;
        fraction.value = u.fade.value = 1;
        u.progress.value = 0;
        u.pixelScale.value = height*lens.projectionMatrix.elements[5]*.5;
        for(const line of wire.children)line.geometry.setDrawRange(0,1025);
        wire.children[0].material.opacity = .65;
        wire.children[1].material.opacity = .33;
        renderer.setDrawingBufferSize(width,height,1);
        renderer.render(print,lens);
        // Read in the same task. No persistent WebGL drawing buffer is needed.
        ctx.drawImage(renderer.domElement,0,0,width,height);
        return u.pixelScale.value/distance;
    } finally {
        crownGlow.opacity=oldGlow;
        pine.material.uniforms.leaf.value=oldLeaf;
        Object.values(lightsState).forEach((v,i)=>v.value=snapshot[i]);
        [u.progress.value,u.pixelScale.value,u.fade.value,fraction.value] = old;
        wire.children.forEach((line,i)=>{
            line.material.opacity=oldOpacity[i];
            line.geometry.setDrawRange(0,oldDraw[i]);
        });
        bulbs.dispose();
        renderer.setDrawingBufferSize(oldSize.x,oldSize.y,oldRatio);
        renderer.render(scene,camera);
    }
}

const roseLeaf = new THREE.Color(0xf956a1).convertLinearToSRGB();
const evergreen = themes.map(colors=>new THREE.Color(colors[1]).convertLinearToSRGB());
const ramp=(a,b,t)=>THREE.MathUtils.smoothstep(t,a,b);
export function updateTree(dt) {
    const time = STATE.reduced ? 0 : clock.elapsedTime;
    const entry=STATE.entry;
    lightsState.progressLight.value=entry;
    lightsState.cue.value=STATE.cue;
    lightsState.wave.value=STATE.wave;
    lightsState.rose.value=STATE.rose;
    lightsState.beat.value=STATE.beat;
    lightsState.rhythm.value=STATE.rhythm;
    lightsState.playing.value=STATE.playing && !STATE.reduced ? 1 : 0;
    needles.material.uniforms.leaf.value.copy(evergreen[STATE.theme]).lerp(roseLeaf,STATE.rose*.73);
    const unveil=ramp(.74,.91,entry);
    const glimmer=(STATE.wave<0 ? 0 : 1-ramp(0,.31,STATE.wave))*.22+
        Math.sin(Math.PI*ramp(.79,1,entry))*.26;
    star.visible=unveil>.01 && STATE.scatter<.8;
    star.quaternion.copy(inv.copy(mainGroup.quaternion).invert()).multiply(camera.quaternion);
    star.scale.setScalar(unveil*(1. + glimmer+.035*Math.sin(time*1.8)+STATE.beat*.052)*Math.max(0,1-STATE.scatter*1.25));
    star.children[1].material.opacity = .56 + .13 * Math.sin(time * 1.7)+glimmer+STATE.beat*.14;
    strands.visible = STATE.scatter < .04 && entry>.32;
    if (strands.visible) {
        const intensity = (1 - STATE.scatter / .04)*(1+.17*STATE.beat);
        for(const line of strands.children)line.geometry.setDrawRange(0,Math.ceil(ramp(.32,.825,entry)*1025));
        strands.children[0].material.opacity = .65 * intensity;
        strands.children[1].material.opacity = .33 * intensity;
    }
    const fold = Math.max(0,1 - STATE.scatter * 1.9)*ramp(.135,.545,entry);
    needles.visible = fold > .012;
    needles.material.uniforms.fraction.value = fold;
    const u = dust.material.uniforms;
    u.progress.value = STATE.scatter;
    u.time.value = time;
    u.fade.value += ((STATE.mode==='FOCUS' ? .126 : STATE.mode==='SCATTER' ? .33 : .94*STATE.glow) - u.fade.value) * (1 - Math.exp(-6 * dt));
    u.pixelScale.value = renderer.domElement.height * camera.projectionMatrix.elements[5] * .5;
}
