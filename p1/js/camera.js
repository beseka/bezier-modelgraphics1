import { Mat4 } from './math.js';

function sub(a,b){ return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
function norm(v){ const l=Math.hypot(v[0],v[1],v[2])||1; return [v[0]/l,v[1]/l,v[2]/l]; }
function cross(a,b){ return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }
function dot(a,b){ return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }

function lookAt(eye, target, up){
  const z = norm(sub(eye, target));
  const x = norm(cross(up, z));
  const y = cross(z, x);

  const m = new Float32Array(16);
  m[0]=x[0]; m[4]=x[1]; m[8]=x[2];   m[12]=-dot(x, eye);
  m[1]=y[0]; m[5]=y[1]; m[9]=y[2];   m[13]=-dot(y, eye);
  m[2]=z[0]; m[6]=z[1]; m[10]=z[2];  m[14]=-dot(z, eye);
  m[3]=0;    m[7]=0;    m[11]=0;     m[15]=1;
  return m;
}

export const Camera = {
  params: {
    eye:    [0, 0, 5],
    target: [0, 0, 0],
    up:     [0, 1, 0],
  },
  viewMatrix(){
    const p = this.params;
    return lookAt(p.eye, p.target, p.up);
  },
  dump(m){ return Mat4.toString(m); }
};
