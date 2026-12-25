'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const P=require('../protocol');

test('all session sizes jointly balance left label and first side in real contrasts',()=>{
  for(const rounds of [6,10,12,20]) {
    for(let seed=0;seed<20;seed++){
      const params={A:0,B:300,rounds};
      const rows=P.plan(params,seed);
      assert.equal(rows.length,rounds);assert.deepEqual(rows,P.plan(params,seed));
      const contrasts=rows.filter(r=>r.left!==r.right);
      const same=rows.filter(r=>r.left===r.right);
      for(const left of ['A','B']){
        for(const first of ['left','right']){
          assert.equal(contrasts.filter(r=>r.left===left&&r.first===first).length,contrasts.length/4);
        }
        assert.equal(same.filter(r=>r.left===left).length,same.length/2);
      }
      assert.equal(same.filter(r=>r.first==='left').length,same.length/2);
      rows.forEach(row=>assert.ok(Math.abs(row.targets[0]-row.targets[1])>=40));
    }
  }
});
test('invalid parameter sets stop before the blind trial',()=>{
  for (const p of [{A:50,B:50,rounds:6},{A:1,B:20,rounds:3},{A:-1,B:1,rounds:10},{A:NaN,B:1,rounds:6}])
    assert.throws(()=>P.validate(p));
});
test('exact exponential response composes across time intervals',()=>{
  assert.equal(P.filter(20,60,10,0),60);
  assert.ok(Math.abs(P.filter(0,1,100,100)-(1-Math.exp(-1)))<1e-12);
  assert.ok(Math.abs(P.filter(P.filter(0,1,25,100),1,75,100)-P.filter(0,1,100,100))<1e-12);
});
test('hold timer restarts on a long frame and requires a continuous interval',()=>{
  const trial=new P.Trial(0,[20,80]);
  trial.input(0,20);trial.frame(0);trial.frame(100);
  assert.equal(trial.longFrames,1);
  for(let t=120;t<300;t+=20)trial.frame(t);
  assert.equal(trial.stages.length,0);
  trial.frame(300);
  assert.equal(trial.stages[0].elapsed,300);
  assert.throws(()=>trial.result());
  trial.input(301,80);
  for(let t=320;t<=520;t+=20)trial.frame(t);
  assert.equal(trial.result().stages[1].firstHit,20);
  assert.equal(trial.result().elapsed,520);
});
test('overshoots on opposite sides count once per excursion',()=>{
  const trial=new P.Trial(0,[20,80]);
  trial.input(0,9);
  trial.frame(10);trial.frame(20);
  trial.input(29,20);trial.frame(30);
  trial.input(39,12);trial.frame(40);
  trial.input(45,20);
  for(let t=50;t<=250;t+=20)trial.frame(t);
  trial.input(255,90);trial.frame(260);trial.frame(270);trial.input(271,80);
  for(let t=280;t<=480;t+=20)trial.frame(t);
  assert.equal(trial.result().overshoots,3);
  assert.equal(trial.result().stages[0].firstHit,30);
});
test('control choices do not leak into contrast votes or speed',()=>{
  const trial=elapsed=>({elapsed,overshoots:1,stages:[{firstHit:12},{firstHit:22}],longFrames:0,maxGap:16});
  const rows=P.plan({A:10,B:20,rounds:6},112).map(row=>({...row,
    choice:row.left==='A'?'left':'right',looks:'tie',
    trials:{left:trial(row.left==='A'?100:200),right:trial(row.right==='A'?100:200)}}));
  const results=P.summary(rows);
  assert.equal(results.A.votes,4);assert.equal(results.B.votes,0);
  assert.equal(results.A.elapsed,100);assert.equal(results.B.elapsed,200);
  assert.equal(results.lookTies,4);assert.equal(results.controls,2);
  assert.equal(P.csv(rows,{A:10,B:20}).trim().split('\n').length,13);
});

test('live and synthetic records have matching schema and isolated protocol metadata',()=>{
  const params={A:0,B:300,rounds:6};
  const live=P.createSession(params,24);
  const demo=P.createSession(params,24,true);
  assert.equal(live.version,2);
  assert.equal(live.example,false);
  assert.equal(demo.example,true);
  assert.deepEqual({...live,example:true},demo);
  assert.deepEqual(live.limits,P.limits);
  assert.deepEqual(live.frameFields,['ms','output','command','evaluatedTarget','nextDisplayTarget']);
  demo.limits.hold=1;
  assert.equal(live.limits.hold,200);
  assert.equal(P.limits.hold,200);
});
test('the transition frame distinguishes the judged band from the next display',()=>{
  const trial=new P.Trial(0,[20,80]);
  trial.input(0,20);
  for(let t=0;t<=200;t+=20)trial.frame(t);
  assert.deepEqual(trial.frames.at(-2),[180,20,20,20,20]);
  assert.deepEqual(trial.frames.at(-1),[200,20,20,20,80]);
  assert.equal(trial.frames.at(-1)[4],trial.target);
  trial.input(201,80);
  for(let t=220;t<=420;t+=20)trial.frame(t);
  assert.deepEqual(trial.frames.at(-1),[420,80,80,80,null]);
  assert.equal(trial.result().stages[1].firstHit,20);
  assert.equal(trial.result().elapsed,420);
});
