// The lotus of light behind the statue. Five rings of petals open as you breathe in and fold as you breathe out.
// The graphics chip draws it on a small sheet of its own: it is all soft, so nothing is lost. A phone that cannot do this keeps the plain dark.
const VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FRAGMENT = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 size,eye;uniform float px,wide,t,br,light,low;
float grain(vec2 p){p=fract(p*vec2(.12334,.45621));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,size.y*px-gl_FragCoord.y)/px,c=(p-eye)/wide;    // measured in statue widths from the middle of the flower
  float r=length(c),an=atan(c.x,-c.y),cov=0.;vec3 col=vec3(0.);
  for(int i=0;i<5;i++){
    float f=float(i),n=i==0?8.:i==1?12.:i==2?16.:i==3?20.:24.;
    float o=smoothstep(f*.05-.04,.80+f*.055,br);                             // each ring opens a little after the one inside it
    float R=(.30+f*.145)*mix(.62,1.04,o),w=6.28318/n,x=(mod(an+f*w*.5+w*.5,w)-w*.5)/(w*.5);
    float side=max(0.,1.-abs(x)/mix(.88,1.02,o)),edge=R*(.56+.44*pow(side+1e-4,mix(.74,.58,o))),soft=.012+f*.005;
    float in_=1.-smoothstep(-soft*1.6,soft,r-edge),u=clamp(r/R,0.,1.),e=(r-edge)/(.008+.003*f);
    float body=in_*mix(.16,1.,smoothstep(.28,1.,u))*(.88+.12*cos(x*10.)*u)*(1.-.38*smoothstep(.15,1.,abs(x))),rim=exp(-min(e*e,40.))*side;
    vec3 k=i==0?vec3(1.,.518,.270):i==1?vec3(.903,.203,.230):i==2?vec3(.640,.084,.176):i==3?vec3(.270,.040,.176):vec3(.023,.130,.250);
    col+=k*(body*mix(.34,.62,o)+rim*mix(.10,.20,o))*(1.-.62*cov)*(1.-.09*f);cov=max(cov,in_*(.55+.45*u));
  }
  float wave=.5+.5*sin(r*34.-t*.9);                                          // still water, moving slowly outward
  col+=vec3(1.,.548,.230)*exp(-r*mix(8.5,5.2,br))*mix(.26,.62,br)+vec3(.0025,.029,.078)*exp(-r*.85)*(.85+.22*wave*exp(-r*1.2))*(1.-.6*cov);
  float y=p.y/size.y;col*=mix(1.,.17,smoothstep(.50,.80,y)*low)*mix(.42,1.,smoothstep(.03,.13,y))*light;    // calm where the words are
  col=sqrt(col/(1.+.30*col));gl_FragColor=vec4(max(vec3(0.),col+(grain(gl_FragCoord.xy)-.5)/150.*min(1.,light*8.)),1.);
}`;
const NAMES = ['size', 'eye', 'px', 'wide', 't', 'br', 'light', 'low'], SHARP = 0.6;

export class Aura {
  /** Gives null where the phone cannot draw it. again() is called when the phone hands the graphics chip back. */
  static on(before, again) { try { const a = new Aura(before, again); return a.g ? a : null; } catch { document.getElementById('aura')?.remove(); return null; } }
  constructor(before, again) {
    const cv = (this.cv = document.createElement('canvas')); cv.id = 'aura'; cv.setAttribute('aria-hidden', 'true');
    this.g = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true }); if (!this.g) return;
    this.build(); before.before(cv);
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.u = null; cv.style.visibility = 'hidden'; });
    cv.addEventListener('webglcontextrestored', () => { try { this.build(); cv.style.visibility = ''; again(); } catch { /* the plain dark stays */ } });
  }
  build() {
    const { g } = this, part = (type, text) => { const s = g.createShader(type); g.shaderSource(s, text); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; }, p = g.createProgram();
    g.attachShader(p, part(g.VERTEX_SHADER, VERTEX)); g.attachShader(p, part(g.FRAGMENT_SHADER, FRAGMENT)); g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    this.u = Object.fromEntries(NAMES.map((n) => [n, g.getUniformLocation(p, n)])); this.cv.width = 0;
  }
  /** x, y: the middle of the flower; wide: the statue's width, all in screen pixels. br: 0 breathed out, 1 breathed in. */
  draw({ w, h, x, y, wide, t, br, light, low }) {
    const { g, u, cv } = this; if (!u) return; const W = Math.round(w * SHARP), H = Math.round(h * SHARP); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; g.viewport(0, 0, W, H); }
    g.uniform2f(u.size, w, h); g.uniform2f(u.eye, x, y); g.uniform1f(u.px, W / w); g.uniform1f(u.wide, wide); g.uniform1f(u.t, t % 6283.18); g.uniform1f(u.br, br); g.uniform1f(u.light, light); g.uniform1f(u.low, low); g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
