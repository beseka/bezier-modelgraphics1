import { Mat4, perspective, orthographic } from './math.js';
import { Camera } from './camera.js';
import { Bezier } from './bezier.js';

let gl, program, uM, uV, uP, uColor;
let vaoCube, vaoCurve, vboCurve, vaoCtrl, vboCtrl;
let vaoAxisX, vaoAxisY, vaoAxisZ;

const defaults = {
  model: { tx:0, ty:0, tz:0, rx:0, ry:0, rz:0, sx:1, sy:1, sz:1, order:'TRS' },
  camera:{ eye:[0,0,5], target:[0,0,0], up:[0,1,0] },
  proj:  { type:'perspective', autoAspect:true, aspect:1.6, fov:60, near:0.1, far:50, orthoSize:3, nearO:-10, farO:10 },
  bezier:{ P0:[-3,0,0], P1:[-1,2,0], P2:[1,-2,0], P3:[3,0,0] },
  curve: { showCurve:true, t:0, follow:false, speed:0.5 }
};

const params = structuredClone(defaults.model);
const proj   = structuredClone(defaults.proj);
const curveState = { ...defaults.curve };
Camera.params.eye    = [...defaults.camera.eye];
Camera.params.target = [...defaults.camera.target];
Camera.params.up     = [...defaults.camera.up];
Bezier.params.P0 = [...defaults.bezier.P0];
Bezier.params.P1 = [...defaults.bezier.P1];
Bezier.params.P2 = [...defaults.bezier.P2];
Bezier.params.P3 = [...defaults.bezier.P3];

let lastTime = 0;

function deg2rad(d){ return d * Math.PI / 180; }

// Matrices
function modelMatrix(){
  let T;
  if (curveState.follow) {
    const [x,y,z] = Bezier.eval(curveState.t);
    T = Mat4.translate(x, y, z);
  } else {
    T = Mat4.translate(params.tx, params.ty, params.tz);
  }
  const Rx = Mat4.rotateX(deg2rad(params.rx));
  const Ry = Mat4.rotateY(deg2rad(params.ry));
  const Rz = Mat4.rotateZ(deg2rad(params.rz));
  const S  = Mat4.scale(params.sx, params.sy, params.sz);

  if (params.order === 'TRS') {
    return Mat4.multiply(Mat4.multiply(Mat4.multiply(Mat4.multiply(T, Rz), Ry), Rx), S);
  } else {
    return Mat4.multiply(Mat4.multiply(Mat4.multiply(Mat4.multiply(Rz, Ry), Rx), T), S);
  }
}

function makeProjection(){
  const aspect = proj.autoAspect ? (gl.canvas.width / gl.canvas.height || 1) : proj.aspect;
  if (proj.type === 'perspective') {
    return perspective(proj.fov, aspect, proj.near, proj.far);
  } else {
    const top = proj.orthoSize, bottom = -proj.orthoSize;
    const right = proj.orthoSize * aspect, left = -right;
    return orthographic(left, right, bottom, top, proj.nearO, proj.farO);
  }
}

// Dumps 
function updateDumps(M, V, P){
  const mEl = document.getElementById('dumpM');
  const vEl = document.getElementById('dumpV');
  const pEl = document.getElementById('dumpP');
  if (mEl) mEl.textContent = `Order: ${params.order}\n\n${Mat4.toString(M)}`;
  if (vEl) vEl.textContent = Camera.dump(V);
  const a = (gl.canvas.width/gl.canvas.height).toFixed(2);
  const pInfo = proj.type === 'perspective'
    ? `P: perspective (fov=${proj.fov}, near=${proj.near}, far=${proj.far}, aspect=${a})`
    : `P: orthographic (size=${proj.orthoSize}, near=${proj.nearO}, far=${proj.farO}, aspect=${a})`;
  if (pEl) pEl.textContent = pInfo + '\n\n' + Mat4.toString(P);
}

