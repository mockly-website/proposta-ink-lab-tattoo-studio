/* Inchiostro: un'immagine che si disegna (tratto da stencil) e una macchia d'inchiostro che scopre la successiva.
   Uso: var tela = Inchiostro(canvas, [fx, fy]); tela.disegna({da, a, tratto, macchia, seme, linee}) */
window.Inchiostro = (function () {
  var V = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  var F = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'varying vec2 v;uniform sampler2D A,B;uniform vec2 res,sa,sb,fuoco,seme;',
    'uniform float tratto,macchia,linee;',
    'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){return .5*n(p)+.25*n(p*2.03)+.125*n(p*4.01)+.0625*n(p*8.05);}',
    'vec2 copri(vec2 s){float k=max(res.x/s.x,res.y/s.y);return (v*res-(res-s*k)*fuoco)/(s*k);}',
    'void main(){',
    ' vec3 nero=vec3(.047,.043,.035),oro=vec3(.804,.612,.38);',
    ' vec2 q=v*vec2(res.x/res.y,1.);',
    ' vec3 da;',
    ' if(linee>.5){',
    /* lo stencil si traccia dall\'alto verso il basso, con la punta che brilla */
    '  float f=v.y*.8+fbm(q*4.)*.35;',
    '  float fronte=tratto*1.25;',
    '  float visto=1.-smoothstep(fronte-.03,fronte,f);',
    '  float punta=smoothstep(.09,0.,abs(fronte-f))*step(tratto,.999);',
    '  float l=texture2D(A,copri(sa)).r;',
    '  da=nero+oro*l*visto*.92+vec3(1.,.9,.74)*l*punta;',
    ' } else da=texture2D(A,copri(sa)).rgb;',
    /* la macchia parte dal seme e si allarga con un bordo sfrangiato */
    ' vec2 s=seme*vec2(res.x/res.y,1.);',
    ' float lontano=length(vec2(res.x/res.y,1.));',
    ' float f=distance(q,s)/lontano*.95+fbm(q*3.2+seme*7.)*.7+(n(q*38.)-.5)*.05;',
    ' float fronte=macchia*1.72-.04;',
    ' float dentro=1.-smoothstep(fronte-.006,fronte+.006,f);',
    ' float vivo=step(.001,macchia)*step(macchia,.999);',
    ' float alone=smoothstep(.16,0.,f-fronte)*step(fronte,f)*vivo;',
    ' float filo=smoothstep(.014,0.,abs(f-fronte))*vivo;',
    ' float umido=smoothstep(.13,0.,fronte-f)*dentro*vivo;',
    ' vec3 b=texture2D(B,copri(sb)).rgb*(1.-umido*.85);',
    ' vec3 c=mix(mix(da,nero,alone*.92),b,dentro);',
    ' c=mix(c,oro,filo*.8);',
    ' gl_FragColor=vec4(c,1.);',
    '}'
  ].join('\n');

  var cache = {};
  function carica(src) {
    if (!cache[src]) cache[src] = new Promise(function (ok, no) {
      var i = new Image();
      i.onload = function () { ok(i); };
      i.onerror = no;
      i.src = src;
    });
    return cache[src];
  }

  function crea(canvas, fuoco) {
    var gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (!gl) return null;
    var prog, loc = {}, tex = new Map(), ultimo = null;

    function prepara() {
      function sh(tipo, src) {
        var s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); return s;
      }
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, V));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, F));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var p = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(p);
      gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
      ['A', 'B', 'res', 'sa', 'sb', 'fuoco', 'seme', 'tratto', 'macchia', 'linee'].forEach(function (k) {
        loc[k] = gl.getUniformLocation(prog, k);
      });
      gl.uniform1i(loc.A, 0);
      gl.uniform1i(loc.B, 1);
      gl.uniform2f(loc.fuoco, fuoco ? fuoco[0] : .5, fuoco ? fuoco[1] : .5);
      return true;
    }
    if (!prepara()) return null;

    function lega(unita, img) {
      gl.activeTexture(gl.TEXTURE0 + unita);
      var t = tex.get(img);
      if (t) { gl.bindTexture(gl.TEXTURE_2D, t); return; }
      t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      tex.set(img, t);
    }

    function misura() {
      var d = Math.min(window.devicePixelRatio || 1, 1.75);
      var w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
      if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
    }

    function disegna(o) {
      ultimo = o;
      misura();
      gl.viewport(0, 0, canvas.width, canvas.height);
      lega(0, o.da);
      lega(1, o.a);
      gl.uniform2f(loc.res, canvas.width, canvas.height);
      gl.uniform2f(loc.sa, o.da.naturalWidth, o.da.naturalHeight);
      gl.uniform2f(loc.sb, o.a.naturalWidth, o.a.naturalHeight);
      gl.uniform2f(loc.seme, o.seme[0], o.seme[1]);
      gl.uniform1f(loc.tratto, o.tratto);
      gl.uniform1f(loc.macchia, o.macchia);
      gl.uniform1f(loc.linee, o.linee ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    window.addEventListener('resize', function () { if (ultimo) disegna(ultimo); });
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); canvas.hidden = true; });
    return { disegna: disegna };
  }

  /* anima un valore da 0 a 1 e restituisce la funzione per fermarlo */
  function anima(durata, passo, fine) {
    var t0 = null, id;
    function f(t) {
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / durata);
      passo(k);
      if (k < 1) id = requestAnimationFrame(f); else if (fine) fine();
    }
    id = requestAnimationFrame(f);
    return function () { cancelAnimationFrame(id); };
  }

  return { crea: crea, carica: carica, anima: anima };
})();
