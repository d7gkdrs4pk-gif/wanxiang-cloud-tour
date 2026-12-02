// A painted, three-step walk for the living pages found inside the two guardians.
const ink = '#372d4b';
const page = new Path2D('M-28 -30 Q-15 -39 -2 -32 Q12 -26 27 -34 Q29 -17 25 -6 L29 -3 L25 2 L27 21 Q18 29 5 24 Q-5 20 -12 25 L-16 21 L-22 27 L-29 25 Q-23 10 -26 -6 Z');
const eye = new Path2D('M-13 -5 Q-5 -15 6 -10 Q14 -8 17 -3 Q9 7 -2 6 Q-10 5 -13 -5 Z');
const bolt = new Path2D('M-1 -27 L9 -26 L4 -20 L10 -20 L-1 -12 L1 -19 L-6 -20 Z');
const reflection = new Path2D('M-1 -27 L6 -22 L4 -14 L-4 -17 L-7 -23 Z');
const ribbon = new Path2D('M-25 12 L-10 18 L-19 41 L-24 33 L-32 34 Z M9 19 L24 11 L31 34 L22 31 L18 40 Z');
const bell = new Path2D('M-3 -17 Q-3 -22 0 -22 Q4 -22 3 -17 C12 -15 12 -7 13 1 Q14 9 19 13 Q1 19 -18 13 Q-13 7 -12 0 C-11 -9 -11 -14 -3 -17Z');

