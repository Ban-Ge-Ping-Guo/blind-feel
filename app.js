'use strict';
const $ = id => document.getElementById(id);
function download(name, data, type) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

const draw=makeDial($('dial'));
const set=(id,s)=>{$(id).textContent=s};
const sideName={left:'左版',right:'右版',tie:'无差别'};
const context=$('context').textContent;
const limits=Protocol.limits;
let phase='setup',session,plan,index,side,trial,round,started,frameId,drag;
let votes={};

function reset() {
  cancelAnimationFrame(frameId);
  phase='setup';
  session=null;
  $('report').hidden=$('trialPanel').hidden=$('exitBox').hidden=true;
  $('setup').hidden=$('studio').hidden=false;
  $('control').disabled=false;
  $('control').value=50;
  $('progress').style.width='0%';
  set('trialTitle','练习区 / 即时响应');
  set('step','拖到绿色区间');
  set('error','');set('context',context);
  draw(50,76);
}

function begin() {
  const params={A:$('tauA').valueAsNumber,B:$('tauB').valueAsNumber,rounds:+$('rounds').value};
  try {Protocol.validate(params)} catch(err){set('error',err.message);return}
  const seed=crypto.getRandomValues(new Uint32Array(1))[0];
  $('back').hidden=true;
  $('back').onclick=null;
  plan=Protocol.plan(params,seed);
  session=Protocol.createSession(params,seed);
  index=0;
  $('setup').hidden=true;
  $('trialPanel').hidden=false;
  set('context','每次从 50 起步，首次移动开始计时。依次跟随两个绿色目标，在各自区间内停稳 200 ms。');
  enterRound();
}

function enterRound(note='') {
  round={...plan[index],trials:{}};
  votes={};
  set('round','第 '+(index+1)+' / '+plan.length+' 轮');
  stage(round.first,note);
}

function route() {
  $('route').innerHTML=['left','right'].map(s=>{
    const completed=!!round.trials[s];
    const status=completed?'已完成':s===side?'本次体验':'待体验';
    return '<div class="'+(!completed&&s===side?'active':'')+'">'+sideName[s]+'<small>'+
      (s===round.first?'①':'②')+' '+status+'</small></div>';
  }).join('');
}

function stage(s,note='') {
  phase='ready';side=s;trial=null;
  $('control').value=limits.start;
  $('control').disabled=true;
  $('progress').style.width='0%';
  $('ready').hidden=false;
  $('vote').hidden=true;
  $('exitBox').hidden=true;
  set('ready','开始体验'+sideName[side]);
  set('trialTitle',sideName[side]+' / 准备');
  set('step','尚未计时');
  set('guide',note+'先体验标亮的一版。开始后可用滑杆、表盘或键盘控制，进入绿色区间后等待下一目标。');
  draw(limits.start,round.targets[0]);route();
}

function startTrial() {
  phase='armed';
  $('ready').hidden=true;
  $('control').disabled=false;
  $('control').focus({preventScroll:true});
  trial=new Protocol.Trial(session.params[round[side]],round.targets);
  set('guide','首次移动开始计时。每版限时 25 秒，半途退出或切换标签后重做本轮。');
  set('trialTitle',sideName[side]+' / 目标 1 · 2');
  set('step','移动后计时');
}

function move(value) {
  if(phase==='setup') {
    draw(value,76);
    set('step',Math.abs(value-76)<=limits.tolerance?'已进入目标区间':'拖到绿色区间');
    return;
  }
  if(phase==='armed'){
    if(value===limits.start)return;
    started=performance.now();phase='running';
    frameId=requestAnimationFrame(tick);
  }
  if(phase==='running') trial.input(performance.now()-started,value);
}

function tick() {
  if(phase!=='running')return;
  const t=performance.now()-started;
  if(t>=limits.timeout){restart('本版超时。');return}
  trial.frame(t);
  if(trial.complete){
    round.trials[side]=trial.result();
    if(side===round.first)stage(Protocol.other(side),'第一版已完成。');
    else vote();
    return;
  }
  const holding=trial.holdStart!==null;
  const ratio=holding?Math.min(1,(t-trial.holdStart)/limits.hold):0;
  $('progress').style.width=100*ratio+'%';
  set('trialTitle',sideName[side]+' / 目标 '+(trial.stages.length+1)+' · 2');
  set('step',holding?'保持住…':'目标 '+trial.target+' ± 4');
  draw(trial.position,trial.target);
  frameId=requestAnimationFrame(tick);
}