// Boot / Loop 
export function boot(){
  const canvas = document.getElementById('gl');
  gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  if(!gl){ alert('WebGL not supported'); return; }

  resizeCanvasToDisplaySize(canvas);
  window.addEventListener('resize', ()=>{ resizeCanvasToDisplaySize(canvas); });

  program = createProgram(VS, FS);
  gl.useProgram(program);
  uM = gl.getUniformLocation(program, 'u_M');
  uV = gl.getUniformLocation(program, 'u_V');
  uP = gl.getUniformLocation(program, 'u_P');
  uColor = gl.getUniformLocation(program, 'u_Color');

  // IŞIK (daha aydınlık sahne)
  const uLightDir = gl.getUniformLocation(program, 'u_LightDir');
  const uAmbient  = gl.getUniformLocation(program, 'u_Ambient');
  gl.uniform3f(uLightDir, -0.4, 0.8, 0.6); 
  gl.uniform1f(uAmbient, 0.50);            

  vaoCube = createCube();      
  createCurveBuffers();        
  createAxes();                 

  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0.94, 0.96, 0.99, 1.0);

  initUI();
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function loop(now){
  const dt = Math.max(0, (now - lastTime) / 1000);
  lastTime = now;

  if (curveState.follow) {
    curveState.t = (curveState.t + curveState.speed * dt) % 1.0;
    const tEl = document.getElementById('tVal');
    if (tEl) tEl.value = curveState.t.toFixed(3);
  }
  draw();
  requestAnimationFrame(loop);
}

function draw(){
  const M = modelMatrix();
  const V = Camera.viewMatrix();
  const P = makeProjection();

  gl.viewport(0,0,gl.canvas.width, gl.canvas.height);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(program);

  if (document.getElementById('showAxes')?.checked) {
    gl.bindVertexArray(vaoAxisX);
    gl.uniformMatrix4fv(uM, false, Mat4.identity());
    gl.uniformMatrix4fv(uV, false, V);
    gl.uniformMatrix4fv(uP, false, P);
    gl.uniform4f(uColor, 0.85, 0.25, 0.25, 1.0);
    gl.drawArrays(gl.LINES, 0, 2);

    gl.bindVertexArray(vaoAxisY);
    gl.uniform4f(uColor, 0.30, 0.85, 0.30, 1.0);
    gl.drawArrays(gl.LINES, 0, 2);

    gl.bindVertexArray(vaoAxisZ);
    gl.uniform4f(uColor, 0.25, 0.55, 0.95, 1.0);
    gl.drawArrays(gl.LINES, 0, 2);
  }

  // Bézier curve + control polygon -> açık
  if (document.getElementById('showCurve')?.checked) {
    gl.bindVertexArray(vaoCurve);
    gl.uniformMatrix4fv(uM, false, Mat4.identity());
    gl.uniformMatrix4fv(uV, false, V);
    gl.uniformMatrix4fv(uP, false, P);
    gl.uniform4f(uColor, 0.10, 0.60, 0.95, 1.0);   
    gl.drawArrays(gl.lineStrip || gl.LINE_STRIP, 0, curveVertexCount);

    gl.bindVertexArray(vaoCtrl);
    gl.uniform4f(uColor, 0.95, 0.75, 0.25, 1.0);   // control
    gl.drawArrays(gl.LINES, 0, 2);                 // P0-P1
    gl.drawArrays(gl.LINES, 1, 2);                 // P1-P2
    gl.drawArrays(gl.LINES, 2, 2);                 // P2-P3
  }


  gl.bindVertexArray(vaoCube);
  gl.uniformMatrix4fv(uM, false, M);
  gl.uniformMatrix4fv(uV, false, V);
  gl.uniformMatrix4fv(uP, false, P);
  gl.uniform4f(uColor, 0.9, 0.9, 0.9, 1.0); 
  gl.drawArrays(gl.TRIANGLES, 0, 36);

  updateDumps(M, V, P);
}

