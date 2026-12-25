'use strict';
const Protocol = (() => {
  const limits={ start:50, tolerance:4, hold:200, timeout:25000, longFrame:50 };
  const configs={6:[4,2],10:[8,2],12:[8,4],20:[16,4]};
  const clamp=x=>Math.max(0,Math.min(100,x));
  const other=side=>side==='left'?'right':'left';
  function validate(params) {
    if(!Object.hasOwn(configs,params.rounds)||!Number.isInteger(params.rounds))
      throw Error('请选择给定的轮数。');
    for(const key of ['A','B']){
      if(!Number.isInteger(params[key])||params[key]<0||params[key]>300)
        throw Error('平滑时间须为 0–300 ms 的整数。');
    }
    if(params.A===params.B)throw Error('需要两种不同参数，系统会另外安排同参数对照。');
  }

  function createSession(params,seed,example=false) {
    validate(params);
    return {version:2,example,params:{...params},seed,limits:{...limits},
      frameFields:['ms','output','command','evaluatedTarget','nextDisplayTarget'],
      rows:[],discards:0};
  }

  function sequence(seed) {
    let value=seed>>>0;
    return ()=>{
      value=(Math.imul(1664525,value)+1013904223)>>>0;
      return value/4294967296;
    };
  }
  function plan(params,seed) {
    validate(params);
    const [different,control]=configs[params.rounds];
    const random=sequence(seed),rows=[];
    for(let k=0;k<different/4;k++){
      for(const left of ['A','B']) for(const first of ['left','right'])
        rows.push({left,right:left==='A'?'B':'A',first});
    }
    const swap=random()<.5;
    for(let k=0;k<control;k++){
      const label=k%2?'B':'A';
      rows.push({left:label,right:label,first:((k%2===1)!==(k>=2))!==swap?'left':'right'});
    }
    for(let i=rows.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [rows[i],rows[j]]=[rows[j],rows[i]];
    }
    return rows.map(row=>{
      const a=16+Math.floor(random()*15),b=70+Math.floor(random()*15);
      return {...row,targets:random()<.5?[a,b]:[b,a]};
    });
  }

  // Exact response to a piecewise constant input over dt milliseconds.
  function filter(output,input,dt,tau) {
    if(tau===0)return input;
    return input+(output-input)*Math.exp(-dt/tau);
  }

  class Trial {
    constructor(tau,targets) {
      this.tau=tau;
      this.targets=targets.slice();
      this.position=limits.start;
      this.command=limits.start;
      this.stages=[];
      this.inputs=[];
      this.frames=[];
      this.longFrames=0;
      this.maxGap=0;
      this.last=0;
      this.lastPaint=0;
      this.resetStage(0);
    }
    get complete() {return this.stages.length===this.targets.length}
    get target() {return this.targets[this.stages.length]}
    resetStage(t) {
      this.stageStart=t;
      this.direction=Math.sign(this.target-this.position);
      this.holdStart=null;this.firstHit=null;this.overshoots=0;this.beyond=false;
    }
    advance(t) {
      if(!Number.isFinite(t)||t<this.last)throw RangeError('Clock must be monotonic');
      this.position=filter(this.position,this.command,t-this.last,this.tau);
      this.last=t;
    }
    input(t,value) {
      if(this.complete)return;
      if(!Number.isFinite(value))throw RangeError('Non-finite input');
      this.advance(t);
      this.command=clamp(value);
      if (this.tau===0)this.position=this.command;
      this.inputs.push([t,this.command]);
    }
    frame(t) {
      if(this.complete)return;
      this.advance(t);
      const gap=t-this.lastPaint;
      this.lastPaint=t;
      this.maxGap=Math.max(this.maxGap,gap);
      if(gap>limits.longFrame){
        this.longFrames++;
        this.holdStart=null;
      }
      const delta=(this.position-this.target)*this.direction;
      const evaluatedTarget=this.target;
      // A new overshoot needs a return to the band; stationary samples count once.
      if(delta>limits.tolerance&&!this.beyond)this.overshoots++;
      this.beyond=delta>limits.tolerance;
      if(Math.abs(delta)<=limits.tolerance) {
        if(this.holdStart===null)this.holdStart=t;
        if(this.firstHit===null)this.firstHit=t;
        if(t-this.holdStart>=limits.hold){
          this.stages.push({target:this.target,firstHit:this.firstHit-this.stageStart,
            elapsed:t-this.stageStart,overshoots:this.overshoots});
          if(!this.complete)this.resetStage(t);
        }
      } else this.holdStart=null;
      // Preserve the four original fields. A completed hold may advance the
      // display to a different band during the very same animation callback.
      this.frames.push([t,this.position,this.command,evaluatedTarget,this.complete?null:this.target]);
    }
    result() {
      if(!this.complete)throw Error('Finish both targets before recording');
      return {elapsed:this.last,overshoots:this.stages.reduce((sum,p)=>sum+p.overshoots,0),
        stages:this.stages,inputs:this.inputs,frames:this.frames,longFrames:this.longFrames,maxGap:this.maxGap};
    }
  }

  function summary(rows) {
    const main=rows.filter(r=>r.left!==r.right);
    const controls=rows.filter(r=>r.left===r.right);
    const choose=(row,key)=>row[key]==='tie'?'tie':row[row[key]];
    const count=(items,fn)=>items.reduce((sum,p)=>sum+Number(fn(p)),0);
    function version(label) {
      const trials=main.map(row=>row.trials[row.left===label?'left':'right']);
      const mean=fn=>trials.reduce((sum,p)=>sum+fn(p),0)/trials.length;
      return {
        votes:count(main,r=>choose(r,'choice')===label),looks:count(main,r=>choose(r,'looks')===label),
        elapsed:mean(p=>p.elapsed),overshoots:mean(p=>p.overshoots),
        firstHit:mean(p=>(p.stages[0].firstHit+p.stages[1].firstHit)/2),
        delayed:count(trials,p=>p.longFrames>0)
      };
    }
    return {
      A:version('A'),B:version('B'),different:main.length,controls:controls.length,
      ties:count(main,r=>r.choice==='tie'),lookTies:count(main,r=>r.looks==='tie'),
      sameTies:count(controls,r=>r.choice==='tie'),decisions:count(rows,r=>r.choice!=='tie'),
      left:count(rows,r=>r.choice==='left'),first:count(rows,r=>r.choice===r.first),
      shamLeft:count(controls,r=>r.choice==='left'),shamRight:count(controls,r=>r.choice==='right')
    };
  }
  function csv(rows,params) {
    const lines=['round,kind,side,order,variant,tau_ms,target_1,target_2,chosen_side,visual_side,duration_ms,first_1_ms,first_2_ms,overshoots,frames_over_50ms,max_gap_ms'];
    rows.forEach((row,i)=>['left','right'].forEach(side=>{
      const r=row.trials[side];
      lines.push([i+1,row.left===row.right?'same':'different',side,row.first===side?1:2,
        row[side],params[row[side]],...row.targets,row.choice,row.looks,r.elapsed.toFixed(2),
        ...r.stages.map(s=>s.firstHit.toFixed(2)),r.overshoots,r.longFrames,r.maxGap.toFixed(2)].join(','));
    }));
    return lines.join('\n')+'\n';
  }
  return {validate,createSession,plan,limits,other,filter,Trial,summary,csv};
})();
if(typeof module!=='undefined')module.exports=Protocol;
