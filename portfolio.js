(() => {
  'use strict';

  const header = document.querySelector('.career-bar');
  const career = document.querySelector('.career');
  if (!header || !career) return;
  const stage = career.querySelector('.career-stage');
  const intro = career.querySelector('#portfolio-intro');
  const experience = career.querySelector('#portfolio-experience');
  const contact = career.querySelector('#portfolio-contact');
  const introArt = intro.querySelector('[data-sculpture]');
  const experienceArt = experience.querySelector('[data-sculpture]');
  const experienceItems = [...experience.querySelectorAll('.experience-list li')];
  const experienceLayout = experience.querySelector('.experience-layout');
  const options = [...experience.querySelectorAll('.experience-options button')];
  const sculptureControl = experienceArt.querySelector('.sculpture-control');
  const sculptureHelp = experience.querySelector('.sculpture-help');
  const lightPaths = [...experience.querySelectorAll('.experience-paths path')];
  const toolButtons = [...intro.querySelectorAll('.tool-options button')];
  const toolDescription = intro.querySelector('#tool-description');
  const trackLights = [...introArt.querySelectorAll('.lens-tracks i')];
  const toolDetails = [
    '用 SPSS 整理课程数据，并进行统计分析。',
    '擅长使用 Python。',
    '会使用 Stata。'
  ];
  const contactList = contact.querySelector('.contact-list');
  const valleyLights = document.querySelector('.valley-lights');
  const valleyPoints = [...valleyLights.children];
  const bridge = document.querySelector('.chapter-bridge');
  const bridgePainter = bridge.getContext('2d');
  const rimPoints = [[.66, .27], [.71, .34], [.76, .39], [.71, .49], [.75, .55]];
  const contactLights = contact.querySelector('.contact-lights');
  const introStars = intro.querySelector('.intro-stars');
  const experienceStars = experience.querySelector('.experience-stars');
  const contactStars = contact.querySelector('.contact-stars');
  const chapterLinks = new Map([...header.querySelectorAll('a[href^="#"]')]
    .map(link => [link.hash.slice(1), link]));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const stackedLayout = matchMedia('(max-width: 860px)');
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function smoothstep(start, end, value) {
    const t = clamp((value - start) / (end - start), 0, 1);
    return t * t * (3 - 2 * t);
  }

  const starFields = new Map();

  function placeStars(field, positions) {
    const stars = positions.map(([x, y], index) => {
      const star = document.createElement('i');
      star.style.left = `${x}%`;
      star.style.top = `${y}%`;
      const depth = .35 + (index % 5) * .15;
      star.style.setProperty('--star-depth', String(depth));
      return { star, x: x / 100, y: y / 100, depth, offsetX: 0, offsetY: 0 };
    });
    field.replaceChildren(...stars.map(point => point.star));
    starFields.set(field, stars);
  }

  function starPositions(count, seed, project) {
    const next = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    return Array.from({ length: count }, () => project(next(), next()));
  }

  function ellipseStars(count, seed, innerRadius, width, height) {
    return starPositions(count, seed, (angleSample, radialSample) => {
      const angle = angleSample * Math.PI * 2;
      const radius = innerRadius + (1 - innerRadius) * Math.sqrt(radialSample);
      return [50 + Math.cos(angle) * width * radius, 50 + Math.sin(angle) * height * radius];
    });
  }

  placeStars(introStars, ellipseStars(104, 31, .12, 48, 45));
  placeStars(experienceStars, [
    ...ellipseStars(112, 58, .63, 46, 39),
    ...ellipseStars(34, 71, .06, 43, 35)
  ]);
  placeStars(contactStars, ellipseStars(164, 97, .02, 48, 44));
  for (const [section, count, seed] of [[intro, 72, 118], [experience, 88, 136], [contact, 122, 174]]) {
    placeStars(section.querySelector('.edge-stars'), starPositions(count, seed, (x, y) => [x * 100, 5 + y * 90]));
  }

  starFields.set(contactLights, [...contactLights.children].map(star => {
    const style = getComputedStyle(star);
    return {
      star,
      x: parseFloat(style.getPropertyValue('--point-x')) / 100,
      y: parseFloat(style.getPropertyValue('--point-y')) / 100,
      depth: 0,
      offsetX: parseFloat(style.getPropertyValue('--drift-x')),
      offsetY: parseFloat(style.getPropertyValue('--drift-y'))
    };
  }));

  let starPointer = null;
  let starFramePending = false;
  const movingStars = new Set();

  function updateStarPointer() {
    starFramePending = false;
    const nudges = new Map();
    if (starPointer && !reducedMotion.matches) {
      const radius = 58;
      const { x: mouseX, y: mouseY } = starPointer;
      for (const [field, stars] of starFields) {
        const bounds = field.getBoundingClientRect();
        if (mouseX < bounds.left - radius || mouseX > bounds.right + radius ||
            mouseY < bounds.top - radius || mouseY > bounds.bottom + radius) continue;

        const width = field.clientWidth;
        const height = field.clientHeight;
        const centerX = bounds.left + bounds.width / 2;
        const centerY = bounds.top + bounds.height / 2;
        const cssTransform = getComputedStyle(field).transform;
        const transform = new DOMMatrixReadOnly(cssTransform === 'none' ? undefined : cssTransform);
        const inverse = transform.inverse();
        const drift = parseFloat(field.style.getPropertyValue('--field-drift')) || 0;
        const spreading = 1 - Number(field.style.getPropertyValue('--light-arrival') || '1');

        stars.forEach((point, index) => {
          const localX = (point.x - .5) * width + point.offsetX * spreading;
          const localY = (point.y - .5) * height + point.depth * drift + point.offsetY * spreading;
          const dx = centerX + transform.a * localX + transform.c * localY - mouseX;
          const dy = centerY + transform.b * localX + transform.d * localY - mouseY;
          const distance = Math.hypot(dx, dy);
          if (distance >= radius) return;
          const force = 23 * (1 - distance / radius) ** 1.55;
          const direction = distance > .5 ? Math.atan2(dy, dx) : index * 2.4;
          const x = Math.cos(direction) * force;
          const y = Math.sin(direction) * force;
          nudges.set(point.star, [inverse.a * x + inverse.c * y, inverse.b * x + inverse.d * y]);
        });
      }
    }

    for (const star of movingStars) {
      if (nudges.has(star)) continue;
      star.style.removeProperty('translate');
      star.removeAttribute('data-repelled');
      movingStars.delete(star);
    }
    for (const [star, [x, y]] of nudges) {
      star.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      star.setAttribute('data-repelled', '');
      movingStars.add(star);
    }
  }

  function requestStarFrame() {
    if (starFramePending) return;
    starFramePending = true;
    requestAnimationFrame(updateStarPointer);
  }

  function clearStarPointer() {
    starPointer = null;
    requestStarFrame();
  }

  career.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
    starPointer = { x: event.clientX, y: event.clientY };
    requestStarFrame();
  }, { passive: true });
  career.addEventListener('pointerleave', clearStarPointer);
  window.addEventListener('blur', clearStarPointer);
  reducedMotion.addEventListener('change', clearStarPointer);

  const fragment = `
    precision highp float;
    uniform vec2 uSize;
    uniform float uScene;
    uniform float uTravel;
    uniform float uValleyLight;
    uniform float uRefractionPulse;
    uniform vec4 uExplore;
    uniform float uPointerLight;
    uniform float uTool;
    uniform float uScrollFlip;

    mat2 rotate(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, -s, s, c);
    }

    float sculpture(vec3 p) {
      p.yz = rotate(uScrollFlip) * p.yz;
      float side = p.x < 0. ? -1. : 1.;
      p.x -= side * uExplore.w * .43;
      float halfSpace = -side * p.x;
      p.z -= side * uExplore.w * .18;
      p.xy = rotate(side * uExplore.w * .11) * p.xy;
      p.xz = rotate(uExplore.z * .76 + side * uExplore.w * .16) * p.xz;
      float phase = uScene;
      float secondOffset = (phase - 1.) * 2.;
      float thirdOffset = (phase - 2.) * 2.;
      float second = exp(-secondOffset * secondOffset);
      float third = exp(-thirdOffset * thirdOffset);
      float finalForm = smoothstep(2.35, 3., phase);
      p.xy = rotate(-.38 + phase*.56) * p.xy;
      p.xz = rotate(.27 + phase*.49 + sin(uTravel*6.283)*.10) * p.xz;
      p.yz = rotate(.34 - second*.52 + third*.32) * p.yz;
      p.x *= 1. - second*.24 + third*.16;
      p.y *= 1. + second*.08 - third*.1;
      float angle = atan(p.y, p.x);
      float distanceToAxis = length(p.xy);
      float ring = .73 + .10*sin(3.*angle + phase*1.8) + .055*cos(5.*angle - phase);
      ring -= second*.17;
      float depth = (.14 + third*.12)*sin(2.*angle + phase) + .065*cos(3.*angle);
      float thickness = .227 + (.080 + second*.050)*sin(2.*angle + phase*1.5) + .032*cos(angle*5.);
      float loop = length(vec2(distanceToAxis - ring, (p.z - depth)*1.03)) - thickness;
      float bead = length(p*vec3(.92,1.1,1.)) - .76 + .07*cos(p.x*4.5+p.z*2.0)*cos(p.y*6.4);
      float form = mix(loop, bead, finalForm);
      if (uExplore.w < .002) return form * .76;
      float bevel = .055 * uExplore.w;
      vec2 corner = max(vec2(form,halfSpace) + bevel,0.);
      return (min(-bevel,max(form,halfSpace)) + length(corner)) * .76;
    }

    vec3 normalAt(vec3 p) {
      vec2 e = vec2(.0021,0.);
      return normalize(vec3(sculpture(p+e.xyy)-sculpture(p-e.xyy),
                            sculpture(p+e.yxy)-sculpture(p-e.yxy),
                            sculpture(p+e.yyx)-sculpture(p-e.yyx)));
    }

    float lightBand(vec3 direction, vec3 axis, vec3 lateral, vec2 width) {
      vec3 across = normalize(cross(axis,lateral));
      vec2 point = vec2(dot(direction,lateral),dot(direction,across)) / width;
      return exp(-dot(point,point)) * smoothstep(.15,.79,dot(axis,direction));
    }

    vec3 studio(vec3 direction) {
      vec3 cold = vec3(.37,.52,.92);
      vec3 pearl = vec3(.85,.92,1.);
      vec3 lilac = vec3(.67,.43,.85);
      vec3 blueStrip = normalize(vec3(-.71,.37,.61));
      vec3 top = normalize(vec3(.24,.85,.48));
      vec3 rim = normalize(vec3(.74,-.15,-.66));
      vec3 fromBelow = normalize(vec3(-.11,-.93,.35));
      vec3 ambient = mix(vec3(.012,.016,.032),vec3(.095,.13,.24),clamp(.53+.47*direction.y,0.,1.));
      ambient += pearl*lightBand(direction,blueStrip,normalize(cross(blueStrip,vec3(0.,1.,0.))),vec2(.115,.63))*1.35;
      ambient += pearl*lightBand(direction,top,normalize(cross(top,vec3(0.,0.,1.))),vec2(.48,.18))*1.95;
      ambient += pearl*lightBand(direction,blueStrip,normalize(cross(blueStrip,vec3(0.,1.,0.))),vec2(.031,.51))*2.3;
      ambient += vec3(.85,.74,1.)*pow(max(dot(direction,normalize(vec3(.59,-.4,.7))),0.),74.)*.81;
      ambient += cold*pow(max(dot(direction,rim),0.),8.)*.84;
      ambient += lilac*pow(max(dot(direction,fromBelow),0.),13.)*.72;
      float line = (direction.y+.25)*14.;
      ambient += cold*exp(-line*line)*.20;
      return ambient;
    }

    float hash(vec2 p) { return fract(sin(dot(p,vec2(41.23,289.71)))*47387.51); }

    vec3 valleyLight(vec3 direction, vec2 offset) {
      vec2 angle = vec2(atan(direction.x,direction.z)*.15915+.5, direction.y);
      vec2 grid = angle*vec2(62.,32.) + offset;
      vec2 cell = floor(grid);
      float seed = hash(cell);
      vec2 point = vec2(hash(cell+5.2),hash(cell+9.1))*.63+.185;
      vec2 difference = fract(grid)-point;
      float distance = dot(difference,difference);
      float foreground = .22 + .78*exp(-abs(direction.y+.25)*3.9);
      float intensity = foreground*step(.40,seed)*(.67*exp(-distance*126.) + .30*exp(-distance*37.));
      vec3 hue = mix(vec3(.35,.88,.87),vec3(.83,.58,1.),hash(cell+2.3));
      return hue*intensity;
    }

    vec3 shade(vec3 p, vec3 ray) {
      vec3 n = normalAt(p);
      float facing = clamp(dot(-ray,n),0.,1.);
      float fresnel = .08 + .92*pow(1.-facing,3.6);
      vec3 reflection = reflect(ray,n);
      vec3 reflectColor = studio(reflection);
      vec3 bent = refract(ray,n,.68);
      float distanceInGlass = .014;
      float previous = .006;
      for(int i=0; i<18; ++i) {
        float gap = sculpture(p+bent*distanceInGlass);
        if(i>0 && gap > 0.) {
          for(int step=0; step<4; ++step) {
            float middle = (previous+distanceInGlass)*.5;
            if(sculpture(p+bent*middle) > 0.) distanceInGlass=middle;
            else previous=middle;
          }
          break;
        }
        previous = distanceInGlass;
        distanceInGlass += clamp(-gap*1.4,.018,.13);
      }
      vec3 exitNormal = normalAt(p+bent*distanceInGlass);
      vec3 glassRay = refract(bent,-exitNormal,1.45);
      if(dot(glassRay,glassRay)<.08) glassRay = reflect(bent,exitNormal);
      vec3 transmitted = mix(studio(bent),studio(normalize(glassRay)),.52);
      vec3 separation = normalize(glassRay + exitNormal*.065);
      transmitted.r = mix(transmitted.r,studio(separation).r,.45);
      transmitted.b = mix(transmitted.b,studio(normalize(glassRay-exitNormal*.086)).b,.62);
      float glow = pow(max(dot(normalize(p+vec3(.14,.22,.54)),normalize(vec3(-.56,.49,.62))),0.),2.);
      float seam = pow(.5+.5*sin(p.z*9.+p.x*4.-p.y*6.),6.);
      vec3 tint = mix(vec3(.14,.24,.51),vec3(.40,.25,.52),clamp(uScene/3.,0.,1.));
      vec3 color = reflectColor*(.38+.75*fresnel) + transmitted*(.58-.26*fresnel);
      color += tint*(.10+.25*glow+.13*seam*facing);
      color += vec3(.54,.69,.94)*fresnel*.28;
      if(uValleyLight > .005) {
        vec3 pinpricks = valleyLight(reflection,vec2(0.))*(.42+fresnel*1.45);
        pinpricks += valleyLight(normalize(bent+p*.39),vec2(3.7,6.1))*.31;
        vec3 rimHue = mix(vec3(.35,.84,.82),vec3(.77,.59,.96),smoothstep(-.35,.65,reflection.y));
        color += (pinpricks+rimHue*fresnel*.25)*uValleyLight;
      }
      if (uRefractionPulse > .005) {
        vec3 rayThroughGlass = normalize(glassRay);
        vec3 beam = normalize(vec3(.72,.37,.65));
        float band = lightBand(rayThroughGlass,beam,normalize(cross(beam,vec3(0.,1.,0.))),vec2(.22,.43));
        vec3 spectrum = mix(vec3(.35,.88,.87),vec3(.83,.58,1.),smoothstep(-.16,.43,rayThroughGlass.y));
        color += spectrum*uRefractionPulse*(band*1.15 + fresnel*.30);
      }
      if (uPointerLight > .005) {
        vec3 pointer = normalize(vec3(.28 + uExplore.x * .82, .30 + uExplore.y * .74, .83));
        vec3 refracted = normalize(glassRay);
        float movingBand = lightBand(refracted,pointer,normalize(cross(pointer,vec3(0.,1.,0.))),vec2(.17,.52));
        vec2 offset = p.xy - uExplore.xy * .50;
        float localLight = exp(-dot(offset,offset)*3.2);
        color += mix(vec3(.48,.97,.91),vec3(.79,.58,1.),smoothstep(-.5,.62,refracted.y))
          * uPointerLight * (movingBand * 1.85 + localLight * fresnel * .60);
      }
      if (uExplore.w > .005) {
        vec3 fromCore = normalize(-p);
        float inner = max(0.,dot(n,fromCore));
        float bevelLight = inner * (.4 + .6*max(0.,dot(normalize(glassRay),fromCore)));
        float edge = exp(-abs(abs(p.x)-.43*uExplore.w)*12.);
        vec3 cutTint = mix(vec3(.31,.90,.86),vec3(.69,.49,.93),smoothstep(-.18,.27,p.z));
        color += cutTint*uExplore.w*(.27*bevelLight + .37*edge*fresnel);
      }
      if (uTool >= 0.) {
        for (int lane=0; lane<3; ++lane) {
          float index = float(lane);
          float tilt = .24 + (index-1.)*.22 + uExplore.x*.22*uPointerLight;
          float height = (index-1.)*.27 + uExplore.y*.24*uPointerLight;
          float path = p.y - p.x*tilt - height + .17*sin(p.x*2.35+index*.8);
          float active = 1. - step(.5,abs(uTool-index));
          float filament = exp(-1400.*path*path)*.69+exp(-260.*path*path)*.19;
          vec3 hue = mix(vec3(.36,.98,.89),vec3(.82,.59,1.),index*.5);
          color += hue * filament * (.28 + .92*active) * (.62 + facing*.38);
        }
      }
      color = color / (color + .63);
      return pow(color,vec3(.83));
    }

    void main() {
      vec2 uv=(gl_FragCoord.xy-uSize*.5)/min(uSize.x,uSize.y);
      float orbit = uExplore.z * .30;
      float rise = sin(uExplore.z * 1.25) * .12 * uExplore.w;
      vec3 eye = vec3(sin(orbit)*1.2,rise,3.3-uExplore.w*.22);
      vec3 forward = normalize(-eye);
      vec3 right = normalize(cross(forward,vec3(0.,1.,0.)));
      vec3 up = cross(right,forward);
      vec3 ray = normalize(forward*1.11 + right*uv.x + up*uv.y);
      float depth=1.65;
      bool hit=false;
      for(int i=0; i<78; ++i) {
        float gap=sculpture(eye+ray*depth);
        if(gap<.003){ hit=true; break; }
        depth += max(gap,.003);
        if(depth>5.1) break;
      }
      if(!hit) {
        vec3 closest = eye - ray * dot(eye,ray);
        float distanceSquared = dot(closest,closest);
        float radius = .086 * uExplore.w;
        float halo = .37 * exp(-distanceSquared*19.) * uExplore.w;
        float surface = sqrt(max(0.,radius*radius-distanceSquared));
        if (surface > 0.) {
          vec3 normal = normalize(closest - ray*surface);
          float key = pow(max(0.,dot(normal,normalize(vec3(-.52,.53,.68)))),2.4);
          vec3 core = mix(vec3(.25,.76,.82),vec3(.93,1.,.99),key*.74 + .20);
          gl_FragColor=vec4(core,1.);
        } else {
          gl_FragColor=vec4(.36,.92,1.,halo);
        }
        return;
      }
      gl_FragColor=vec4(shade(eye+ray*depth,ray),1.);
    }
  `;

  function createPainter(canvas) {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return null;
    function shader(type, source) {
      const handle = gl.createShader(type);
      gl.shaderSource(handle, source);
      gl.compileShader(handle);
      if (!gl.getShaderParameter(handle, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(handle));
      return handle;
    }
    const program = gl.createProgram();
    const vertex = shader(gl.VERTEX_SHADER, 'attribute vec2 aPosition; void main(){gl_Position=vec4(aPosition,0.,1.);}');
    const pixel = shader(gl.FRAGMENT_SHADER, fragment);
    gl.attachShader(program, vertex);
    gl.attachShader(program, pixel);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(pixel);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const geometry = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, geometry);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    gl.useProgram(program);
    const aPosition = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(aPosition);
    gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
    const size = gl.getUniformLocation(program, 'uSize');
    const scene = gl.getUniformLocation(program, 'uScene');
    const travel = gl.getUniformLocation(program, 'uTravel');
    const valleyLight = gl.getUniformLocation(program, 'uValleyLight');
    const refractionPulse = gl.getUniformLocation(program, 'uRefractionPulse');
    const explore = gl.getUniformLocation(program, 'uExplore');
    const pointerLight = gl.getUniformLocation(program, 'uPointerLight');
    const tool = gl.getUniformLocation(program, 'uTool');
    const scrollFlip = gl.getUniformLocation(program, 'uScrollFlip');

    let previousFrame;
    return (scenePosition, sceneTravel, reflectionStrength, flash, view) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const maxPixels = innerWidth <= 860 ? 175000 : 440000;
      const pixelRatio = Math.min(devicePixelRatio || 1, 1.4, Math.sqrt(maxPixels / (width * height)));
      const targetWidth = Math.max(1, Math.round(width * pixelRatio));
      const targetHeight = Math.max(1, Math.round(height * pixelRatio));
      const frame = [targetWidth, targetHeight, scenePosition, sceneTravel, reflectionStrength, flash, ...view];
      if (previousFrame && frame.every((value, index) => value === previousFrame[index])) return;
      previousFrame = frame;
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }
      gl.viewport(0, 0, targetWidth, targetHeight);
      gl.uniform2f(size, targetWidth, targetHeight);
      gl.uniform1f(scene, scenePosition);
      gl.uniform1f(travel, sceneTravel);
      gl.uniform1f(valleyLight, reflectionStrength);
      gl.uniform1f(refractionPulse, flash);
      const [x, y, angle, openness, light, selectedTool, flip] = view;
      gl.uniform4f(explore, x, y, angle, openness);
      gl.uniform1f(pointerLight, light);
      gl.uniform1f(tool, selectedTool);
      gl.uniform1f(scrollFlip, flip);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  const neutralView = [0, 0, 0, 0, 0, -1, 0];
  function sculpture(artwork) {
    const canvas = artwork.querySelector('canvas');
    let paint;
    let initialized = false;
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      paint = null;
      artwork.dataset.renderer = 'static';
    });
    return (visible, pose, motion, light, flash = 0, view = neutralView) => {
      if (!visible) return;
      if (!initialized) {
        initialized = true;
        try { paint = createPainter(canvas); } catch (error) { console.warn('Using the static sculpture.', error); }
        artwork.dataset.renderer = paint ? 'webgl' : 'static';
      }
      if (paint) paint(pose, motion, light, flash, view);
    };
  }

  const drawIntro = sculpture(introArt);
  const drawExperience = sculpture(experienceArt);
  function carryValleyLight(progress, glass, landingTop, height, stacked) {
    const fadeStart = stacked ? .95 : .87;
    const opacity = smoothstep(0, .15, progress) * (1 - smoothstep(fadeStart, 1, progress));
    valleyLights.style.setProperty('--light-opacity', String(opacity));
    if (opacity === 0) return;

    valleyPoints.forEach((point, index) => {
      const [rimX, rimY] = rimPoints[index];
      const sourceX = stacked ? innerWidth - 10 - index * 3 : innerWidth * (.83 + index * .027);
      const sourceY = height * (.33 + index * .037);
      const targetX = glass.left + glass.width * rimX;
      const targetY = landingTop + glass.height * rimY;
      const y = sourceY + (targetY - sourceY) * progress;
      // On stacked layouts, the points stay in the gutter until they reach the glass.
      const approach = stacked
        ? smoothstep(0, glass.height * rimY * .66, y - glass.top)
        : smoothstep(.04, 1, progress);
      const x = sourceX + (targetX - sourceX) * approach;
      const trailAngle = Math.atan2(targetY - sourceY, (targetX - sourceX) * (stacked && approach === 0 ? 0 : 1));
      point.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      point.style.setProperty('--trail-angle', `${trailAngle}rad`);
      point.style.setProperty('--trail-length', `${15 + index * 3}px`);
    });
  }

  function chapterBridge(first, second, sectionTop, height, stacked, name) {
    const enter = height * .90;
    const arrive = height * .15;
    const traveled = enter - sectionTop;
    const progress = clamp(traveled / (enter - arrive), 0, 1);
    if (progress === 0 || progress === 1) return null;
    return {
      name,
      progress,
      sourceX: first.left + first.width * .5,
      sourceY: first.top + first.height * .5 + traveled,
      targetX: second.left + second.width * .5,
      targetY: second.top + second.height * .5 - (sectionTop - arrive),
      seamY: sectionTop - height * .042,
      gutterX: stacked ? innerWidth - 15 : null
    };
  }

  function trailPoint(scene, phase, lane) {
    const pace = clamp(phase, 0, 1);
    const out = smoothstep(0, .45, pace);
    const incoming = smoothstep(.55, 1, pace);
    const bend = Math.sin(pace * Math.PI) * lane;
    const x = scene.gutterX === null
      ? scene.sourceX + (scene.targetX - scene.sourceX) * smoothstep(.1, .94, pace)
      : scene.sourceX + (scene.gutterX - scene.sourceX) * smoothstep(0, .32, pace)
        + (scene.targetX - scene.gutterX) * smoothstep(.61, 1, pace);
    const y = scene.sourceY + (scene.seamY - scene.sourceY) * out + (scene.targetY - scene.seamY) * incoming;
    return [x - (scene.gutterX === null ? 0 : bend * .37), y + bend];
  }

  function paintBridge(scene, height) {
    if (!bridgePainter || !scene) {
      bridge.hidden = true;
      delete bridge.dataset.transition;
      return;
    }
    const width = innerWidth;
    const scale = Math.min(devicePixelRatio || 1, 1.35);
    const pixelWidth = Math.round(width * scale);
    const pixelHeight = Math.round(height * scale);
    if (bridge.width !== pixelWidth) bridge.width = pixelWidth;
    if (bridge.height !== pixelHeight) bridge.height = pixelHeight;
    bridge.hidden = false;
    bridge.dataset.transition = scene.name;
    const ctx = bridgePainter;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const alpha = smoothstep(0, .16, scene.progress) * (1 - smoothstep(.87, 1, scene.progress));
    const towardContact = scene.name === 'experience-contact';
    const lanes = towardContact ? [-30, -12, 0, 17, 32] : [-17, 0, 16];

    ctx.save();
    ctx.lineCap = 'round';
    lanes.forEach((lane, index) => {
      const head = clamp(scene.progress * 1.13 - index * .033, 0, 1);
      const tail = Math.max(0, head - (towardContact ? .16 : .28));
      const point = trailPoint(scene, head, lane);
      const hue = index % 2 ? '203, 174, 247' : '139, 232, 225';
      for (let segment = 1; segment <= 10; segment++) {
        const a = trailPoint(scene, tail + (head - tail) * (segment - 1) / 10, lane);
        const b = trailPoint(scene, tail + (head - tail) * segment / 10, lane);
        ctx.beginPath();
        ctx.moveTo(...a);
        ctx.lineTo(...b);
        ctx.lineWidth = index === 1 ? 1.25 : .75;
        ctx.strokeStyle = `rgba(${hue},${alpha * (segment / 10) ** 1.7 * .55})`;
        ctx.stroke();
      }
      const radius = index === 1 ? 2.25 : 1.45;
      ctx.shadowBlur = 11;
      ctx.shadowColor = `rgb(${hue})`;
      ctx.fillStyle = `rgba(${hue},${alpha * .96})`;
      ctx.beginPath();
      ctx.arc(...point, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    });
    ctx.restore();
  }

  let chapter = 'home';
  let readingIndex = -1;
  let selectedExperience = -1;
  let expanded = false;
  let openFrom = 0;
  let openStarted = -Infinity;
  let openness = 0;
  let angle = 0;
  let hit = { x: 0, y: 0 };
  let lensHit = { x: 0, y: 0 };
  let lensHover = false;
  let lensTouchedAt = -Infinity;
  let selectedTool = 0;
  let hover = false;
  let touchedAt = -Infinity;
  let drag = null;
  let suppressClick = false;

  function selectExperience(index) {
    selectedExperience = index;
    options.forEach((button, position) => {
      const active = position === index;
      button.setAttribute('aria-pressed', String(active));
      experienceItems[position].hidden = index >= 0 && !active;
      lightPaths[position].toggleAttribute('data-active', active);
    });
    requestFrame();
  }

  function expandSculpture() {
    openFrom = openness;
    openStarted = performance.now();
    expanded = !expanded;
    sculptureControl.setAttribute('aria-expanded', String(expanded));
    sculptureControl.firstElementChild.textContent = expanded ? '收起玻璃雕塑' : '展开玻璃雕塑';
    sculptureHelp.hidden = !expanded;
    if (expanded && selectedExperience < 0) selectExperience(0);
    requestFrame();
  }

  function pointOnArt(event, artwork) {
    const bounds = artwork.getBoundingClientRect();
    const x = clamp((event.clientX - bounds.left) / bounds.width, 0, 1);
    const y = clamp((event.clientY - bounds.top) / bounds.height, 0, 1);
    return { x: x * 2 - 1, y: 1 - y * 2 };
  }

  function placeGlint(artwork, point, intensity) {
    artwork.style.setProperty('--pointer-light', String(intensity));
    artwork.style.setProperty('--hit-x', `${(point.x + 1) * 50}%`);
    artwork.style.setProperty('--hit-y', `${(1 - point.y) * 50}%`);
  }

  function showTool(index) {
    selectedTool = index;
    toolButtons.forEach((button, position) => button.setAttribute('aria-pressed', String(position === index)));
    trackLights.forEach((track, position) => track.toggleAttribute('data-active', position === index));
    toolDescription.textContent = toolDetails[index];
    requestFrame();
  }

  toolButtons.forEach((button, index) => button.addEventListener('click', () => showTool(index)));
  introArt.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    lensHit = pointOnArt(event, introArt);
    lensHover = true;
    requestFrame();
  });
  introArt.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse') return;
    lensHit = pointOnArt(event, introArt);
    lensTouchedAt = performance.now();
    requestFrame();
  });
  introArt.addEventListener('pointerleave', () => { lensHover = false; requestFrame(); });

  function updatePaths(artBounds, stacked, amount) {
    experienceLayout.style.setProperty('--paths-opacity', String(amount));
    if (amount === 0) return;
    const bounds = experienceLayout.getBoundingClientRect();
    const coreX = artBounds.left + artBounds.width * .5 - bounds.left;
    const coreY = artBounds.top + artBounds.height * .5 - bounds.top;
    lightPaths.forEach((path, index) => {
      const target = options[index].getBoundingClientRect();
      const x = target.left - bounds.left + target.width * .5;
      const y = target.top - bounds.top + (stacked ? -2 : target.height + 1);
      const bendX = coreX + (x - coreX) * .52;
      const sides = index === 0 ? -1 : 1;
      const wing = coreX + sides * Math.min(122, artBounds.width * .36);
      const bendY = coreY + artBounds.height * .27;
      const curve = stacked
        ? `C ${coreX} ${coreY + 21}, ${wing} ${coreY + 23}, ${wing} ${bendY} S ${x} ${y - 11}, ${x} ${y}`
        : `C ${bendX} ${coreY}, ${bendX} ${y}, ${x} ${y}`;
      path.setAttribute('d', `M ${coreX} ${coreY} ${curve}`);
    });
  }

  options.forEach((button, index) => button.addEventListener('click', () => {
    selectExperience(index);
    if (!expanded) expandSculpture();
  }));
  sculptureControl.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    hit = pointOnArt(event, experienceArt);
    if (event.pointerType !== 'mouse') touchedAt = performance.now();
    if (expanded) drag = { id: event.pointerId, x: event.clientX, y: event.clientY, angle };
    requestFrame();
  });
  sculptureControl.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse' || drag?.id === event.pointerId) hit = pointOnArt(event, experienceArt);
    hover = event.pointerType === 'mouse';
    if (drag?.id === event.pointerId) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!suppressClick && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        suppressClick = true;
        sculptureControl.setPointerCapture(event.pointerId);
        sculptureControl.setAttribute('data-dragging', '');
      }
      if (suppressClick) {
        angle = clamp(drag.angle + dx * .009, -.95, .95);
        if (event.pointerType !== 'mouse') touchedAt = performance.now();
      }
    }
    requestFrame();
  });
  sculptureControl.addEventListener('pointerleave', () => { hover = false; requestFrame(); });
  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    sculptureControl.addEventListener(eventName, event => {
      if (drag?.id === event.pointerId) drag = null;
      sculptureControl.removeAttribute('data-dragging');
      if (eventName === 'pointercancel') {
        touchedAt = -Infinity;
        requestFrame();
      }
    });
  }
  sculptureControl.addEventListener('click', event => {
    if (suppressClick && event.detail > 0) { suppressClick = false; return; }
    expandSculpture();
  });
  sculptureControl.addEventListener('keydown', event => {
    if (!expanded || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    angle = clamp(angle + (event.key === 'ArrowRight' ? .22 : -.22), -.95, .95);
    requestFrame();
  });

  function focusContact(row) {
    contactList.style.setProperty('--contact-line-y', `${row.offsetTop + row.offsetHeight}px`);
    contactList.setAttribute('data-active', '');
  }

  for (const row of contact.querySelectorAll('.contact-row')) {
    const spark = row.querySelector('.contact-travel');
    let animation;
    const runLight = () => {
      if (reducedMotion.matches) return;
      animation?.cancel();
      animation = spark.animate([
        { transform: 'scaleX(0)', opacity: 1 },
        { transform: 'scaleX(1)', opacity: 1, offset: .68 },
        { transform: 'scaleX(1)', opacity: 0 }
      ], { duration: 315, easing: 'ease-out' });
    };
    row.addEventListener('pointerenter', () => focusContact(row));
    row.addEventListener('focus', () => focusContact(row));
    row.addEventListener('pointerdown', event => {
      if (event.isPrimary && event.button === 0) {
        focusContact(row);
        runLight();
      }
    });
    row.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.repeat) runLight(); });
  }
  contactList.addEventListener('pointerleave', () => {
    const focused = contactList.querySelector(':focus-visible');
    if (focused) focusContact(focused);
  });

  experience.setAttribute('data-interactive', '');
  let litAt = -Infinity;
  let framePending = false;
  function requestFrame() {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(render);
  }

  function render(timestamp) {
    framePending = false;
    if (starPointer) requestStarFrame();
    const height = innerHeight;
    const calm = reducedMotion.matches;
    const introTop = intro.getBoundingClientRect().top;
    const experienceTop = experience.getBoundingClientRect().top;
    const contactTop = contact.getBoundingClientRect().top;
    const marker = Math.min(height * .30, 220);
    let active = 'home';
    for (const [id, top] of [[intro.id, introTop], [experience.id, experienceTop], [contact.id, contactTop]]) {
      if (top <= marker) active = id;
    }
    if (active !== chapter) {
      chapterLinks.get(chapter)?.removeAttribute('aria-current');
      chapterLinks.get(active)?.setAttribute('aria-current', 'location');
      header.dataset.chapter = chapter = active;
    }
    if (introTop >= height) {
      valleyLights.style.setProperty('--light-opacity', '0');
      paintBridge(null);
      readingIndex = -1;
      return;
    }

    const arrival = 1 - introTop / height;
    const stacked = stackedLayout.matches;
    const introBounds = introArt.getBoundingClientRect();
    const experienceBounds = experienceArt.getBoundingClientRect();
    const itemBounds = experienceItems.map(item => item.getBoundingClientRect());
    const contactArrival = 1 - contactTop / height;
    const introVisible = introBounds.top < height && introBounds.bottom > 0;
    const experienceVisible = experienceBounds.top < height && experienceBounds.bottom > 0;

    const landingTop = height * (stacked ? .56 : .49);
    const landing = introTop + landingTop - introBounds.top;
    const launch = height * .76;
    const flight = calm ? 0 : clamp((launch - introTop) / Math.max(1, launch - landing), 0, 1);
    carryValleyLight(flight, introBounds, landingTop, height, stacked);
    const settle = calm ? 1 : smoothstep(.2, 1.03, arrival);
    const reflected = smoothstep(.70, 1, flight);
    const reflection = calm ? .38 : .16 + .84 * reflected * (1 - .70 * smoothstep(.12, .61, (landingTop - introBounds.top) / height));
    if (introVisible) {
      introStars.style.setProperty('--field-drift', `${calm ? 0 : (1 - flight) * 29}px`);
      introStars.style.setProperty('--field-surge', String(calm ? 0 : reflected * .16));
    }
    const lensAge = timestamp - lensTouchedAt;
    const lensLight = lensHover ? 1 : 1 - smoothstep(100, 470, lensAge);
    const introDepth = height - introBounds.top;
    const introHeight = Math.max(1, Math.min(height, introBounds.height));
    const rotationStart = Math.min(introHeight * .52, height * .30);
    const rotationEnd = Math.min(height * .85, rotationStart + Math.max(introHeight * .90, height * .42));
    const rotation = calm ? 0 : smoothstep(rotationStart, rotationEnd, introDepth);
    const yaw = rotation * 1.37;
    const pitch = Math.sin(rotation * Math.PI) * .22;
    drawIntro(introVisible, -.24 * (1 - settle), calm ? 0 : settle * .22, reflection,
      0, [lensHit.x, lensHit.y, yaw, 0, lensLight, selectedTool, pitch]);
    introArt.style.setProperty('--intro-yaw', `${yaw}rad`);
    introArt.style.setProperty('--intro-pitch', `${pitch}rad`);
    placeGlint(introArt, lensHit, lensLight);
    if (introVisible && lensAge < 470) requestFrame();

    const readingLine = height * (stacked ? .54 : .52);
    const inReadingBand = itemBounds.findLastIndex(bounds => bounds.top <= readingLine && bounds.bottom > height * .12);
    const currentItem = selectedExperience >= 0 ? selectedExperience : inReadingBand;
    if (readingIndex !== currentItem) {
      readingIndex = currentItem;
      litAt = timestamp;
    }
    const elapsed = timestamp - litAt;
    const flash = calm || currentItem < 0 ? 0 : smoothstep(0, 95, elapsed) * (1 - smoothstep(115, 500, elapsed));
    experienceItems.forEach((item, index) => {
      const current = index === currentItem;
      item.style.setProperty('--experience-glow', String(current ? .73 + .27 * flash : .16));
      item.style.setProperty('--experience-flash', String(current ? flash : 0));
    });
    if (!calm && currentItem >= 0 && elapsed < 500) requestFrame();
    const artDepth = height - experienceBounds.top;
    const artHeight = Math.max(1, Math.min(height, experienceBounds.height));
    const artEntry = artDepth / artHeight;
    const flipStart = Math.min(artHeight * .64, height * .33);
    const flipEnd = Math.min(height * .84, flipStart + Math.max(artHeight * .95, height * .4));
    const flipProgress = calm ? 0 : smoothstep(flipStart, flipEnd, artDepth);
    const secondArrival = itemBounds[1].height ? 1 - itemBounds[1].top / height : 0;
    const turn = calm ? 0 : stacked ? smoothstep(.64, 1.5, artEntry) : smoothstep(.20, .68, secondArrival);
    const openingAge = timestamp - openStarted;
    const openingGlint = calm || !expanded ? 0
      : smoothstep(45, 155, openingAge) * (1 - smoothstep(170, 510, openingAge));
    const flipGlint = Math.sin(Math.PI * flipProgress);
    const glassFlash = Math.max(experienceVisible && !stacked ? flash : 0, openingGlint * .64);
    if (experienceVisible) {
      experienceStars.style.setProperty('--field-drift', `${(flipProgress - .5) * (calm ? 0 : 23)}px`);
      experienceStars.style.setProperty('--field-surge', String(flipGlint * .18 + openingGlint * .46));
    }
    const changed = calm ? 1 : 1 - (1 - clamp(openingAge / 520, 0, 1)) ** 3;
    openness = openFrom + ((expanded ? 1 : 0) - openFrom) * changed;
    const touchAge = timestamp - touchedAt;
    const light = hover ? 1 : 1 - smoothstep(125, 530, touchAge);
    const view = [hit.x, hit.y, angle * openness, openness, light, -1, flipProgress * Math.PI];
    drawExperience(experienceVisible, 1.87 + .33 * turn * (1 - openness), .24 * turn * (1 - openness),
      .16 + .53 * turn + openingGlint * .53, glassFlash, view);
    experienceArt.style.setProperty('--core-light', String(openness));
    experienceArt.style.setProperty('--shell-gap', `${openness * 33}px`);
    experienceArt.style.setProperty('--scroll-flip', `${flipProgress * 180}deg`);
    experienceArt.style.setProperty('--shell-view', `${angle * openness * 47}deg`);
    placeGlint(experienceArt, hit, light);
    updatePaths(experienceBounds, stacked, smoothstep(.26, .84, openness) * (expanded ? 1 : .75));
    if (experienceVisible && ((!calm && openingAge < 520) || touchAge < 530)) requestFrame();
    experienceArt.style.setProperty('--experience-flash', String(glassFlash));
    experienceArt.style.setProperty('--experience-turn', `${28 + 17 * turn}deg`);
    experienceArt.style.setProperty('--experience-reflection', String(turn));

    const gather = calm ? 1 : smoothstep(.08, .75, contactArrival);
    const contactGlow = calm ? .68 : .75 * smoothstep(.04, .27, contactArrival);
    contactLights.style.setProperty('--light-arrival', String(gather));
    contactLights.style.setProperty('--light-opacity', String(contactGlow));
    contactStars.style.setProperty('--gathered', String(gather));
    const passage = calm ? null
      : chapterBridge(experienceBounds, contactLights.getBoundingClientRect(), contactTop, height, stacked, 'experience-contact')
        ?? chapterBridge(introBounds, experienceBounds, experienceTop, height, stacked, 'intro-experience');
    paintBridge(passage, height);

    const towardExperience = smoothstep(0, 1, 1 - experienceTop / height);
    const towardContact = smoothstep(0, 1, contactArrival);
    stage.style.setProperty('--stage-hue', String(210 - 12 * towardExperience + 25 * towardContact));
  }
  window.addEventListener('scroll', requestFrame, { passive: true });
  window.addEventListener('resize', requestFrame);
  window.addEventListener('pageshow', requestFrame);
  reducedMotion.addEventListener('change', requestFrame);
  showTool(0);
  if (stackedLayout.matches) selectExperience(0);
  requestFrame();
})();
