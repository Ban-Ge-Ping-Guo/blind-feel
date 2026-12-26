
const bg='#0f1421',plate='#171f30',col='#bdff51',col2='#6fdcff',ink='#e7eef8',B=true
let pos2=50,h2=[],hits=0,focus='A',seen=false
root.innerHTML=`<header><h1>手感盲测 <em>»</em></h1><b id=fmode></b><div class="row push"><span id=fstatus class=mono></span>${btn('restart','重新练习')}</div></header>
<div id=bench class=line><div><small>点按或横拖轨道 · 也可以用 ← →</small><h2>停在亮带里，保持 200 毫秒</h2></div><div class=row id=lab>${btn('a','练习 A','active')}${btn('b','练习 B')}</div><div><small>目标 ± 4</small><em class=big id=goal></em></div></div>
${box('target')}
<div id=legend class=row><em>● 实际位置</em><span>△ 手指输入</span><span id=aux>◎ 另一组响应</span><span class=push id=caption></span></div>
<footer id=setup></footer><div id=vote hidden></div>`
for(const c of ['A','B'])click(c.toLowerCase(),()=>{if(c===focus)return;focus=c;[pos,pos2]=[pos2,pos];[hist,h2]=[h2,hist];zero=0;fresh()})

let params={rounds:6,A:35,B:185},mode='练习',active='left',rounds,book,item,trial,zero=0,cmd=50,pos=50,target=76,last=performance.now(),hist=[],knob0,idx=0,inFrame=false
function setup(){
 $('setup').innerHTML=[...['A','B'].map(x=>line('平滑时间 '+x,`<label>${num('sm'+x,params[x],0,300)} ms</label>`)),line('轮数',pick('rounds',[6,10,12,20].map(x=>[x,x+' 轮']),[6,10,12,20].indexOf(params.rounds))),btn('start','开始盲测 →','hot')].join('')
 for(const k of ['A','B'])input('sm'+k,fresh)
 click('start',()=>{
  try{
   const p={A:+$('smA').value,B:+$('smB').value,rounds:+$('rounds').value},seed=crypto.getRandomValues(new Uint32Array(1))[0]
   book=Protocol.createSession(p,seed);params=p;rounds=Protocol.plan(params,seed);idx=0;enter()
  }catch(e){note(e.message)}
 })
}
function home(){
 hits=0;pos2=50;h2=[];seen=false;mode='练习';out('fmode','自由练习');$('vote').hidden=true;trial=null;target=76;cmd=pos=50;hist=[];zero=0;setup();fresh()
}
click('restart',home)
function enter(next=false){
 mode='测试';zero=0;cmd=pos=50;hist=[]
 if(!next){item={...rounds[idx],trials:{}};active=item.first}else active=Protocol.other(active)
 target=item.targets[0];out('goal',target);trial=new Protocol.Trial(params[item[active]],item.targets)
 out('fmode',`第 ${idx+1} / ${params.rounds} 轮  ·  ${active==='left'?'左版':'右版'}`)
 $('setup').innerHTML=`<b>${next?'第二次':'第一次'} · ${active==='left'?'左版':'右版'}</b><small>依次停在 ${item.targets.join(' → ')}，首次移动开始计时。</small>${btn('retry','重做本轮')}`
 click('retry',()=>{book.discards++;enter()});fresh()
}
function complete(){
 item.trials[active]=trial.result();zero=0;trial=null
 if(active===item.first){enter(true);return}
 mode='投票';let vote=$('vote');vote.hidden=false
 vote.innerHTML=`<article class=stack><small>第 ${idx+1} 轮</small><h2>哪一版更容易停准？</h2><div class=row id=choice></div><h2>哪一版看起来更顺滑？</h2><div class=row id=looks></div>${btn('send',idx+1===params.rounds?'查看结果':'记录并继续 →','hot')}</article>`
 for(const k of ['choice','looks']){
  for(let [key,label] of [['left','左版'],['tie','无差别'],['right','右版']]){
   let b=document.createElement('button');b.textContent=label;$(k).append(b)
   b.onclick=()=>{item[k]=key;for(let n of $(k).children)n.className=n===b?'selected':''}
  }
 }
 click('send',()=>{
  if(!item.choice||!item.looks)return note('请分别投票')
  book.rows.push(item);idx++
  if(idx<params.rounds){vote.hidden=true;enter();return}
  mode='结果';const s=Protocol.summary(book.rows)
  vote.innerHTML=`<article class=stack><h2>本次盲测结果</h2><small>${s.different} 组比较 · 另有 ${s.controls} 组同参数对照</small>${['A','B'].map(x=>`<div class="stack rule"><b>${x}　${params[x]} ms</b><div>易用 ${s[x].votes} 票　流畅 ${s[x].looks} 票</div><small>平均耗时 ${Math.round(s[x].elapsed)} ms　平均越界 ${s[x].overshoots.toFixed(2)} 次</small></div>`).join('')}<div class=row>${btn('rep','报告 CSV ↓')}${btn('rep2','JSON ↓')}</div>${btn('again','回到练习','hot')}</article>`
  click('rep',()=>save('blind.csv',Protocol.csv(book.rows,params)));click('rep2',()=>save('blind.json',JSON.stringify(book)));click('again',home)
 })
}
function command(v){
 if(!['练习','测试'].includes(mode))return
 seen=true;const t=performance.now();cmd=lim(Math.round(v),0,100)
 if(trial){
  if(!zero&&cmd!==50)zero=t
  if(zero)trial.input(t-zero,cmd)
 }
 fresh()
}