function paintTowerSeal(canvas, ctx, time) {
  ctx.setTransform(canvas.width / 140, 0, 0, canvas.height / 100, 0, 0);
  ctx.clearRect(0, 0, 140, 100);
  ctx.save();
  ctx.translate(70, 48 + 5 * (1 - time));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#473548';
  ctx.lineWidth = 2;
  ctx.fillStyle = '#703c66';
  ctx.fill(ribbon);ctx.stroke(ribbon);
  const brass = ctx.createLinearGradient(-32, -28, 24, 30);
  brass.addColorStop(0, '#fff2b1');
  brass.addColorStop(.36, '#d4a159');
  brass.addColorStop(.67, '#b37541');
  brass.addColorStop(1, '#f1ca7d');
  ctx.fillStyle = brass;
  ctx.beginPath();
  for (let tooth = 0; tooth < 12; tooth++) {
    for (const [corner, r] of [[0, 31], [.18, 35], [.59, 35], [.77, 31]]) {
      const angle = (tooth + corner) * Math.PI / 6;
      const x = r * Math.sin(angle), y = -r * Math.cos(angle);
      if (tooth === 0 && corner === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }
  ctx.closePath();ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fillStyle = '#2e686b';ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.strokeStyle = '#84b4a7';ctx.lineWidth = 1;ctx.stroke();
  ctx.save();
  ctx.translate(0, -13);
  ctx.rotate(Math.sin(time * Math.PI * 5) * (1 - time) * .52);
  ctx.translate(0, 15);
  ctx.fillStyle = '#e7a458';
  ctx.beginPath();ctx.arc(1, 15, 4.4, 0, Math.PI * 2);ctx.fill();
  ctx.fillStyle = brass;ctx.strokeStyle = '#593e43';ctx.lineWidth = 1.6;
  ctx.fill(bell);ctx.stroke(bell);
  ctx.strokeStyle = '#ffebaa';
  ctx.stroke(new Path2D('M-7 -9 Q-9 -5 -9 -1 M-14 11 Q-2 15 13 11'));
  ctx.restore();
  ctx.restore();
}

function paint(canvas, school, time) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  if (school === 'clock') return paintTowerSeal(canvas, ctx, time);
  const electric = school === 'lightning';
  const accent = electric ? '#158d98' : '#99528d';
  const phase = time * 3 * Math.PI * 2;
  const step = Math.sin(phase);
  const bounce = Math.abs(step) * 3;
  const offset = 20 * (1 - time);
  ctx.setTransform(canvas.width / 140, 0, 0, canvas.height / 100, 0, 0);
  ctx.clearRect(0, 0, 140, 100);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Dry ink under the shoes anchors the walking page to the page margin.
  ctx.fillStyle = electric ? '#488b803a' : '#81608c38';
  ctx.beginPath();
  ctx.ellipse(72 + offset, 87, 27 - bounce, 4.5, 0, 0, 2 * Math.PI);
  ctx.fill();
  ctx.save();
  ctx.translate(72 + offset, 49 - bounce);
  ctx.rotate(-.12 + step * .055);
  function brush(outline, color, weight) {
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.stroke(new Path2D(outline));
  }
  for (const side of [-1, 1]) {
    const hip = side * 11;
    const toe = hip + 3 + side * step * 10;
    const ankle = 35 - Math.max(0, side * step) * 6;
    const knee = hip + side * 4 - 3;
    brush('M' + hip + ' 20 Q' + knee + ' 27 ' + (toe + 1) + ' ' + ankle, ink, 3.7);
    brush('M' + (toe + 1) + ' ' + ankle + ' q-2 4 -8 2', ink, 4.4);
    brush('M' + (toe - 5) + ' ' + (ankle + 2) + ' l2 -.5', '#daac63', 1.5);
  }
  // Two offset leaves and the turned corner give the paper a readable thickness.
  ctx.save();
  ctx.translate(4.5, 1.5);
  ctx.fillStyle = electric ? '#619f9a' : '#a178ac';
  ctx.fill(page);
  ctx.lineWidth = 2.3;
  ctx.strokeStyle = ink;
  ctx.stroke(page);
  ctx.restore();
  const paper = ctx.createLinearGradient(-25, -27, 22, 25);
  paper.addColorStop(0, '#fff7d2');
  paper.addColorStop(.56, electric ? '#ffe69b' : '#f0d3ee');
  paper.addColorStop(1, electric ? '#d6a957' : '#b59aca');
  ctx.fillStyle = paper;
  ctx.fill(page);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.stroke(page);
  brush('M-23 -25 Q-14 -31 -7 -28 M17 -28 l6 -.8 M-21 15 l-1 6 M12 20 q6 1 9 -2', '#fff8db', 2);
  brush('M-24 -16 l4 1 M-22 -12 l3 1 M-19 9 q4 -1 6 1 M11 10 l7 -2 M-11 15 q9 -3 17 0', '#987e78', 1.4);
  ctx.fillStyle = accent;
  ctx.fill(electric ? bolt : reflection);
  ctx.fillStyle = ink;
  ctx.fill(eye);
  ctx.fillStyle = '#fff2ba';
  ctx.beginPath();
  ctx.ellipse(0, -3, 8.6, 6.3, .08, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.ellipse(-1 - 1.2 * step, -3, 3.7, 5.6, .04, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.fillRect(-2 - step, -6, 1.8, 6.2);
  ctx.fillStyle = '#fff';
  ctx.beginPath();ctx.arc(-3, -6.1, 1.4, 0, 2 * Math.PI);ctx.fill();
  brush('M15 -29 Q22 -27 27 -34 L24 -21 Z', '#866c84', 1.2);
  ctx.restore();
}

class SpellPageStamp extends HTMLElement {
  static get observedAttributes() { return ['school', 'hidden']; }
  connectedCallback() {
    if (!this.shadowRoot) {
      const shadow = this.attachShadow({mode:'open'});
      const style = document.createElement('style');
      style.textContent = ':host{display:inline-block;width:96px;height:69px;max-width:100%;vertical-align:middle}:host([hidden]){display:none}canvas{display:block;width:100%;height:100%}';
      this.canvas = document.createElement('canvas');
      this.canvas.width = 280;
      this.canvas.height = 200;
      shadow.append(style, this.canvas);
    }
    this.drawWalk();
  }
  attributeChangedCallback() { if (this.isConnected && this.canvas) this.drawWalk(); }
  disconnectedCallback() { cancelAnimationFrame(this.frame); }
  drawWalk() {
    cancelAnimationFrame(this.frame);
    if (this.hidden) return;
    const school = this.getAttribute('school');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      paint(this.canvas, school, 1);
      return;
    }
    const start = performance.now();
    const tick = now => {
      const t = Math.min((now - start) / 1250, 1);
      paint(this.canvas, school, t);
      if (t < 1) this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }
}
customElements.define('spell-page-stamp', SpellPageStamp);
