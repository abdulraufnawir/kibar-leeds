import {depthMask} from './depth.js';
import * as THREE from './vendor/three.module.min.js';

export function createScene(city, overlay) {
  const renderer = new THREE.WebGLRenderer({antialias:true});
  const canvas = renderer.domElement;
  canvas.className = 'skyline autumn';
  overlay.before(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45,1,1,1600);
  camera.position.z = 1000;
  const source = document.createElement("canvas");
  source.width = city.naturalWidth;
  source.height = city.naturalHeight;
  source.getContext("2d").drawImage(city,0,0);
  const texture = new THREE.CanvasTexture(source);
  texture.needsUpdate = true;
  const uniforms = {
    masks:{value:new THREE.CanvasTexture(depthMask())}, travel:{value:new THREE.Vector2()}, art:{value:texture}, crop:{value:new THREE.Vector4()},
    time:{value:0}, evening:{value:0}
  };
  // Sample the artwork in its original coordinate system at every breakpoint.
  scene.background = new THREE.Color(0xfff8ea);
  const landscape = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms, depthWrite:false,
    vertexShader:`varying vec2 pos;
      void main(){pos=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,.9999,1.);}`,
    fragmentShader:`uniform sampler2D art,masks;
      uniform vec2 travel;
      vec2 uvAt(vec2 p){return vec2(p.x/1962.,1.-p.y/802.);}
      // Reverse-project each depth plane around the vanishing point under the arch.
      vec2 plane(vec2 p,float depth){
        vec2 center=vec2(1390.,560.);
        return center+(p-center)/(1.+travel.y*depth)+vec2(travel.x*depth,0.);
      }
      uniform vec4 crop;
      uniform float time,evening;
      varying vec2 pos;
      void main(){
        vec2 p=crop.xy+pos*crop.zw;
        vec2 buildings=plane(p,.36), bridge=plane(p,.67), trees=plane(p,1.65);
        float walls=texture2D(masks,uvAt(buildings)).r;
        float arch=texture2D(masks,uvAt(bridge)).g;
        float foliage=texture2D(masks,uvAt(trees)).b;
        float water=smoothstep(659.,683.,p.y)*(1.-smoothstep(180.,320.,abs(p.x-1420.)));
        float wave=sin(p.y*.44+time*3.+sin(p.x*.04+time))+sin(p.y*.19-time*2.+p.x*.022);
        vec2 ripple=water*vec2(2.5*wave,1.45*wave);
        vec3 c=texture2D(art,uvAt(p+ripple)).rgb;
        c=mix(c,texture2D(art,uvAt(buildings+ripple)).rgb,walls);
        c=mix(c,texture2D(art,uvAt(bridge+ripple)).rgb,arch);
        c=mix(c,texture2D(art,uvAt(trees)).rgb,foliage);
        vec2 ray=p-vec2(1463.,377.);
        float beams=pow(.5+.5*sin(atan(ray.y,ray.x)*22.+time*.55),5.);
        float glow=exp(-length(ray)/205.);
        c*=mix(vec3(1.),vec3(.83,.81,.96),evening*smoothstep(550.,1300.,p.x));
        c+=vec3(1.,.64,.23)*(glow*(.26+.16*beams+.07*sin(time))+water*.16*max(0.,wave-1.));
        gl_FragColor=vec4(c,1.);
      }`
  }));
  landscape.frustumCulled=false;
  landscape.renderOrder=-1;
  scene.add(landscape);
  // Folded leaf blades with a raised midrib.
  const geometry=new THREE.BufferGeometry();
  const points=[], indices=[];
  for(let i=0;i<=12;i++){
    const u=i/12, w=Math.sin(Math.PI*u)*(i%2?5:4.2);
    for(const side of [-1,0,1]) points.push(side*w,24*u-12,4*u*u-Math.abs(side)*w*.45);
    const j=i*3;
    if(i) indices.push(j-3,j,j+1,j-3,j+1,j-2,j-2,j+1,j+2,j-2,j+2,j-1);
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  scene.add(new THREE.HemisphereLight(0xfff8df,0xffd1a0,1.9));
  const sun=new THREE.DirectionalLight(0xffefd5,2.2);
  sun.position.set(3,5,4);
  scene.add(sun);
  const palette=[0xe79219,0xbf5015,0xffbc35,0x997424].map(color=>
    new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide}));
  const leaves=Array.from({length:23},(_,i)=>{
    const leaf=new THREE.Mesh(geometry,palette[i%4]);
    scene.add(leaf);
    return leaf;
  });
  let pointer=0, width, height;
  window.addEventListener('pointermove',e=>pointer=e.clientX/innerWidth-.5);
  const hour=Number(new Intl.DateTimeFormat('en-GB',{hour:'2-digit',timeZone:'Europe/London'}).format());
  uniforms.evening.value=hour<7||hour>=18?1:0;
  return {canvas,
    resize(w,h,x,y,sx,sy){
      width=w; height=h;
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
      renderer.setSize(w,h);
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
      uniforms.crop.value.set(-x/sx,-y/sy,w/sx,h/sy);
    },
    draw(t){
      uniforms.time.value=t;
      camera.position.x+=.07*(pointer*135-camera.position.x);
      camera.position.z=1000-Math.min(100,scrollY*.16);
      const push=.034+.024*Math.sin(t*.43)+Math.min(.045,scrollY*.00011);
      uniforms.travel.value.set(camera.position.x*.19+8*Math.sin(t*.56),push);
      leaves.forEach((leaf,i)=>{
        const age=(i*.618+t/(7+i%7))%1;
        const z=140+(i*197)%515;
        const span=.828*(1000-z);
        const x=(i*.737)%1;
        leaf.visible=width>780||i<13;
        leaf.position.set(span*camera.aspect*((width>780?.04:-.36)+x*(width>780?.54:.97)-age*.23+.07*Math.sin(t*1.6+i)),
          span*(.71-1.42*age+.024*Math.sin(t*2+i)),z);
        leaf.rotation.set(t*1.7+i,t*.9+i*3,t*.76+i+Math.sin(t*2+i));
        leaf.scale.setScalar(Math.min(1,height/500)*(.56+.3*Math.sin(i)));
      });
      renderer.render(scene,camera);
    }
  };
}
