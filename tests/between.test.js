import test from 'node:test';
import assert from 'node:assert/strict';
import { createBetween, createPace } from '../src/between.js';

test('draws between the last two steps and hands the physics its own values back', () => {
  const ball={x:0,phase:'moving'};
  const between=createBetween([{get:()=>ball,keys:['x'],limit:1.5,when:()=>ball.phase}]);
  between.remember();ball.x=1;
  let seen;between.show(.25,()=>{seen=ball.x});
  assert.equal(seen,.25);assert.equal(ball.x,1);
  assert.throws(()=>between.show(.5,()=>{throw new Error('draw')}));assert.equal(ball.x,1,'also when drawing fails');
});

test('a jump, a new phase and an object that just appeared are drawn where they are', () => {
  const ball={x:0,phase:'moving'};let ride=null;
  const between=createBetween([{get:()=>ball,keys:['x'],limit:1.5,when:()=>ball.phase},{get:()=>ride,keys:['y'],limit:1}]);
  const seen=()=>{let v;between.show(.5,()=>{v=[ball.x,ride?.y]});return v};
  between.remember();ball.x=9;ride={y:3};assert.deepEqual(seen(),[9,3]);
  between.remember();ball.x=9.2;ball.phase='idle';ride={y:4};assert.deepEqual(seen(),[9.2,3.5],'a replaced object still moves smoothly');
});

test('uneven frames give an even roll', () => {
  // 60 frames a second whose timing wobbles by a millisecond, as a browser reports them.
  const ball={x:0},between=createBetween([{get:()=>ball,keys:['x'],limit:1.5}]),speed=12,step=1/120;
  let accumulator=0,last=null,lastRaw=null;const drawn=[],raw=[];
  for(let i=0;i<240;i++){
    const dt=(i%3===0?17.6:i%3===1?15.6:16.8)/1000;accumulator+=dt;
    while(accumulator>=step){between.remember();ball.x+=speed*step;accumulator-=step}
    between.show(accumulator/step,()=>{if(last!==null)drawn.push((ball.x-last)/dt);last=ball.x});
    if(lastRaw!==null)raw.push((ball.x-lastRaw)/dt);lastRaw=ball.x;
  }
  const spread=list=>Math.max(...list)-Math.min(...list);
  assert.ok(spread(drawn.slice(5))<.001,'the same speed in every frame');
  assert.ok(spread(raw.slice(5))>4,'which the bare steps do not give');
});

test('rounded frame times come out even, and no time is lost', () => {
  const pace=createPace(),out=[];let given=0,t=0;
  for(let i=1;i<=600;i++){const next=Math.round(i*1000/60),dt=(next-t)/1000;t=next;given+=dt;out.push(pace(dt))}
  const settled=out.slice(120);
  assert.ok(Math.max(...settled)-Math.min(...settled)<.0002,'16 and 17 ms are drawn as the same step');
  assert.ok(Math.abs(out.reduce((a,b)=>a+b,0)-given)<.002);
  assert.equal(pace(.05),.05,'a late frame counts in full');
  assert.equal(pace(1/60),1/60,'and the pace is found again at once');
});
