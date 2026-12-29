import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuality, guessLevel, LEVELS } from '../src/quality.js';

const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
const play=(q,ms,seconds=4,work)=>{let changes=0;for(let t=0;t<seconds*1000;t+=ms){if(work)q.drew(work);if(q.frame(ms))changes++}return changes};
const name=q=>LEVELS[q.level].name;

test('weak graphics start lower, the rest at the top', () => {
  assert.equal(LEVELS[guessLevel('ANGLE (Intel, Intel(R) UHD Graphics 630 (0x00003E92) Direct3D11 vs_5_0 ps_5_0, D3D11)')].name,'low');
  assert.equal(LEVELS[guessLevel('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)')].name,'medium');
  for(const gpu of ['ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)','ANGLE (Intel, Intel(R) Arc(TM) A750 Graphics)','ANGLE (NVIDIA, NVIDIA GeForce GTX 1060)','Apple GPU',''])
    assert.equal(LEVELS[guessLevel(gpu)].name,'max',gpu);
});

test('a computer that keeps up keeps its picture, also with a hitch now and then', () => {
  const q=createQuality({screenRatio:2});
  assert.equal(play(q,16.7,10),0);
  for(let i=0;i<600;i++)q.frame(i%40===0?70:16.7);
  assert.equal(name(q),'max');
});

test('late frames lower the level step by step, and it is remembered for this version', () => {
  const storage=memory(),q=createQuality({storage,version:'a',screenRatio:2});
  assert.equal(play(q,25,2.9),1);assert.equal(name(q),'high');
  play(q,25,20);assert.equal(name(q),'minimal');
  assert.equal(name(createQuality({storage,version:'a'})),'minimal');
  assert.equal(name(createQuality({storage,version:'b'})),'max','a new version gets a new chance');
});

test('an ordinary screen skips the level that would look the same', () => {
  const q=createQuality({screenRatio:1});play(q,25,2.9);assert.equal(name(q),'medium');
});

test('a very slow computer goes down two levels at a time', () => {
  const q=createQuality({screenRatio:2});play(q,60,2.9);assert.equal(name(q),'medium');
});

test('a browser that holds back to 30 frames a second is not a slow computer', () => {
  const saver=createQuality({screenRatio:2});play(saver,33.3,20,6);assert.equal(name(saver),'max');
  const slow=createQuality({screenRatio:2});play(slow,33.3,2.9,30);assert.equal(name(slow),'high');
});

test('a level in the address is held, and time away from the game is not counted', () => {
  const held=createQuality({search:'?hole=7&quality=low'});assert.equal(name(held),'low');play(held,60,20);assert.equal(name(held),'low');
  const away=createQuality({screenRatio:2});for(let i=0;i<400;i++)away.frame(4000);assert.equal(name(away),'max');
});