// ===== UI =====
function initUI(){
  // Model
  bindInputs(['tx','ty','tz','rx','ry','rz','sx','sy','sz'], (id,v)=>{ params[id]=parseFloat(v); });
  bindSelect('order', v=>{ params.order=v; });

  // Camera
  mapInput('eyeX', v=>Camera.params.eye[0]=parseFloat(v));
  mapInput('eyeY', v=>Camera.params.eye[1]=parseFloat(v));
  mapInput('eyeZ', v=>Camera.params.eye[2]=parseFloat(v));
  mapInput('targetX', v=>Camera.params.target[0]=parseFloat(v));
  mapInput('targetY', v=>Camera.params.target[1]=parseFloat(v));
  mapInput('targetZ', v=>Camera.params.target[2]=parseFloat(v));
  mapInput('upY', v=>Camera.params.up[1]=parseFloat(v));

  // Projection
  bindSelect('projType', v=>{ proj.type=v; toggleProjBlocks(); });
  mapCheck('autoAspect', v=>proj.autoAspect=v);
  mapInput('aspect', v=>proj.aspect=parseFloat(v));
  mapInput('fov', v=>proj.fov=parseFloat(v));
  mapInput('near', v=>proj.near=parseFloat(v));
  mapInput('far', v=>proj.far=parseFloat(v));
  mapInput('orthoSize', v=>proj.orthoSize=parseFloat(v));
  mapInput('nearO', v=>proj.nearO=parseFloat(v));
  mapInput('farO', v=>proj.farO=parseFloat(v));
  toggleProjBlocks();

  // Bezier
  const bmap = { p0x:['P0',0], p0y:['P0',1], p0z:['P0',2],
                 p1x:['P1',0], p1y:['P1',1], p1z:['P1',2],
                 p2x:['P2',0], p2y:['P2',1], p2z:['P2',2],
                 p3x:['P3',0], p3y:['P3',1], p3z:['P3',2] };
  Object.keys(bmap).forEach(id=>{
    const el = document.getElementById(id);
    el?.addEventListener('input', ()=>{
      const [P,i] = bmap[id];
      Bezier.params[P][i] = parseFloat(el.value);
      updateCurveBuffers();
    });
  });

  mapCheck('showCurve', v=>curveState.showCurve=v);
  mapInput('tVal', v=>{ curveState.t=parseFloat(v); });
  mapCheck('follow', v=>{ curveState.follow=v; });
  mapInput('speed', v=>{ curveState.speed=parseFloat(v); });

  mapCheck('showAxes', _=>{});

  // Part E buttons
  document.getElementById('btnPlay')?.addEventListener('click', ()=>{ curveState.follow = true; });
  document.getElementById('btnPause')?.addEventListener('click', ()=>{ curveState.follow = false; });
  document.getElementById('btnCenter')?.addEventListener('click', centerView);
  document.getElementById('btnReset')?.addEventListener('click', resetAll);

  document.getElementById('btnExport')?.addEventListener('click', exportJSON);
  document.getElementById('btnImport')?.addEventListener('click', ()=> document.getElementById('fileImport')?.click());
  document.getElementById('fileImport')?.addEventListener('change', importJSON);
}

function bindInputs(ids, setter){
  ids.forEach(id=>{
    const el = document.getElementById(id);
    el?.addEventListener('input', ()=> setter(id, el.value));
  });
}
function bindSelect(id, setter){
  const el = document.getElementById(id);
  el?.addEventListener('change', ()=> setter(el.value));
}
function mapInput(id, fn){
  const el = document.getElementById(id);
  el?.addEventListener('input', ()=> fn(el.value));
}
function mapCheck(id, fn){
  const el = document.getElementById(id);
  el?.addEventListener('change', ()=> fn(el.checked));
}
function toggleProjBlocks(){
  const persp = document.getElementById('perspBlock');
  const ortho = document.getElementById('orthoBlock');
  if (persp) persp.style.display = (proj.type==='perspective') ? '' : 'none';
  if (ortho) ortho.style.display = (proj.type==='orthographic') ? '' : 'none';
}