window.addEventListener('keydown',e=>{if(!['ArrowRight','ArrowLeft'].includes(e.key)||e.target.matches('input[type=number],select'))return;e.preventDefault();command(cmd+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?5:1))})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='测试'&&zero){book.discards++;enter()}})
drag('target',(x,y,w,h,st,start)=>{
 if(start)knob0=cmd
 command(B?100*lim((x-w*.076)/(.848*w)):knob0+(x-st.x)/Math.min(w*.0045,4))
})
function fresh(){
 if(!inFrame){inFrame=true;requestAnimationFrame(frame)}
}
function frame(){
 inFrame=false;if(mode==='投票'||mode==='结果')return;let now=performance.now(),progress=0
 if(trial&&zero){
  if(now-zero>Protocol.limits.timeout){book.discards++;enter();note('已超时，本轮重试');return}
  trial.frame(now-zero);pos=trial.position
  if(trial.complete){complete();return}
  target=trial.target
  if(trial.holdStart!=null)progress=(now-zero-trial.holdStart)/200
 }else if(mode==='练习'){
  pos=Protocol.filter(pos,cmd,lim(now-last,0,35),lim(+$('sm'+focus).value,0,300))
  pos2=Protocol.filter(pos2,cmd,lim(now-last,0,35),lim(+$('sm'+(focus==='A'?'B':'A')).value,0,300))
  h2.push(pos2);if(h2.length>35)h2.shift()
  if(Math.abs(target-pos)<=4){if(!zero)zero=now;progress=(now-zero)/200;if(progress>=1){hits++;target=target===76?24:76;zero=0;progress=0}}
  else zero=0
 }
 last=now;hist.push(pos);if(hist.length>35)hist.shift()
 out('goal',target);out('fstatus',mode==='练习'?`命中 ${hits} 次`:`目标 ${trial.stages.length+1} / 2　${zero?((now-zero)/1000).toFixed(2)+' s':'等待输入'}`)
 
 draw(progress)
 if(mode==='测试'&&zero||mode==='练习'&&(Math.abs(cmd-pos)>.01||Math.abs(cmd-pos2)>.01||Math.abs(pos2-h2[0])>.01||zero||B&&Math.abs(hist[0]-pos)>.01))fresh()
}

function draw(progress){
 if(!begin('target'))return
 const practice=mode==='练习',x=t=>W*(.076+.848*t/100),y=H*.51,r=Math.min(H*.126,W*.048),z=H*.795
 $('lab').hidden=$('aux').hidden=!practice
 $('a').className=focus==='A'?'active':'';$('b').className=focus==='B'?'active':''
 out('caption',practice?'练习时两组同时跟随。盲测会隐藏参数，每轮各试一遍。':'本轮两版都完成后，选择更好停、更顺滑的一版。')
 dots(0,H*.105,W,H*.79,'#647896',14,.9)
 for(let i=0;i<=20;i++){
  ln(x(i*5),H*.105,x(i*5),H*.895,ink+'17')
  if(i%2===0)txt(i*5,x(i*5),H*.95,Math.min(15,W*.029),ink)
 }
 for(let f of [.105,.895])ln(x(0),H*f,x(100),H*f,ink+'52')
 rect(x(target-4),H*.105,x(8)-x(0),H*.79,col+'15')
 for(let v of [target-4,target+4])ln(x(v),H*.105,x(v),H*.895,col,1.4)
 rect(x(target-4),H*.895,(x(8)-x(0))*lim(progress),6,col)
 txt(target,x(target),H*.06,21,col,'center',mono,600)
 function echo(a,b,c,d,s){
  ctx.save();ctx.shadowColor=d;ctx.shadowBlur=12
  for(let [i,u] of a.entries()){ctx.globalAlpha=(i+1)/a.length*.8;dot(x(u),c,s*(.4+i/a.length*.6),null,d,1)}
  ctx.restore()
  if(c!==y){dot(x(b),c,s,bg,d,2.5);dot(x(b),c,4,d)}
 }
 for(let i=0;i<=100;i++){
  let k=i%5?6:14,amp=H*.287*lim(1-Math.abs(i-pos)/16)**2
  ln(x(i),y-k,x(i),y+k,ink+'80',1.5)
  if(amp>0){ln(x(i),y-k-5,x(i),y-k-5-amp,col+'72',2);ln(x(i),y+k+5,x(i),y+k+5+amp*.52,col+'78',2)}
 }
 ln(x(0),y,x(100),y,ink+'77');echo(hist,pos,y,col,r)
 if(practice){ln(x(0),z,x(100),z,col2+'64');echo(h2,pos2,z,col2,r*.35)}
 if(!seen&&practice){ctx.save();ctx.setLineDash([6,5]);ln(x(57),y,x(75),y,col,2);path([[x(74),y-6],[x(75),y],[x(74),y+6]],col,3);ctx.restore()}
 ctx.save();ctx.shadowBlur=36;ctx.shadowColor=col+'54';dot(x(pos),y,r,col);ctx.restore()
 txt(pos.toFixed(W>620?1:0),x(pos),y,r*.7,bg,'center',sans,600)
 path([[x(cmd),y-r-8],[x(cmd)-7,y-r-20],[x(cmd)+7,y-r-20]],col2,2,col2)
 txt('输入 '+cmd,lim(x(cmd),34,W-34),y-r-36,13,col2)
 if(W>520){
  txt(practice?focus:active==='left'?'左':'右',x(0)*.4,y,17,col)
  if(practice)txt(focus==='A'?'B':'A',x(0)*.4,z,17,col2)
 }
}
home();watch(fresh)