function restart(reason) {
  cancelAnimationFrame(frameId);
  session.discards++;
  enterRound(reason+'这一轮的两次体验一并重置。');
}
function vote() {
  phase='vote';
  $('control').disabled=true;
  $('progress').style.width='100%';
  set('trialTitle','两版完成');
  set('step','等待选择');
  set('guide','分别记录操作感受与视觉偏好。没有把握就选无差别。');
  draw(trial.position,round.targets[1]);
  route();
  $('vote').hidden=false;
  $('submit').disabled=true;
  set('submit',index===plan.length-1?'提交并揭晓':'记录并进入下一轮');
  for(const group of ['feel','looks']){
    $(group).replaceChildren(...Object.keys(sideName).map(s=>{
      const button=document.createElement('button');
      button.id=group+'-'+s;
      button.textContent=sideName[s];
      button.setAttribute('aria-pressed','false');
      button.onclick=()=>{
        votes[group]=s;
        for(const item of $(group).children)item.setAttribute('aria-pressed',item===button);
        $('submit').disabled=!(votes.feel&&votes.looks);
      };
      return button;
    }));
  }
}

function commit() {
  if(phase!=='vote'||!votes.feel||!votes.looks)return;
  round.choice=votes.feel;round.looks=votes.looks;
  session.rows.push(round);
  if(++index===plan.length)report(session);
  else enterRound();
}

function showReplay() {
  if(phase!=='report')return;
  const r=session.rows[+$('which').value],s=$('whichSide').value;
  const info=r.trials[s];
  set('detail',(r.left===r.right?'同参对照':'异参比较')+' · 先体验'+sideName[r.first]+
    ' · 左版 '+r.left+' / 右版 '+r.right+' · 操作选 '+sideName[r.choice]+' · 视觉选 '+sideName[r.looks]);
  set('duration','版本 '+r[s]+' · 过冲 '+info.overshoots+' 次 · 长帧 '+info.longFrames+
    ' 次 · 最长间隔 '+info.maxGap.toFixed(1)+' ms');
  replay($('graph'),r,s);
}
function report(data) {
  phase='report';session=data;
  $('studio').hidden=true;$('report').hidden=false;
  const copy=reportText(data);
  set('context',data.example?'这份报告使用合成输入和虚构选择，方便查看统计与导出格式。':'本次选择已揭晓。请同时查看同参对照、先后次序和运行状态。');
  set('kind',data.example?'SYNTHETIC / 合成示例':'SESSION / 本次盲测');
  set('headline',copy.title);set('overview',copy.overview);set('audit',copy.audit);
  $('rows').innerHTML=copy.table;
  set('discards','本次重置 '+data.discards+' 轮，未纳入统计。控制轮和样本量都有限，偏向某侧或某顺序只能作为复测线索。');
  $('which').innerHTML=data.rows.map((r,i)=>'<option value="'+i+'">第 '+(i+1)+' 轮</option>').join('');
  $('whichSide').value='left';
  showReplay();window.scrollTo(0,0);
}

$('control').oninput=()=>move(+$('control').value);
$('control').onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();
  const sign=['ArrowLeft','ArrowDown'].includes(e.key)?-1:1;
  $('control').value=+$('control').value+sign*(e.shiftKey?5:1);
  move(+$('control').value);
};
$('dial').onpointerdown=e=>{
  if($('control').disabled||!e.isPrimary)return;
  drag={at:e.clientX,start:+$('control').value};
  $('dial').setPointerCapture(e.pointerId);
};
$('dial').onpointermove=e=>{
  if(!drag||$('control').disabled)return;
  $('control').value=drag.start+120*(e.clientX-drag.at)/Math.min(380,$('dial').clientWidth);
  move(+$('control').value);
};
$('dial').onlostpointercapture=()=>{drag=null};
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&['armed','running'].includes(phase))restart('页面离开前台。');
});
$('begin').onclick=begin;$('ready').onclick=startTrial;
$('submit').onclick=commit;
$('retry').onclick=()=>restart('');
$('demo').onclick=()=>report(exampleSession());
$('again').onclick=()=>{
  if(session.example){reset();return}
  // Keep the last finished report available until another session is requested.
  $('report').hidden=true;
  const previous=session;
  reset();
  $('back').hidden=false;
  $('back').onclick=()=>report(previous);
};
$('quit').onclick=()=>{
  if(['armed','running'].includes(phase))restart('已暂停。');
  $('exitBox').hidden=false;
  $('ready').disabled=$('retry').disabled=true;
  $('vote').inert=true;
};
function closePrompt(){
  $('exitBox').hidden=true;
  $('ready').disabled=$('retry').disabled=false;
  $('vote').inert=false;
}
$('confirmExit').onclick=()=>{closePrompt();reset()};
$('resume').onclick=closePrompt;
$('which').onchange=$('whichSide').onchange=showReplay;
new ResizeObserver(showReplay).observe($('graph'));
$('json').onclick=()=>download(session.example?'example-feel.json':'blind-feel.json',JSON.stringify(session,null,2),'application/json');
$('csv').onclick=()=>download(session.example?'example-feel.csv':'blind-feel.csv',
  Protocol.csv(session.rows,session.params),'text/csv');
reset();