// Helpers: Reset / Center / Import-Export 
function resetAll(){
  Object.assign(params, structuredClone(defaults.model));
  Object.assign(proj,   structuredClone(defaults.proj));
  Object.assign(Camera.params, structuredClone(defaults.camera));
  Object.assign(Bezier.params, structuredClone(defaults.bezier));
  Object.assign(curveState, structuredClone(defaults.curve));

  setVal('tx',0); setVal('ty',0); setVal('tz',0);
  setVal('rx',0); setVal('ry',0); setVal('rz',0);
  setVal('sx',1); setVal('sy',1); setVal('sz',1);
  setSelect('order','TRS');

  setVal('eyeX',0); setVal('eyeY',0); setVal('eyeZ',5);
  setVal('targetX',0); setVal('targetY',0); setVal('targetZ',0);
  setVal('upY',1);

  setSelect('projType','perspective');
  setCheck('autoAspect', true);
  setVal('aspect',1.6);
  setVal('fov',60); setVal('near',0.1); setVal('far',50);
  setVal('orthoSize',3); setVal('nearO',-10); setVal('farO',10);

  setVal('p0x',-3); setVal('p0y',0); setVal('p0z',0);
  setVal('p1x',-1); setVal('p1y',2); setVal('p1z',0);
  setVal('p2x', 1); setVal('p2y',-2); setVal('p2z',0);
  setVal('p3x', 3); setVal('p3y',0); setVal('p3z',0);

  setCheck('showCurve', true);
  setVal('tVal',0);
  setCheck('follow', false);
  setVal('speed',0.5);

  setCheck('showAxes', true);

  updateCurveBuffers();
}
function centerView(){
  const mid = Bezier.eval(0.5);
  Camera.params.target = [...mid];
  Camera.params.eye[0] = mid[0];
  Camera.params.eye[1] = mid[1];
  Camera.params.eye[2] = mid[2] + 5;
  setVal('targetX', mid[0]); setVal('targetY', mid[1]); setVal('targetZ', mid[2]);
  setVal('eyeX', Camera.params.eye[0]); setVal('eyeY', Camera.params.eye[1]); setVal('eyeZ', Camera.params.eye[2]);
}
function exportJSON(){
  const payload = {
    model: params,
    camera: Camera.params,
    proj,
    bezier: Bezier.params,
    curve: curveState
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'scene_params_light.json';
  a.click();
  URL.revokeObjectURL(a.href);
}
function importJSON(e){
  const file = e.target.files?.[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = ()=>{
    try{
      const data = JSON.parse(reader.result);
      Object.assign(params, data.model ?? {});
      Object.assign(Camera.params, data.camera ?? {});
      Object.assign(proj, data.proj ?? {});
      Object.assign(Bezier.params, data.bezier ?? {});
      Object.assign(curveState, data.curve ?? {});
      reflectToUI();
      updateCurveBuffers();
    }catch(err){ console.error(err); }
  };
  reader.readAsText(file);
}
function reflectToUI(){
  setVal('tx',params.tx); setVal('ty',params.ty); setVal('tz',params.tz);
  setVal('rx',params.rx); setVal('ry',params.ry); setVal('rz',params.rz);
  setVal('sx',params.sx); setVal('sy',params.sy); setVal('sz',params.sz);
  setSelect('order',params.order);

  setVal('eyeX',Camera.params.eye[0]); setVal('eyeY',Camera.params.eye[1]); setVal('eyeZ',Camera.params.eye[2]);
  setVal('targetX',Camera.params.target[0]); setVal('targetY',Camera.params.target[1]); setVal('targetZ',Camera.params.target[2]);
  setVal('upY',Camera.params.up[1]);

  setSelect('projType',proj.type);
  setCheck('autoAspect',proj.autoAspect);
  setVal('aspect',proj.aspect);
  setVal('fov',proj.fov); setVal('near',proj.near); setVal('far',proj.far);
  setVal('orthoSize',proj.orthoSize); setVal('nearO',proj.nearO); setVal('farO',proj.farO);

  setVal('p0x',Bezier.params.P0[0]); setVal('p0y',Bezier.params.P0[1]); setVal('p0z',Bezier.params.P0[2]);
  setVal('p1x',Bezier.params.P1[0]); setVal('p1y',Bezier.params.P1[1]); setVal('p1z',Bezier.params.P1[2]);
  setVal('p2x',Bezier.params.P2[0]); setVal('p2y',Bezier.params.P2[1]); setVal('p2z',Bezier.params.P2[2]);
  setVal('p3x',Bezier.params.P3[0]); setVal('p3y',Bezier.params.P3[1]); setVal('p3z',Bezier.params.P3[2]);

  setCheck('showCurve',curveState.showCurve);
  setVal('tVal',curveState.t);
  setCheck('follow',curveState.follow);
  setVal('speed',curveState.speed);
}
function setVal(id,v){ const el=document.getElementById(id); if(el){ el.value = String(v); } }
function setCheck(id,v){ const el=document.getElementById(id); if(el){ el.checked = !!v; } }
function setSelect(id,v){ const el=document.getElementById(id); if(el){ el.value = String(v); } }

// Geometry
let curveVertexCount = 0;

function createCurveBuffers(){

  vaoCurve = gl.createVertexArray();
  vboCurve = gl.createBuffer();
  gl.bindVertexArray(vaoCurve);
  gl.bindBuffer(gl.ARRAY_BUFFER, vboCurve);
  const curveData = Bezier.sample(100);
  gl.bufferData(gl.ARRAY_BUFFER, curveData, gl.DYNAMIC_DRAW);
  curveVertexCount = curveData.length / 3;
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

 
  gl.disableVertexAttribArray(1);
  gl.vertexAttrib4f(1, 0, 0, 0, 0); 
  gl.disableVertexAttribArray(2);
  gl.vertexAttrib3f(2, 0, 0, 1);   

  // control
  vaoCtrl = gl.createVertexArray();
  vboCtrl = gl.createBuffer();
  gl.bindVertexArray(vaoCtrl);
  gl.bindBuffer(gl.ARRAY_BUFFER, vboCtrl);
  const ctrlData = Bezier.controlPoly();
  gl.bufferData(gl.ARRAY_BUFFER, ctrlData, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.disableVertexAttribArray(1); gl.vertexAttrib4f(1, 0,0,0,0);
  gl.disableVertexAttribArray(2); gl.vertexAttrib3f(2, 0,0,1);

  gl.bindVertexArray(null);
}

function updateCurveBuffers(){
  gl.bindBuffer(gl.ARRAY_BUFFER, vboCurve);
  const curveData = Bezier.sample(100);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, curveData);
  curveVertexCount = curveData.length / 3;

  gl.bindBuffer(gl.ARRAY_BUFFER, vboCtrl);
  const ctrlData = Bezier.controlPoly();
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, ctrlData);
}

function createAxes(){
  // X axis
  vaoAxisX = gl.createVertexArray();
  gl.bindVertexArray(vaoAxisX);
  const bx = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bx);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-10,0,0, 10,0,0]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.disableVertexAttribArray(1); gl.vertexAttrib4f(1,0,0,0,0);
  gl.disableVertexAttribArray(2); gl.vertexAttrib3f(2,0,0,1);

  // Y axis
  vaoAxisY = gl.createVertexArray();
  gl.bindVertexArray(vaoAxisY);
  const by = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, by);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0,-10,0, 0,10,0]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.disableVertexAttribArray(1); gl.vertexAttrib4f(1,0,0,0,0);
  gl.disableVertexAttribArray(2); gl.vertexAttrib3f(2,0,0,1);

  // Z axis
  vaoAxisZ = gl.createVertexArray();
  gl.bindVertexArray(vaoAxisZ);
  const bz = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bz);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0,0,-10, 0,0,10]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.disableVertexAttribArray(1); gl.vertexAttrib4f(1,0,0,0,0);
  gl.disableVertexAttribArray(2); gl.vertexAttrib3f(2,0,0,1);

  gl.bindVertexArray(null);
}

