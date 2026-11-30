"""Small actual-touch scroll helper; never writes DOM scrollTop or game state."""
import time

def pan_modal(session,selector,wall=0,reason='native-modal-pan'):
 q=session.q;box=q.locator(selector).bounding_box();assert box
 before=q.locator(selector).evaluate('(e)=>e.scrollTop');x=box['x']+box['width']*.50;start=box['y']+box['height']*.66;end=box['y']+box['height']*.25
 session.move(0,0);session.touch('touchStart',[(4,x,start)])
 for i in range(1,10):
  y=start+(end-start)*i/9;session.touch('touchMove',[(4,x,y)]);q.wait_for_timeout(25)
 session.touch('touchEnd',[]);q.wait_for_timeout(160);after=q.locator(selector).evaluate('(e)=>e.scrollTop')
 event={'wall':wall,'reason':reason,'nativeUISwipe':True,'UIOnly':True,'noScrollTopAssignment':True,'selector':selector,'from':[x,start],'to':[x,end],'scrollTopBefore':before,'scrollTopAfter':after};session.actions.append(event);return event
