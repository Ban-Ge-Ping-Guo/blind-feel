'use strict';
// Generated data exercises the same trial state machine as the live experiment.
function exampleSession() {
  const params={A:20,B:110,rounds:6},seed=103;
  const rows=Protocol.plan(params,seed).map((row,i)=>{
    const trials={};
    for(const side of ['left','right']){
      const trial=new Protocol.Trial(params[row[side]],row.targets);
      let t=0;
      while(!trial.complete&&t<10000) {
        const diff=trial.target-trial.position;
        const value=trial.target+(t-trial.stageStart<100?Math.sign(diff)*((i%3)*6):0);
        trial.input(t,value);trial.frame(t);t+=16;
      }
      trials[side]=trial.result();
    }
    return {...row,trials,choice:i===4?'tie':i%2?'left':'right',looks:i===1?'tie':'right'};
  });
  return {...Protocol.createSession(params,seed,true),rows};
}

function reportText(data) {
  const s=Protocol.summary(data.rows);
  const decide=s.A.votes===s.B.votes?'两种手感得票相同':
    (s.A.votes>s.B.votes?'A':'B')+' 的操作偏好票更多';
  const speed=Math.abs(s.A.elapsed-s.B.elapsed);
  const faster=speed<1?'两组平均完成用时相近。':
    (s.A.elapsed<s.B.elapsed?'A':'B')+' 平均快 '+Math.round(speed)+' ms。';
  const sideBias=s.decisions?'有明确选择的 '+s.decisions+' 轮中，选左 '+s.left+' 次，选先体验的 '+s.first+' 次。':'所有轮次均选不分高下。';
  return {
    title:decide,
    overview:'异参 '+s.different+' 轮，操作不分高下 '+s.ties+' 轮，视觉不分高下 '+s.lookTies+' 轮。'+faster,
    audit:'同参对照 '+s.controls+' 轮，选左 '+s.shamLeft+' 次、选右 '+s.shamRight+' 次、无差别 '+s.sameTies+' 次。'+sideBias,
    table:['A','B'].map(v=>{
      const x=s[v];
      return '<tr><th>'+v+' · '+data.params[v]+' ms</th><td>'+x.votes+'</td><td>'+x.looks+'</td><td>'+
        Math.round(x.elapsed)+' ms</td><td>'+Math.round(x.firstHit)+' ms</td><td>'+x.overshoots.toFixed(2)+
        '</td><td>'+x.delayed+'</td></tr>';
    }).join('')
  };
}

function replay(svg,row,side) {
  const trial=row.trials[side], frames=trial.frames;
  const w=svg.clientWidth,h=svg.clientHeight;
  if (!w||!frames.length)return;
  const x=t=>32+(w-46)*t/trial.elapsed, y=v=>12+(h-40)*(1-v/100);
  let html='<g fill="#b8bdc4" font-size="12">';
  for(const tick of [0,50,100]) {
    html+='<text x="25" y="'+(y(tick)+4)+'" text-anchor="end">'+tick+'</text>'+
      '<path d="M32 '+y(tick)+' H'+(w-14)+'" stroke="#393e48"/>';
  }
  const split=trial.stages[0].elapsed;
  trial.stages.forEach((stage,i)=>{
    const a=x(i?split:0),b=x(i?trial.elapsed:split);
    html+='<rect x="'+a+'" width="'+(b-a)+'" y="'+y(stage.target+Protocol.limits.tolerance)+
      '" height="'+(y(0)-y(2*Protocol.limits.tolerance))+'" fill="#d5f388" opacity=".2"/>';
  });
  for(const [series,source,color] of [[trial.inputs,1,'#a9a2ff'],[frames,1,'#ffbd73']]) {
    const d=series.map(([t,v],i)=>(i?series===trial.inputs?'H':'L':'M')+x(t).toFixed(2)+
      (i&&series===trial.inputs?'V':' ')+y(v).toFixed(2)).join('');
    html+='<path d="'+d+(series===trial.inputs?'H'+x(trial.elapsed):'')+'" fill="none" stroke="'+color+'" stroke-width="2.2"/>';
  }
  html+='<text x="32" y="'+(h-6)+'">0 ms</text><text x="'+(w-8)+'" y="'+(h-6)+
    '" text-anchor="end">'+Math.round(trial.elapsed)+' ms</text></g>';
  svg.innerHTML=html;
}
