export const Bezier = {
  params: {
    P0: [-3,  0, 0],
    P1: [-1,  2, 0],
    P2: [ 1, -2, 0],
    P3: [ 3,  0, 0],
  },

  eval(t){
    const u = 1 - t;
    const b0 = u*u*u;
    const b1 = 3*u*u*t;
    const b2 = 3*u*t*t;
    const b3 = t*t*t;
    const p = this.params;
    return [
      b0*p.P0[0] + b1*p.P1[0] + b2*p.P2[0] + b3*p.P3[0],
      b0*p.P0[1] + b1*p.P1[1] + b2*p.P2[1] + b3*p.P3[1],
      b0*p.P0[2] + b1*p.P1[2] + b2*p.P2[2] + b3*p.P3[2],
    ];
  },

  tangent(t){
    const u = 1 - t;
    const p = this.params;
    const dx = 3*u*u*(p.P1[0]-p.P0[0]) + 6*u*t*(p.P2[0]-p.P1[0]) + 3*t*t*(p.P3[0]-p.P2[0]);
    const dy = 3*u*u*(p.P1[1]-p.P0[1]) + 6*u*t*(p.P2[1]-p.P1[1]) + 3*t*t*(p.P3[1]-p.P2[1]);
    const dz = 3*u*u*(p.P1[2]-p.P0[2]) + 6*u*t*(p.P2[2]-p.P1[2]) + 3*t*t*(p.P3[2]-p.P2[2]);
    return [dx, dy, dz];
  },

  sample(n=100){
    const out = new Float32Array((n+1)*3);
    for(let i=0;i<=n;i++){
      const t = i/n;
      const [x,y,z] = this.eval(t);
      out[i*3+0]=x; out[i*3+1]=y; out[i*3+2]=z;
    }
    return out;
  },

  controlPoly(){
    const p = this.params;
    return new Float32Array([
      p.P0[0],p.P0[1],p.P0[2],
      p.P1[0],p.P1[1],p.P1[2],
      p.P2[0],p.P2[1],p.P2[2],
      p.P3[0],p.P3[1],p.P3[2],
    ]);
  }
};
