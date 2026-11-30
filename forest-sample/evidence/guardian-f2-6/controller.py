"""Read-only state -> real joystick/buttons. No simulation writes."""
import math

def stag(s):return next((e for e in s['enemies']if e['type']=='stag'and not e.get('dead')),None)
def line_distance(x,y,ax,ay,bx,by):
 vx,vy=bx-ax,by-ay;d=vx*vx+vy*vy;t=max(0,min(1,((x-ax)*vx+(y-ay)*vy)/d))if d else 0
 return math.hypot(x-ax-t*vx,y-ay-t*vy)

class GuardianController:
 def __init__(self,session):self.n=session;self.goals={};self.last_press=-9;self.last_pulse=-9;self.transitions=[];self.previous=None
 def legal(self,p,goal,obstacles):
  x,y=goal;r=p.get('r',15)
  if not(r+9<x<1536-r-9 and r+9<y<1536-r-9):return False
  return all(line_distance(o['x'],o['y'],p['x'],p['y'],x,y)>o['r']+r+3 for o in obstacles)
 def step(self,s,wall,use_pulse=True):
  b=stag(s);p=s['player'];n=self.n
  if s['phase']!='play'or b is None:n.move(0,0);return
  key=(b['attackSerial'],b['mode'],b.get('attackKind'))
  if key!=self.previous:
   self.transitions.append({'wall':wall,'time':s['time'],'serial':b['attackSerial'],'mode':b['mode'],'kind':b.get('attackKind'),'bossHP':b['hp'],'playerHP':p['hp'],'playerXY':[p['x'],p['y']],'bossXY':[b['x'],b['y']]});self.previous=key
   print('GUARDIAN',s['time'],b['attackSerial'],b['mode'],b.get('attackKind'),'HP',p['hp'],b['hp'],flush=True)
  dx,dy=b['x']-p['x'],b['y']-p['y'];distance=math.hypot(dx,dy);obstacles=s.get('obstacles',[])
  if b['mode']in('windup','charge')and b.get('attackKind')=='charge':
   serial=b['attackSerial'];warning=next((e for e in s['effects']if e['type']=='guardian-warning'and e.get('attackSerial')==serial),None)
   g=warning or b;ax,ay=g['startX'],g['startY'];bx,by=g['endX'],g['endY'];vx,vy=bx-ax,by-ay;length=math.hypot(vx,vy)or 1;nx,ny=vy/length,-vx/length
   if serial not in self.goals:
    signed=(p['x']-ax)*nx+(p['y']-ay)*ny
    if abs(signed)>12 and signed<0:nx,ny=-nx,-ny
    options=[(p['x']+nx*105,p['y']+ny*105),(p['x']-nx*105,p['y']-ny*105)]
    goal=next((z for z in options if self.legal(p,z,obstacles)),options[0]);self.goals[serial]=goal
   goal=self.goals[serial];off=line_distance(p['x'],p['y'],ax,ay,bx,by)
   if off<95 and math.hypot(goal[0]-p['x'],goal[1]-p['y'])>6:n.move(goal[0]-p['x'],goal[1]-p['y'])
   else:n.move(0,0)
  elif b['mode']=='windup'and b.get('attackKind')=='stomp':
   serial=b['attackSerial'];cx,cy=b['warnX'],b['warnY']
   if serial not in self.goals:
    candidates=[]
    for i in range(24):
     a=i*math.tau/24;goal=(cx+math.cos(a)*192,cy+math.sin(a)*192)
     if self.legal(p,goal,obstacles):
      travel=math.hypot(goal[0]-p['x'],goal[1]-p['y']);penalty=35 if goal[0]>990 and goal[1]<1382 else 0
      candidates.append((travel+penalty,goal))
    self.goals[serial]=min(candidates)[1]if candidates else(p['x']+(p['x']-cx)*2,p['y']+(p['y']-cy)*2)
   goal=self.goals[serial]
   if math.hypot(p['x']-cx,p['y']-cy)<187:n.move(goal[0]-p['x'],goal[1]-p['y'])
   else:n.move(0,0)
  elif b['mode']=='recover':
   n.move(dx,dy)if distance>104 else n.move(0,0)
   if distance<145 and wall-self.last_press>.25:n.tap('#attack',wall,'native-recovery-counter');self.last_press=wall
   if use_pulse and distance<180 and p['pulseCooldown']<=.001 and b['attackT']>.32 and wall-self.last_pulse>2:
    n.tap('#pulse',wall,'existing-skill-in-real-recovery');self.last_pulse=wall
  else:
   # One readable neutral spacing rule for both attacks. Do not inspect the
   # hidden nextAttackKind to predict a future tell.
   if distance<115:n.move(-dx,-dy)
   elif distance>135:n.move(dx,dy)
   else:n.move(0,0)
