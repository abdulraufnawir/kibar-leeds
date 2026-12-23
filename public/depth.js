// Contours traced in half-resolution artwork coordinates, back to front.
const layers = [
  ['#f00', 'M0 346L302 337 319 305 343 293 363 267 384 240 404 245 438 239 461 218 505 231 506 171 519 171 520 235 541 242 546 266 568 252 588 272 602 310 710 310 734 217 782 192 782 135 792 111 Q798 83 812 80 L815 54 820 80 Q838 87 840 112 L849 136 850 184 981 150 V401H0Z'],
  ['#0f0', 'M0 346L309 326 358 320 537 320 537 294 Q700 276 862 290 L875 302 981 301 V401H0Z M575 332 Q704 278 839 332 V344 H575Z'],
  ['#00f', 'M0 401 L194 401 222 374 289 365 318 336 360 349 397 377 504 401Z M845 0L850 18 897 12 885 63 947 50 913 87 880 127 911 120 922 155 953 148 981 192V0Z M890 401L981 342V401Z']
];
export function depthMask() {
  const mask=document.createElement('canvas');
  mask.width=1962;
  mask.height=802;
  const ctx=mask.getContext('2d');
  ctx.fillRect(0,0,1962,802);
  ctx.scale(2,2);
  ctx.globalCompositeOperation='lighter';
  for(const [color,path] of layers){
    ctx.filter=color==='#00f'?'blur(9px)':'blur(2px)';
    ctx.fillStyle=color;
    ctx.fill(new Path2D(path),'evenodd');
  }
  return mask;
}
