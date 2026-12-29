import { BufferAttribute, Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Blender models from blender/build.py, exported to public/assets/models. They are
// loaded before a hole is built; code that draws a part asks for an instance and
// falls back to its procedural stand-in when the model is missing.
const loader=new GLTFLoader(),library=new Map();
const url=name=>`${import.meta.env?.BASE_URL??'/'}assets/models/${name}.glb`;

export const COMMON_MODELS=['common/flag'];
export const CLOCK_MODELS=['clockwork/cuckoo-bird','clockwork/house-cat','clockwork/townhouse-0','clockwork/townhouse-1','clockwork/townhouse-2','clockwork/clock-tower','clockwork/locomotive','clockwork/wagon-0','clockwork/wagon-1','clockwork/townsfolk','clockwork/pigeon','clockwork/zeppelin','clockwork/cat','clockwork/carousel','clockwork/fountain','clockwork/books','clockwork/teacup','clockwork/mouse','clockwork/houseplant','clockwork/pendant','clockwork/lantern','clockwork/pocket-watch','clockwork/cuckoo-house',...[12,16,18,20,24,25,28,32,34,36,44,48].map(t=>`clockwork/gear-${t}`)];
export const FOREST_MODELS=['forest/mole','forest/stall','forest/beehive','forest/pumpkin','forest/cabbage','forest/haybale','forest/woodpile','forest/bench','forest/signpost','forest/sheep','forest/chicken','forest/duck','forest/cottage','forest/windmill','forest/well','forest/balloon','forest/blossom-crown-leaf','forest/blossom-crown-bloom','forest/owl','forest/tree-0','forest/tree-1','forest/tree-2','forest/mushroom','forest/fern'];
export const MOON_MODELS=['moon/alien','moon/swing-ride','moon/rocket-ride','moon/kiosk','moon/booth','moon/drop-tower','moon/ufo','moon/coaster-car','moon/gantry','moon/rocket','moon/asteroid-0','moon/asteroid-1','moon/asteroid-2','moon/lantern','moon/tent','moon/ferris-wheel'];
export const HALLOWEEN_MODELS=['halloween/jack-o-lantern-0','halloween/jack-o-lantern-1','halloween/gravestone-0','halloween/gravestone-1','halloween/gravestone-2','halloween/ghost','halloween/bat','halloween/skeleton-hand','halloween/witch-hat','halloween/dead-tree-0','halloween/dead-tree-1','halloween/dead-tree-2','halloween/lighthouse','halloween/ghost-ship','halloween/lantern','halloween/grave-gate','halloween/crypt-pillar','halloween/scarecrow','halloween/lamp-post','halloween/cannon','halloween/ship-wheel','halloween/skull','clockwork/house-cat'];

export async function preloadModels(names){
  await Promise.all(names.map(async name=>{
    if(library.has(name))return;
    try{
      const gltf=await loader.loadAsync(url(name));
      gltf.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
      if(/^forest\/tree-/.test(name))foldColors(gltf.scene);
      library.set(name,gltf.scene);
    }catch(error){console.warn('Kunde inte läsa modell',name,error);library.set(name,null)}
  }));
}

// One mesh per part instead of one per colour: the colours move into the vertices.
// For models drawn many times over, whose materials differ in little but colour.
function foldColors(root){
  const parts=[];root.traverse(o=>{if(o.children.length>1&&o.children.every(c=>c.isMesh))parts.push(o)});
  for(const part of parts){
    const meshes=[...part.children],geometries=meshes.map(o=>{
      o.updateMatrix();
      const geometry=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix),{r,g,b}=o.material.color;
      const colors=new Float32Array(geometry.attributes.position.count*3);for(let i=0;i<colors.length;i+=3)colors.set([r,g,b],i);
      return geometry.setAttribute('color',new BufferAttribute(colors,3));
    });
    const merged=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());if(!merged)continue;
    const material=meshes[0].material.clone();material.color.set(0xffffff);material.vertexColors=true;
    material.roughness=meshes.reduce((sum,o)=>sum+o.material.roughness,0)/meshes.length;
    const mesh=new Mesh(merged,material);mesh.castShadow=mesh.receiveShadow=true;
    part.remove(...meshes);part.add(mesh);
  }
}

// A fresh copy that shares geometry and materials with the loaded model.
export function modelInstance(name){
  const source=library.get(name);
  return source?source.clone(true):null;
}

// Give an instance its own copies of the named materials, recoloured.
export function tintMaterials(object,colors){
  const copies=new Map();
  object.traverse(o=>{
    if(!o.isMesh)return;
    const swap=m=>{
      const color=colors[m.name]??colors['*'];
      if(color===undefined)return m;
      if(!copies.has(m)){const copy=m.clone();copy.color.set(color);copies.set(m,copy)}
      return copies.get(m);
    };
    o.material=Array.isArray(o.material)?o.material.map(swap):swap(o.material);
  });
  return object;
}
