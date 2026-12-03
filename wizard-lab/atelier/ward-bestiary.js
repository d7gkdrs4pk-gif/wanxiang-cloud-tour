// Sculpted in the fixed gameplay camera's basis. Pieces sharing a limb pivot are
// baked into the same instanced, vertex-coloured mesh by the creature renderer.
const bark='#69434a', wood='#9f6957', deep='#204d49', leaf='#497b54';
const rose='#bc4967', apricot='#fcbd80', gold='#e9ad57', pearl='#fff0bf', ink='#302f46';
const blue='#35536c', teal='#3e9c93', brass='#c1834d';
const TAU=Math.PI*2;

function leafBlade(b,root,tip,width,shade,light) {
  const [x,y,z]=root,[u,v,w]=tip, dx=u-x,dy=v-y;
  const n=Math.hypot(dx,dy)||1, k=.52;
  const mid=[x+k*dx,y+k*dy,z+k*(w-z)], ridge=[mid[0],mid[1],mid[2]+width*.42];
  const edge=s=>[mid[0]-s*dy/n*width,mid[1]+s*dx/n*width,mid[2]];
  b.facet([root,edge(1),tip,ridge],light);
  b.facet([root,ridge,tip,edge(-1)],shade);
}

function fork(b,side,x,y,z,size) {
  const p=(a,h,d)=>[side*(x+a*size),y+h*size,z+d*size];
  b.rod(p(0,0,0),p(.19,.25,-.10),.12*size,.11*size,bark);
  b.rod(p(.19,.25,-.10),p(.35,.43,-.12),.11*size,.072*size,wood);
  b.rod(p(.35,.43,-.12),p(.49,.56,-.16),.073*size,.018*size,apricot);
  b.rod(p(.26,.31,-.10),p(.20,.51,-.08),.075*size,.045*size,wood);
  b.rod(p(.20,.51,-.08),p(.22,.66,-.08),.045*size,.010*size,apricot);
}

export function thornWarden(sculpt, bloom=false) {
  const b=sculpt();
  for(const s of [-1,1]){
    const leg=[s*.19,.43,.04];b.hinge(leg,s*2);
    b.rod(leg,[s*.27,.15,.06],.135,.10,bark);
    b.shell(wood,[s*.27,.105,.11],[.17,.105,.205]);b.fixed();
    const joint=[s*.32,.72,0];b.hinge(joint,s*2);
    b.shell(leaf,[s*.35,.73,.015],[.22,.19,.19]);
    b.rod(joint,[s*.51,.39,.095],.12,.085,bark);
    b.gem(wood,[s*.51,.34,.10],[.12,.12,.10]);b.fixed();
  }
  b.shell(bark,[0,.63,-.045],[.35,.43,.26]);
  b.gem(leaf,[0,.60,.173],[.285,.32,.145]);
  b.shell(wood,[0,.94,.07],[.315,.255,.245]);
  b.shell(bloom?'#a65377':'#84446a',[0,1.08,-.085],[.53,.23,.45]);
  b.shell(bloom?'#d47780':'#b85b73',[0,1.15,-.095],[.46,.22,.405]);
  for(const s of [-1,1]){
    if(bloom){
      for(const [x,h] of [[.46,.32],[.22,.47]])leafBlade(b,[s*.13,1.12,-.03],[s*(.16+x),1.18+h,-.12],.095,rose,apricot);
    }else fork(b,s,.29,1.13,-.11,.83);
    b.gem(ink,[s*.133,.97,.294],[.086,.061,.04],[0,0,s*.26]);
    b.gem('#ffcc72',[s*.14,.977,.329],[.045,.037,.019]);
    leafBlade(b,[s*.07,.63,.30],[s*.27,.89,.225],.070,leaf,'#85b679');
  }
  b.gem(gold,[0,1.16,.331],[.066,.105,.035]);
  return b.finish();
}