function createProgram(vsSrc, fsSrc){
  const vs = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(vs, vsSrc); gl.compileShader(vs);
  if(!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(vs);

  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(fs, fsSrc); gl.compileShader(fs);
  if(!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(fs);

  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw gl.getProgramInfoLog(prog);
  return prog;
}

function createCube(){
  // (36 vertex) 
  const positions = [
    // +X
    1,-1,-1,  1, 1,-1,  1, 1, 1,   1,-1,-1,  1, 1, 1,  1,-1, 1,
    // -X
    -1,-1,-1, -1,-1, 1, -1, 1, 1,  -1,-1,-1, -1, 1, 1, -1, 1,-1,
    // +Y
    -1, 1,-1, -1, 1, 1,  1, 1, 1,  -1, 1,-1,  1, 1, 1,  1, 1,-1,
    // -Y
    -1,-1,-1,  1,-1,-1,  1,-1, 1,  -1,-1,-1,  1,-1, 1, -1,-1, 1,
    // +Z
    -1,-1, 1,  1,-1, 1,  1, 1, 1,  -1,-1, 1,  1, 1, 1, -1, 1, 1,
    // -Z
    -1,-1,-1, -1, 1,-1,  1, 1,-1,  -1,-1,-1,  1, 1,-1,  1,-1,-1,
  ];

  // Normals for face
  const normals = [
    // +X
    1,0,0, 1,0,0, 1,0,0,  1,0,0, 1,0,0, 1,0,0,
    // -X
    -1,0,0,-1,0,0,-1,0,0, -1,0,0,-1,0,0,-1,0,0,
    // +Y
    0,1,0,0,1,0,0,1,0,  0,1,0,0,1,0,0,1,0,
    // -Y
    0,-1,0,0,-1,0,0,-1,0, 0,-1,0,0,-1,0,0,-1,0,
    // +Z
    0,0,1,0,0,1,0,0,1,  0,0,1,0,0,1,0,0,1,
    // -Z
    0,0,-1,0,0,-1,0,0,-1, 0,0,-1,0,0,-1,0,0,-1,
  ];

  // colors
  const faceCols = [
    [1.00,0.58,0.58], 
    [1.00,0.80,0.55], 
    [1.00,0.98,0.60], 
    [0.70,0.95,0.70], 
    [0.65,0.85,1.00], 
    [0.85,0.70,1.00], 
  ];
  const colors = [];
  for(let f=0; f<6; f++){
    for(let i=0;i<6;i++){
      const c = faceCols[f];
      colors.push(c[0], c[1], c[2], 1.0); 
    }
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  // pos (loc=0)
  const bp = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bp);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  // color (loc=1)
  const bc = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bc);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);

  // normal (loc=2)
  const bn = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bn);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);

  gl.bindVertexArray(null);
  return vao;
}

