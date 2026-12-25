'use strict';
// SVG dial and target share exactly the same position scale.
function makeDial(svg) {
  function point(v,r) {
    const a=(-133+266*v/100)*Math.PI/180;
    return [180+r*Math.sin(a),172-r*Math.cos(a)];
  }
  function arc(a,b,r) {
    return 'M'+point(a,r).join(' ')+'A'+r+' '+r+' 0 '+(b-a>67.67?1:0)+' 1 '+point(b,r).join(' ');
  }
  let marks='';
  for(let v=0;v<=100;v+=2) {
    marks+='<path d="M'+point(v,v%10?122:115).join(' ')+'L'+point(v,128).join(' ')+
      '" stroke="'+(v%10?'#57606e':'#bdc9d6')+'" stroke-width="2"/>';
    if(v%20===0) {
      const [x,y]=point(v,148);
      marks+='<text x="'+x+'" y="'+(y+4)+'" fill="#b8c0cd" font-size="14">'+v+'</text>';
    }
  }
  svg.innerHTML='<g text-anchor="middle">'+marks+
    '<path d="'+arc(0,100,105)+'" stroke="#3a4048" fill="none" stroke-width="8" stroke-linecap="round"/>'+
    '<path id="band" stroke="#d5f388" stroke-width="12" stroke-linecap="butt" fill="none"/>'+
    '<circle cx="180" cy="172" r="89" fill="#232830" stroke="#424a54" stroke-width="2"/>'+
    '<circle cx="180" cy="172" r="78" fill="#191e25"/>'+
    '<text id="reading" x="180" y="182" fill="#fff2da" font-size="50" font-weight="650"></text>'+
    '<text x="180" y="207" font-size="13" fill="#bfc7d2" letter-spacing="2">POSITION</text>'+
    '<path id="needle" fill="none" stroke="#ffbd73" stroke-width="7" stroke-linecap="round"/>'+
    '<text id="goal" x="180" y="303" fill="#d5f388" font-size="17"></text></g>';
  return function draw(value,goal){
    const tol=Protocol.limits.tolerance;
    svg.querySelector('#band').setAttribute('d',arc(goal-tol,goal+tol,105));
    svg.querySelector('#needle').setAttribute('d','M'+point(value,75).join(' ')+'L'+point(value,108).join(' '));
    svg.querySelector('#reading').textContent=Math.round(value);
    svg.querySelector('#goal').textContent='目标 '+goal+' ± '+tol;
  };
}
