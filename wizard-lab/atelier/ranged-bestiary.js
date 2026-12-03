// Built once per species and painted into the existing animated instance mesh.
// The warm muzzle and front sight point down the same lane as the warning.
const ink='#322c46', coral='#ed705f', cream='#fff1b7', amber='#ebb858';
const brass='#ac7647', jade='#4ea69b', plum='#73395e';

function vane(b, root, elbow, tip, width, face, edge) {
  const rim=[elbow[0],elbow[1]+width,elbow[2]];
  const ridge=[elbow[0],elbow[1],elbow[2]+width*.54];
  b.facet([root,elbow,tip,ridge],face);
  b.facet([root,ridge,tip,rim],edge);
}

function barrel(b, y, pod=false) {
  // Flared dark opening, inset ammunition and a bright rim survive the small camera.
  b.rod([0,y,-.14],[0,y,.32],.12,.14,pod?'#964958':brass,8);
  b.rod([0,y,.28],[0,y,.46],.135,.20,pod?coral:amber,8);
  b.rod([0,y,.46],[0,y,.49],.20,.18,ink,8);
  b.rod([0,y,.494],[0,y,.50],.103,.103,coral,7);
  b.gem(cream,[0,y,.511],[.055,.055,.026]);
}
function legs(b, body, reach) {
  for (const s of [-1,1]) {
    const hip=[s*.13,.32,0], foot=[s*reach,.075,.085];
    b.hinge(hip,s*2);
    b.rod(hip,foot,.065,.044,body,5);
    b.gem(ink,foot,[.095,.072,.114]);
    b.fixed();
  }
}
function sporer(b) {
  legs(b,plum,.22);
  b.lathe([[.10,.24],[.26,.29],[.25,.48],[.18,.64],[.10,.75]],'#718764');
  b.gem(ink,[0,.57,.13],[.205,.18,.16]);
  for(const s of [-1,1]) {
    b.gem(cream,[s*.089,.58,.257],[.051,.064,.03]);
    b.hinge([s*.12,.69,-.04],s);
    vane(b,[s*.10,.66,-.05],[s*.36,.72,-.075],[s*.48,1.02,-.16],.11,plum,coral);
    b.fixed();
  }
  // An upturned spore lamp, pinched at the stalk, like a little physalis.
  b.rod([-.04,.59,-.11],[-.12,.91,-.13],.057,.031,'#466652');
  b.gem('#9b4657',[-.12,.99,-.13],[.206,.245,.182]);
  b.gem('#ffc36e',[-.12,1.025,-.042],[.132,.19,.115]);
  b.gem(cream,[-.125,1.055,.048],[.059,.106,.034]);
  b.gem('#577156',[-.14,1.236,-.13],[.088,.102,.088]);
  barrel(b,.38,true);
}

function arbalest(b) {
  b.gem(ink,[0,.55,-.06],[.195,.27,.222]);
  b.gem('#59bcb1',[0,.63,-.02],[.176,.213,.162]);
  for(const s of [-1,1]){
    const joint=[s*.12,.63,-.04];
    b.hinge(joint,s);
    vane(b,joint,[s*.43,.79,-.09],[s*.69,1.00,-.29],.11,'#315c84','#a3d7cd');
    vane(b,[s*.12,.52,-.07],[s*.32,.45,-.13],[s*.48,.39,-.32],.08,plum,'#f2a084');
    b.fixed();
    b.rod([0,.43,.06],[s*.38,.48,-.01],.057,.039,brass,5);
    b.rod([s*.38,.48,-.01],[s*.50,.53,-.16],.039,.018,cream,5);
    b.rod([s*.49,.53,-.16],[0,.43,-.23],.014,.014,ink,4);
    b.rod([s*.07,.73,.02],[s*.17,.92,.02],.025,.015,brass,4);
  }
  b.gem(cream,[0,.69,.13],[.109,.099,.067]);
  barrel(b,.45);
}

function needle(b) {
  legs(b,brass,.245);
  b.gem(ink,[0,.50,-.065],[.273,.31,.23]);
  b.gem(jade,[0,.54,.016],[.235,.29,.201]);
  b.rod([0,.75,-.048],[0,.87,-.048],.13,.083,amber,7);
  b.gem('#fff3be',[0,.89,-.048],[.084,.145,.074]);
  for(const s of [-1,1]) {
    b.gem(ink,[s*.19,.59,-.035],[.077,.22,.14]);
    b.rod([s*.18,.54,.02],[s*.32,.46,.21],.052,.041,brass);
    b.gem(coral,[s*.12,.66,.161],[.055,.045,.036]);
  }
  // The diagonal key gives the silhouette a recognisable clockwork asymmetry.
  b.rod([-.09,.61,-.12],[-.33,.87,-.17],.042,.042,amber,5);
  for(const s of [-1,1]){
    b.gem(brass,[-.34+s*.077,.90+s*.065,-.17],[.090,.091,.038]);
    b.gem(ink,[-.34+s*.077,.90+s*.065,-.135],[.041,.047,.016]);
  }
  barrel(b,.49);
  b.rod([0,.49,.50],[0,.49,.73],.045,.016,cream,5);
}

export function rangedCreature(sculpt,chapter) {
  const b=sculpt();
  if(chapter===1)sporer(b);
  else if(chapter===2)arbalest(b);
  else needle(b);
  return b.finish();
}