function resizeCanvasToDisplaySize(canvas){
  const dpr = window.devicePixelRatio || 1;
  const w = Math.floor(canvas.clientWidth * dpr);
  const h = Math.floor(canvas.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w; canvas.height = h;
  }
}

// ===== Shaders =====
const VS = `#version 300 es
layout(location=0) in vec3 a_position;
layout(location=1) in vec4 a_color;   
layout(location=2) in vec3 a_normal;

uniform mat4 u_M, u_V, u_P;

out vec3 v_worldN;
out vec3 v_worldPos;
out vec4 v_color;

void main(){
  mat4 MV = u_V * u_M;
  mat3 Nmat = mat3(MV);
  v_worldN = normalize(Nmat * a_normal);
  v_worldPos = (u_M * vec4(a_position,1.0)).xyz;
  v_color = a_color;
  gl_Position = u_P * u_V * u_M * vec4(a_position, 1.0);
}
`;

const FS = `#version 300 es
precision mediump float;

in vec3 v_worldN;
in vec3 v_worldPos;
in vec4 v_color;

uniform vec4 u_Color;       
uniform vec3 u_LightDir;    
uniform float u_Ambient;    

out vec4 outColor;

void main(){
  vec3 base = (v_color.a < 0.5) ? u_Color.rgb : v_color.rgb;
  float ndl = max(dot(normalize(v_worldN), normalize(-u_LightDir)), 0.0);
  float lit = u_Ambient + (1.0 - u_Ambient) * ndl;
  outColor = vec4(base * lit, 1.0);
}
`;
