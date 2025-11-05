export const Mat4 = {
  identity() {
    return new Float32Array([
      1,0,0,0,
      0,1,0,0,
      0,0,1,0,
      0,0,0,1
    ]);
  },

  multiply(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        out[c*4 + r] =
          a[0*4 + r]*b[c*4 + 0] +
          a[1*4 + r]*b[c*4 + 1] +
          a[2*4 + r]*b[c*4 + 2] +
          a[3*4 + r]*b[c*4 + 3];
      }
    }
    return out;
  },

  translate(tx, ty, tz) {
    const m = Mat4.identity();
    m[12] = tx; m[13] = ty; m[14] = tz;
    return m;
  },

  scale(sx, sy, sz) {
    const m = Mat4.identity();
    m[0] = sx; m[5] = sy; m[10] = sz;
    return m;
  },

  rotateX(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    const m = Mat4.identity();
    m[5]=c; m[6]=s; m[9]=-s; m[10]=c;
    return m;
  },

  rotateY(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    const m = Mat4.identity();
    m[0]=c; m[2]=-s; m[8]=s; m[10]=c;
    return m;
  },

  rotateZ(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    const m = Mat4.identity();
    m[0]=c; m[1]=s; m[4]=-s; m[5]=c;
    return m;
  },

  toString(m) {
    const rows = [];
    for (let r=0; r<4; r++) {
      rows.push(
        `${m[0*4+r].toFixed(3)}  ${m[1*4+r].toFixed(3)}  ${m[2*4+r].toFixed(3)}  ${m[3*4+r].toFixed(3)}`
      );
    }
    return rows.join('\n');
  },
};

export function perspective(fovDeg, aspect, near, far){
  const f = 1 / Math.tan((fovDeg * Math.PI / 180) / 2);
  const nf = 1 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / aspect; m[4] = 0; m[8]  = 0;                 m[12] = 0;
  m[1] = 0;          m[5] = f; m[9]  = 0;                 m[13] = 0;
  m[2] = 0;          m[6] = 0; m[10] = (far + near) * nf; m[14] = (2 * far * near) * nf;
  m[3] = 0;          m[7] = 0; m[11] = -1;                m[15] = 0;
  return m;
}

export function orthographic(left, right, bottom, top, near, far){
  const lr = 1 / (right - left);
  const bt = 1 / (top - bottom);
  const nf = 1 / (far - near);
  const m = new Float32Array(16);
  m[0] = 2 * lr; m[4] = 0;        m[8]  = 0;         m[12] = -(right + left) * lr;
  m[1] = 0;      m[5] = 2 * bt;   m[9]  = 0;         m[13] = -(top + bottom) * bt;
  m[2] = 0;      m[6] = 0;        m[10] = -2 * nf;   m[14] = -(far + near) * nf;
  m[3] = 0;      m[7] = 0;        m[11] = 0;         m[15] = 1;
  return m;
}
