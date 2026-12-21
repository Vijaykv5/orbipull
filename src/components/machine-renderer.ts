import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { machineGeometry } from './machine-geometry';

const vertex = `
attribute vec3 position, normal;
attribute vec2 surface;
uniform vec2 angle;
uniform float aspect, churn;
varying vec3 p, n, localPos;
varying vec2 mat;
vec3 spin(vec3 v){
  vec2 c=cos(angle), s=sin(angle);
  float z=c.x*v.z-s.x*v.x;
  return vec3(c.x*v.x+s.x*v.z,c.y*v.y-s.y*z,s.y*v.y+c.y*z);
}
void main(){
  localPos=position;
  vec3 pos=position, norm=normalize(normal);
  if(surface.x>3.5 && surface.x<7.5){
    float a=churn;
    mat2 rotation=mat2(cos(a),-sin(a),sin(a),cos(a));
    pos.xz=rotation*pos.xz;
    norm.xz=rotation*norm.xz;
    pos.y+=.035*sin(churn*4.+position.x*6.)*min(1.,churn);
  }
  p=spin(pos);
  n=spin(norm);
  mat=surface;
  gl_Position=vec4(p.x/(2.15*aspect),p.y/2.15,-p.z*.25,1.-p.z*.1);
}`;

// Studio lights stay in camera space as the materials rotate through them.
const fragment = `
precision highp float;
varying vec3 p, n, localPos;
varying vec2 mat;
uniform float energy;
float beam(float x,float width){return 1.-smoothstep(0.,width,abs(x));}
void main(){
  vec3 N=normalize(n), V=normalize(vec3(0.,0.,10.)-p), R=reflect(-V,N);
  float rim=pow(1.-clamp(dot(N,V),0.,1.),3.);
  float key=max(0.,dot(N,normalize(vec3(-.58,.85,.64))));
  float strip=beam(R.x+.91,.13)+.68*beam(R.x-.95,.11);
  float sky=beam(R.y-.88,.14);
  float gloss=pow(max(0.,dot(R,normalize(vec3(-.65,.86,.45)))),34.);
  vec3 ice=vec3(.36,.81,1.);
  vec3 color;
  float alpha=1.;
  float m=mat.x;
  if(m>7.5){
    float window=strip*smoothstep(.02,.26,R.y)*(1.-smoothstep(.42,.60,R.y));
    float shine=window*.94+gloss*.26+sky*.13;
    float crown=beam(p.x,.56)*smoothstep(1.06,1.8,p.y);
    color=mix(vec3(.08,.55,1.),vec3(.78,.97,1.),min(1.,shine*2.+rim+crown));
    alpha=min(1.,.14+rim*1.22+shine+crown*.45+energy*rim*.36);
  }else if(m>3.5){
    vec3 tint=m<4.5?vec3(.18,.88,.92):m<5.5?vec3(.025,.27,.9):m<6.5?vec3(.65,.18,.91):vec3(.035,.03,.05);
    color=tint*(.62+.33*key+.095*N.y+.085*R.y)+.17*ice*rim;
    color+=vec3(.16,.19,.21)*(strip+sky)+gloss*.85;
    vec3 seam=m>6.5?vec3(.95,.69,.18):vec3(.8,.89,.96);
    color=mix(color,seam,beam(mat.y,.035)*.85);
    color*=.69+.31*smoothstep(-.37,.84,p.z);
  }else if(m>2.5){
    color=ice+vec3(.25+.38*energy);
  }else if(m>1.5){
    color=vec3(.006,.025,.094)+ice*(rim*.34+.05*key);
  }else if(m>.5){
    float metal=.54+.24*sin(8.*R.y+3.*R.x)+.14*R.y+.2*key;
    if(localPos.z>1.015 && localPos.z<1.025 && localPos.y>-.9){
      vec2 d=localPos.xy+vec2(0.,.56);
      float a=atan(d.y,d.x)+R.x*1.6;
      metal=.78+.16*sin(4.*a)+.07*cos(2.*a)+.02*sin(420.*length(d));
      metal-=.24*beam(abs(d.x-.19*d.y)-.057,.026);
    }else if(localPos.y<-.99 && localPos.z>1.){
      metal=.72+.24*beam(localPos.x+R.x*.5,.25)+.12*sin(24.*localPos.y);
    }
    color=vec3(.81,.86,.98)*metal+vec3(strip*.52+sky*.48+gloss)+ice*rim*.46;
  }else{
    color=vec3(.006,.049,.39)+vec3(.014,.104,.32)*(key+.37*R.y);
    color+=vec3(.02,.29,.72)*beam(abs(N.x)-.71,.28);
    color+=ice*(.27*strip+.34*sky+rim*(.86+energy*.46))+gloss*.95;
    color+=ice*energy*.35*beam(p.y+1.68,.36);
  }
  gl_FragColor=vec4(color,alpha);
}`;

export function createRenderer(gl: ExpoWebGLRenderingContext) {
  const program = gl.createProgram()!;
  function compile(type: number, source: string) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) ?? 'Shader compilation failed');
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  compile(gl.VERTEX_SHADER, vertex);
  compile(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program) ?? 'Shader link failed');
  gl.useProgram(program);
  const { vertices, indices, solidCount } = machineGeometry();
  const count = indices.length;
  const mesh = gl.createBuffer(),
    faces = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  for (const [i, name] of ['position', 'normal', 'surface'].entries()) {
    const loc = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, i === 2 ? 2 : 3, gl.FLOAT, false, 32, i * 12);
  }
  const angle = gl.getUniformLocation(program, 'angle'),
    aspect = gl.getUniformLocation(program, 'aspect'),
    energy = gl.getUniformLocation(program, 'energy'),
    churn = gl.getUniformLocation(program, 'churn');
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.clearColor(0, 0, 0, 0);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return {
    draw(yaw: number, pitch: number, speed: number, motion = 0) {
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight;
      if (!w || !h) return;
      gl.viewport(0, 0, w, h);
      gl.uniform1f(aspect, w / h);
      gl.uniform2f(angle, yaw, pitch);
      gl.uniform1f(churn, motion);
      gl.uniform1f(energy, Math.min(1, Math.abs(speed) * 70));
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, solidCount, gl.UNSIGNED_SHORT, 0);
      gl.enable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
      gl.drawElements(gl.TRIANGLES, count - solidCount, gl.UNSIGNED_SHORT, solidCount * 2);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.endFrameEXP();
    },
    dispose() {
      gl.deleteBuffer(mesh);
      gl.deleteBuffer(faces);
      gl.deleteProgram(program);
    },
  };
}
