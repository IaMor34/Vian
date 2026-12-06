(function(){
  "use strict";

  var CONFIG = {
    colors: ["#95eaf9", "#b8b9f2", "#ab7be5", "#a668e5"],
    seed: 32,
    waveSpeed: 0.75,
    waveFreqX: 2.4,
    waveFreqY: 3.8,
    waveAngle: -135,
    waveAmplitude: 6,
    maskSoftness: 0.74,
    blendAmount: 0.92
  };

  var VERTEX_SRC = [
    "attribute vec2 a_position;",
    "varying vec2 v_uv;",
    "void main(){",
    "  v_uv = a_position * 0.5 + 0.5;",
    "  gl_Position = vec4(a_position, 0.0, 1.0);",
    "}"
  ].join("\n");

  var FRAGMENT_SRC = [
    "precision highp float;",
    "varying vec2 v_uv;",
    "uniform float u_time;",
    "uniform vec2 u_resolution;",
    "uniform float u_seed;",
    "uniform vec3 u_colors[4];",
    "uniform float u_waveSpeed;",
    "uniform float u_waveFreqX;",
    "uniform float u_waveFreqY;",
    "uniform float u_waveAngle;",
    "uniform float u_waveAmplitude;",
    "uniform float u_maskSoftness;",
    "uniform float u_blendAmount;",
    "",
    "mat2 Rot(float a){",
    "  float s = sin(a);",
    "  float c = cos(a);",
    "  return mat2(c, s, -s, c);",
    "}",
    "",
    "float hash(vec2 p){",
    "  p = fract(p * vec2(123.34, 345.45));",
    "  p += dot(p, p + 34.345);",
    "  return fract(p.x * p.y);",
    "}",
    "",
    "float noise(vec2 p){",
    "  vec2 i = floor(p);",
    "  vec2 f = fract(p);",
    "  vec2 u = f * f * (3.0 - 2.0 * f);",
    "  float a = hash(i);",
    "  float b = hash(i + vec2(1.0, 0.0));",
    "  float c = hash(i + vec2(0.0, 1.0));",
    "  float d = hash(i + vec2(1.0, 1.0));",
    "  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);",
    "}",
    "",
    "vec3 pickColor(float x){",
    "  if(x < 1.0){ return mix(u_colors[0], u_colors[1], clamp(x, 0.0, 1.0)); }",
    "  if(x < 2.0){ return mix(u_colors[1], u_colors[2], clamp(x - 1.0, 0.0, 1.0)); }",
    "  return mix(u_colors[2], u_colors[3], clamp(x - 2.0, 0.0, 1.0));",
    "}",
    "",
    "vec3 palette(float t){",
    "  return pickColor(clamp(t, 0.0, 1.0) * 3.0);",
    "}",
    "",
    "void main(){",
    "  vec2 uv = v_uv;",
    "  vec2 p = uv - 0.5;",
    "  float aspect = u_resolution.x / max(u_resolution.y, 1.0);",
    "  p.x *= aspect;",
    "  p = Rot(radians(u_waveAngle)) * p;",
    "  float t = u_time * u_waveSpeed;",
    "  float seed = u_seed * 0.137;",
    "  vec2 drift = vec2(t * 0.045, -t * 0.032);",
    "  float n1 = noise(p * vec2(u_waveFreqX, u_waveFreqY) * 1.35 + drift + seed);",
    "  float n2 = noise(p * vec2(u_waveFreqY, u_waveFreqX) * 1.75 - drift * 1.4 + seed + 17.3);",
    "  float waveX = sin(p.x * u_waveFreqX * 2.4 + p.y * 0.9 + t * 0.8 + n1 * 2.2);",
    "  float waveY = cos(p.y * u_waveFreqY * 2.1 - p.x * 0.7 - t * 0.62 + n2 * 2.5);",
    "  float warp = u_waveAmplitude * 0.018;",
    "  p += warp * vec2(waveX, waveY) + warp * 0.6 * vec2(n2 - 0.5, n1 - 0.5);",
    "  float flow = 0.5 + 0.5 * sin((p.x * u_waveFreqX + p.y * u_waveFreqY * 0.65) * 1.9 - t * 0.44 + n1 * 2.8);",
    "  flow = mix(flow, n2, 0.22);",
    "  float soft = mix(0.08, 0.7, clamp(u_maskSoftness, 0.0, 1.0));",
    "  float blend = smoothstep(0.5 - soft, 0.5 + soft, flow);",
    "  float band = smoothstep(0.0, 1.0, 0.5 + 0.5 * sin(p.y * u_waveFreqY * 3.0 + p.x * 0.35 - t * 0.35 + n2 * 1.6));",
    "  float paletteT = fract(flow * 0.9 + band * 0.35 + n1 * 0.18);",
    "  vec3 col = palette(paletteT);",
    "  vec3 alt = palette(fract(paletteT + 0.34 + 0.08 * sin(t * 0.2)));",
    "  col = mix(col, alt, clamp(u_blendAmount, 0.0, 1.0) * 0.35 * blend);",
    "  float light = 0.72 + 0.28 * smoothstep(-0.2, 0.75, waveX * 0.55 + waveY * 0.45);",
    "  col *= light;",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  function hexToRgb(hex){
    var h = String(hex || "").trim().replace(/^#/, "");
    if(h.length === 3){
      h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    }
    var n = parseInt(h, 16);
    if(!isFinite(n)){ return [0, 0, 0]; }
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function buildColorArray(colors){
    var out = new Float32Array(12);
    for(var i = 0; i < 4; i++){
      var rgb = hexToRgb(colors[i % colors.length]);
      out[i * 3] = rgb[0];
      out[i * 3 + 1] = rgb[1];
      out[i * 3 + 2] = rgb[2];
    }
    return out;
  }

  function compile(gl, type, source){
    var shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader, gl.COMPILE_STATUS)){
      if(window.console && console.warn){ console.warn("hero-shader:", gl.getShaderInfoLog(shader)); }
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function createProgram(gl){
    var vs = compile(gl, gl.VERTEX_SHADER, VERTEX_SRC);
    var fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SRC);
    if(!vs || !fs){ return null; }
    var program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if(!gl.getProgramParameter(program, gl.LINK_STATUS)){
      if(window.console && console.warn){ console.warn("hero-shader:", gl.getProgramInfoLog(program)); }
      gl.deleteProgram(program);
      return null;
    }
    return program;
  }

  function createRenderer(hero){
    var canvas = document.createElement("canvas");
    canvas.className = "hero-shader";
    canvas.setAttribute("aria-hidden", "true");
    canvas.setAttribute("role", "presentation");
    canvas.tabIndex = -1;
    hero.insertBefore(canvas, hero.firstChild);
    hero.classList.add("hero--shader");

    var gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: "low-power"
    }) || canvas.getContext("experimental-webgl");

    if(!gl){
      canvas.style.display = "none";
      return null;
    }

    var program = createProgram(gl);
    if(!program){
      canvas.style.display = "none";
      return null;
    }

    var buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var position = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    var loc = {
      time: gl.getUniformLocation(program, "u_time"),
      resolution: gl.getUniformLocation(program, "u_resolution"),
      seed: gl.getUniformLocation(program, "u_seed"),
      colors: gl.getUniformLocation(program, "u_colors[0]"),
      speed: gl.getUniformLocation(program, "u_waveSpeed"),
      freqX: gl.getUniformLocation(program, "u_waveFreqX"),
      freqY: gl.getUniformLocation(program, "u_waveFreqY"),
      angle: gl.getUniformLocation(program, "u_waveAngle"),
      amplitude: gl.getUniformLocation(program, "u_waveAmplitude"),
      mask: gl.getUniformLocation(program, "u_maskSoftness"),
      blend: gl.getUniformLocation(program, "u_blendAmount")
    };

    gl.uniform1f(loc.seed, CONFIG.seed);
    gl.uniform3fv(loc.colors, buildColorArray(CONFIG.colors));
    gl.uniform1f(loc.speed, CONFIG.waveSpeed);
    gl.uniform1f(loc.freqX, CONFIG.waveFreqX);
    gl.uniform1f(loc.freqY, CONFIG.waveFreqY);
    gl.uniform1f(loc.angle, CONFIG.waveAngle);
    gl.uniform1f(loc.amplitude, CONFIG.waveAmplitude);
    gl.uniform1f(loc.mask, CONFIG.maskSoftness);
    gl.uniform1f(loc.blend, CONFIG.blendAmount);

    var reduceQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    var reduced = !!(reduceQuery && reduceQuery.matches);
    var currentTime = 0.65;
    var running = false;
    var visible = true;
    var frameId = 0;
    var startTime = 0;
    var lost = false;
    var ro = null;
    var io = null;

    function resize(){
      var rect = canvas.getBoundingClientRect();
      var cssW = Math.max(1, Math.round(rect.width));
      var cssH = Math.max(1, Math.round(rect.height));
      var dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      var maxPixels = 2200000;
      var scale = Math.min(dpr, Math.sqrt(maxPixels / (cssW * cssH)));
      var width = Math.max(1, Math.floor(cssW * scale));
      var height = Math.max(1, Math.floor(cssH * scale));
      if(canvas.width !== width || canvas.height !== height){
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
        draw();
      }
    }

    function draw(){
      if(lost || !gl || gl.isContextLost()){ return; }
      gl.useProgram(program);
      gl.uniform1f(loc.time, currentTime);
      gl.uniform2f(loc.resolution, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function tick(now){
      if(!running){ return; }
      currentTime = ((now - startTime) * 0.001) % 1000;
      draw();
      frameId = requestAnimationFrame(tick);
    }

    function start(){
      if(lost || running || reduced || !visible || document.hidden){ return; }
      running = true;
      startTime = performance.now() - currentTime * 1000;
      frameId = requestAnimationFrame(tick);
    }

    function stop(){
      running = false;
      if(frameId){ cancelAnimationFrame(frameId); frameId = 0; }
    }

    function onMotionChange(){
      reduced = !!(reduceQuery && reduceQuery.matches);
      if(reduced){ stop(); currentTime = 0.65; draw(); }
      else { start(); }
    }

    if(reduceQuery){
      if(reduceQuery.addEventListener){ reduceQuery.addEventListener("change", onMotionChange); }
      else if(reduceQuery.addListener){ reduceQuery.addListener(onMotionChange); }
    }

    if(window.ResizeObserver){
      ro = new ResizeObserver(resize);
      ro.observe(canvas);
    } else {
      window.addEventListener("resize", resize, { passive: true });
    }

    if("IntersectionObserver" in window){
      io = new IntersectionObserver(function(entries){
        visible = entries[0] ? entries[0].isIntersecting : true;
        if(visible){ start(); } else { stop(); }
      }, { threshold: 0.01 });
      io.observe(hero);
    }

    document.addEventListener("visibilitychange", function(){
      if(document.hidden){ stop(); } else { start(); }
    });

    canvas.addEventListener("webglcontextlost", function(event){
      event.preventDefault();
      lost = true;
      stop();
    }, false);

    canvas.addEventListener("webglcontextrestored", function(){
      if(ro){ ro.disconnect(); }
      if(io){ io.disconnect(); }
      if(canvas.parentNode){ canvas.parentNode.removeChild(canvas); }
      hero.classList.remove("hero--shader");
      createRenderer(hero);
    }, false);

    resize();
    draw();
    start();

    return { start: start, stop: stop, resize: resize };
  }

  function init(){
    var heroes = document.querySelectorAll(".hero");
    for(var i = 0; i < heroes.length; i++){
      if(!heroes[i].querySelector(".hero-shader")){
        createRenderer(heroes[i]);
      }
    }
  }

  if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