export function gardenRegent(sculpt) {
  const b=sculpt();
  // A crown of separate petals grows from a carved hollow trunk. The pose
  // shader opens the broad root-arms during the guardian's stomp wind-up.
  for(const s of [-1,1]){
    for(const d of [-1,1]){
      const leg=[s*.35,.63,d*.23];b.hinge(leg,s*d*2);
      const knee=[s*.61,.28,d*.33], foot=[s*.74,.09,d*.52];
      b.rod(leg,knee,.24,.18,bark);b.rod(knee,foot,.18,.088,wood);
      b.rod(foot,[s*.86,.047,d*.65],.090,.012,'#bf916a');b.fixed();
    }
    const shoulder=[s*.46,1.19,-.05];b.hinge(shoulder,s*4);
    b.shell(deep,shoulder,[.29,.32,.28]);
    const elbow=[s*.75,.88,.005],wrist=[s*1.02,.71,.15];
    b.rod(shoulder,elbow,.23,.185,bark);b.rod(elbow,wrist,.20,.133,wood);
    for(const [up,reach] of [[.26,.15],[-.08,.20]])
      b.rod(wrist,[s*(1.02+reach),.71+up,.21],.11,.027,bark);
    leafBlade(b,[s*.49,1.25,.02],[s*.98,1.54,-.01],.14,deep,'#74aa68');
    b.fixed();
  }
  b.shell(bark,[0,.90,-.04],[.535,.71,.41]);
  b.lathe([[.19,.29],[.46,.43],[.47,.83],[.55,1.10],[.45,1.30],[.26,1.52]],wood);
  for(const s of [-1,1]){
    b.rod([s*.37,.44,.21],[s*.29,.87,.32],.075,.055,bark);
    b.gem(deep,[s*.33,1.38,.11],[.22,.36,.17],[0,0,-s*.31]);
  }
  for(let i=0;i<9;i++){
    const a=TAU*i/9, sx=Math.sin(a),cz=Math.cos(a);
    const root=[sx*.30,1.48,cz*.23],mid=[sx*.59,1.71,cz*.45];
    // Double-sided folds make the calyx legible from above and from its rim.
    const edge=s=>[mid[0]+s*cz*.22,mid[1]+.022,mid[2]-s*sx*.22];
    const tip=[sx*(.80+(i%2)*.075),1.91+(i%3)*.09,cz*.62];
    b.facet([root,edge(1),tip,mid],i%2?'#e46780':'#d9587b');
    b.facet([root,mid,tip,edge(-1)],i%2?rose:'#aa395d');
    const trim=[mid[0]*1.13,mid[1]+.094,mid[2]*1.13];
    b.facet([edge(1),tip,trim],apricot);
  }
  // Eyes sit on the front, below the petal rim; a trapezoid brow reads in profile.
  b.gem(deep,[0,1.14,.325],[.40,.30,.17]);
  for(const s of [-1,1]){
    b.gem(ink,[s*.178,1.24,.440],[.132,.12,.087],[0,0,s*.31]);
    b.gem('#ffdc75',[s*.177,1.25,.511],[.086,.065,.046],[0,0,s*.23]);
    b.rod([s*.076,1.30,.48],[s*.329,1.39,.37],.066,.076,wood);
  }
  b.gem(apricot,[0,1.36,.45],[.078,.15,.065]);
  b.gem(gold,[0,1.83,-.02],[.26,.24,.22]);
  for(const s of [-1,1])fork(b,s,.16,1.83,-.10,.73);
  return b.finish();
}

function dial(b,x,y,z,r){
  b.shell(ink,[x,y,z],[r,r,.10]);
  for(let i=0;i<8;i++){
    const a=i*TAU/8,c=Math.cos(a),s=Math.sin(a);
    b.rod([x+s*r*.77,y+c*r*.77,z+.065],[x+s*r*.92,y+c*r*.92,z+.065],.019,.022,pearl,4);
  }
  b.rod([x,y,z+.10],[x+r*.16,y+r*.60,z+.11],.024,.017,pearl,4);
  b.rod([x,y,z+.11],[x-r*.43,y-r*.17,z+.11],.028,.021,gold,4);
}

function cup(b,x,y,z,size,body){
  // Tapered shoulders, flared lip and a dark interior, with a separate clapper.
  const sections=[[.13,.0],[.40,.035],[.42,.10],[.32,.22],[.23,.48],[.13,.57]];
  for(let i=1;i<sections.length;i++){
    const [r,a]=sections[i-1],[t,h]=sections[i];
    b.rod([x,y+a*size,z],[x,y+h*size,z],r*size,t*size,i===2?gold:body,12);
  }
  b.shell(ink,[x,y-.035*size,z],[.14*size,.14*size,.14*size]);
}

export function clockSentry(sculpt, cantor=false) {
  const b=sculpt();
  for(const s of [-1,1]){
    const leg=[s*.18,.49,0];b.hinge(leg,s*2);b.rod(leg,[s*.26,.14,.04],.105,.069,brass);
    b.gem(ink,[s*.27,.10,.12],[.145,.11,.18]);b.fixed();
  }
  b.gem(blue,[0,.73,0],[.34,.44,.245]);
  b.gem(teal,[0,.81,.09],[.27,.37,.225]);
  dial(b,0,.87,.26,.235);
  if(cantor){
    for(const s of [-1,1]){
      const joint=[s*.24,1.02,0];b.hinge(joint,s);
      b.rod(joint,[s*.41,1.43,.03],.056,.054,brass);
      b.rod([s*.41,1.43,.03],[s*.54,1.43,.03],.054,.04,gold);
      cup(b,s*.53,1.03,.025,.67,s<0?'#a95b60':teal);b.fixed();
    }
    b.gem(gold,[0,1.31,0],[.092,.21,.085]);
  }else{
    b.shell(ink,[0,1.14,0],[.28,.18,.22]);b.gem(gold,[0,1.34,0],[.12,.23,.09]);
    const s=-1;b.hinge([s*.24,.86,0],s);
    b.gem(brass,[s*.36,.79,.14],[.235,.32,.10],[0,0,.20]);b.fixed();
    b.hinge([.27,.86,0],2);b.rod([.38,.51,.16],[.44,1.47,.17],.032,.032,brass);
    b.gem(pearl,[.45,1.58,.17],[.080,.24,.053]);b.fixed();
  }
  return b.finish();
}

