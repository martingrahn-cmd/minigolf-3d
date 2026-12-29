// How much the picture costs, chosen so the game keeps up on the computer it runs on.
//
// It starts at the best level, or lower on graphics known to be weak, and steps
// down when frames keep coming late. What costs most and shows least goes first:
// extra pixels, then the soft contact shading, then the post-processing, and last
// the sharpness. It never steps up during play; the level is remembered on the
// device until the next version of the game. `?quality=low` in the address holds
// one level, for looking at it.
export const LEVELS=[
  {name:'minimal',ratio:.75,post:false,ao:false,shadow:1024,shadowEvery:2},
  {name:'low',ratio:1,post:false,ao:false,shadow:2048,shadowEvery:1},
  {name:'medium',ratio:1.25,post:true,ao:false,shadow:2048,shadowEvery:1},
  {name:'high',ratio:1.5,post:true,ao:true,shadow:4096,shadowEvery:1},
  {name:'max',ratio:2,post:true,ao:true,shadow:4096,shadowEvery:1},
];
const TOP=LEVELS.length-1,KEY='minimayhem-quality';
// Late is under about 48 frames a second. A window is long enough that a single
// hitch (a new material, a sound decoding) doesn't count.
const LATE=21,WINDOW=1500,SETTLE=1000;

// The starting level from the name of the graphics card, where the browser tells it.
export function guessLevel(gpu=''){
  if(/swiftshader|llvmpipe|software|basic render/i.test(gpu))return 0;
  if(/intel/i.test(gpu)&&!/\barc\b/i.test(gpu))return /\bu?hd graphics/i.test(gpu)?1:2;
  return TOP;
}
const median=list=>list.length?[...list].sort((a,b)=>a-b)[list.length>>1]:null;

export function createQuality({storage,version='dev',gpu='',search='',screenRatio=1}={}){
  const held=LEVELS.findIndex(l=>l.name===new URLSearchParams(search).get('quality'));
  let level=guessLevel(gpu);
  try{const saved=JSON.parse(storage?.getItem(KEY)||'null');if(saved?.version===version&&LEVELS[saved.level])level=saved.level}catch{}
  if(held>=0)level=held;
  let frames=[],work=[],time=0,settle=SETTLE;
  const restart=()=>{frames=[];work=[];time=0;settle=SETTLE};
  const settings=(i=level)=>({...LEVELS[i],ratio:Math.min(screenRatio||1,LEVELS[i].ratio)});
  // On an ordinary screen the two top levels are the same picture: skip past those.
  const same=(a,b)=>['ratio','post','ao','shadow','shadowEvery'].every(k=>settings(a)[k]===settings(b)[k]);
  function lower(){let next=level-1;while(next>0&&same(next,level))next--;return Math.max(0,next)}
  return {
    settings,
    get level(){return level},
    // How long a frame took to draw, measured now and then: tells a slow computer
    // from a browser that holds back to 30 frames a second to save the battery.
    drew(ms){work.push(ms)},
    // One frame, `ms` after the one before. True when the level changed.
    frame(ms){
      if(held>=0||level===0||!(ms>0)||ms>250)return false;
      if(settle>0){settle-=ms;return false}
      frames.push(ms);time+=ms;
      if(time<WINDOW)return false;
      const typical=median(frames),late=frames.filter(f=>f>LATE).length/frames.length,busy=median(work);
      const heldBack=typical>30&&typical<37&&busy!==null&&busy<12;
      restart();
      if(late<=.2||heldBack)return false;
      const to=lower();level=typical>45&&to>0?Math.max(0,to-1):to;
      try{storage?.setItem(KEY,JSON.stringify({level,version}))}catch{}
      return true;
    },
    restart,
  };
}