export function clockMite(sculpt, fly=false){
  const b=sculpt();
  b.shell(blue,[0,.34,0],[.26,.28,.23]);b.gem(brass,[0,.41,.045],[.23,.23,.21]);
  if(fly){
    for(const s of [-1,1]){
      b.hinge([s*.12,.45,0],s);
      leafBlade(b,[s*.12,.45,0],[s*.45,.76,-.08],.105,teal,'#a8cfb5');b.fixed();
    }
  }else{
    for(const s of [-1,1]){
      for(const d of [-1,1]){
        b.hinge([s*.15,.25,d*.07],s*d*2);
        b.rod([s*.15,.25,d*.07],[s*.31,.045,d*.14],.04,.035,ink,5);b.fixed();
      }
    }
    b.gem(teal,[0,.63,-.06],[.095,.105,.09]);
  }
  b.gem(ink,[0,.41,.22],[.105,.09,.045]);b.gem(pearl,[0,.42,.252],[.064,.055,.025]);
  return b.finish();
}

export function clockRegent(sculpt){
  const b=sculpt();
  for(const s of [-1,1]){
    b.hinge([s*.31,.48,0],s*2);
    b.rod([s*.31,.48,0],[s*.41,.17,.025],.125,.11,brass);
    b.gem(ink,[s*.43,.115,.12],[.22,.13,.24]);b.fixed();
  }
  b.lathe([[.34,.22],[.61,.33],[.56,.46],[.42,.91],[.46,1.14],[.30,1.44]],blue);
  for(const s of [-1,1]){
    leafBlade(b,[s*.14,1.11,.26],[s*.53,.38,.43],.12,teal,'#72b4a7');
    const joint=[s*.37,1.17,-.06];b.hinge(joint,s);
    b.rod(joint,[s*.77,s<0?1.51:1.33,-.02],.14,.089,brass);
    cup(b,s*.80,s<0?.80:.61,.045,s<0?1.05:.88,s<0?brass:'#af5861');
    b.gem(pearl,[s*.80,s<0?.64:.47,.045],[.091,.15,.091]);b.fixed();
  }
  b.shell(brass,[0,1.54,.035],[.545,.55,.30]);dial(b,0,1.54,.27,.47);
  b.gem('#e97870',[0,1.54,.423],[.080,.074,.055]);
  for(const s of [-1,1]){
    b.rod([0,1.98,0],[s*.26,2.06,-.025],.085,.077,gold);
    b.rod([s*.26,2.06,-.025],[s*.42,2.26,-.05],.077,.021,pearl);
  }
  b.gem(gold,[0,2.11,0],[.12,.23,.082]);
  b.gem('#83e6cf',[0,2.28,.014],[.08,.14,.066]);
  return b.finish();
}

export function malletGuard(sculpt,tower=false){
  const b=sculpt(),shell=tower?blue:'#276878', trim=tower?gold:'#e28563';
  for(const s of [-1,1]){
    for(const d of [-1,1]){
      const pivot=[s*.20,.45,d*.12];b.hinge(pivot,s*d*2);
      b.rod(pivot,[s*.35,.18,d*.19],.107,.079,brass);
      b.gem(ink,[s*.35,.11,d*.20],[.14,.115,.15]);b.fixed();
    }
  }
  b.shell(ink,[0,.61,.0],[.39,.34,.29]);
  b.gem(shell,[0,.71,-.035],[.43,.36,.31]);
  b.gem(trim,[0,.95,-.05],[.28,.13,.27]);
  if(tower)dial(b,0,.78,.24,.20);
  else{
    for(const s of [-1,1]){
      b.gem(pearl,[s*.13,.75,.254],[.085,.067,.042]);
      b.gem(ink,[s*.13,.75,.286],[.04,.045,.02]);
    }
  }
  const joint=[-.29,.72,0];b.hinge(joint,-1);
  b.gem(shell,[-.39,.68,.06],[.20,.20,.17]);
  b.rod([-.40,.56,.09],[-.52,1.27,.13],.06,.051,brass);
  b.rod([-.85,1.30,.15],[-.24,1.22,.14],.218,.19,ink,8);
  b.rod([-.81,1.30,.15],[-.64,1.27,.14],.226,.23,trim,8);
  b.rod([-.40,1.24,.14],[-.25,1.22,.14],.198,.20,brass,8);
  b.gem(tower?'#b2f2c8':'#9fe1df',[-.54,1.39,.18],[.15,.13,.13]);b.fixed();
  b.gem(trim,[.40,.66,.09],[.18,.22,.14]);return b.finish();
}
