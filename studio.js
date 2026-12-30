/* A hinged, dimensioned laptop. The rendering loop lives in cinema.js and
   only requests a draw when the camera, display or viewport changes. */
(() => {
  "use strict";
  let runtime;
  function loadThree() {
    if (window.SWThree) return Promise.resolve(window.SWThree);
    if (!runtime) runtime = new Promise((resolve, reject) => {
      const tag = document.createElement("script");
      tag.src = "vendor/three.min.js";
      tag.onload = () => resolve(window.SWThree);
      tag.onerror = reject;
      document.head.append(tag);
    });
    return runtime;
  }
  window.makeStudio = async (host, sky, lost) => {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", {
      antialias:true, alpha:true, powerPreference:"low-power", failIfMajorPerformanceCaveat:true
    });
    if (!context) return null;
    const [T] = await Promise.all([loadThree(), sky.decode ? sky.decode() : Promise.resolve()]);
    if (!T || !sky.naturalWidth || context.isContextLost()) return null;
    const renderer = new T.WebGLRenderer({canvas, context, antialias:true, alpha:true});
    const scene = new T.Scene();
    const angle = 2 * Math.atan(1.56 * .7 / (2 * 2.95)) * 180 / Math.PI;
    const camera = new T.PerspectiveCamera(angle, 10 / 7, .1, 12);
    const assets = new Set();
    const keep = a => { assets.add(a); return a; };
    function alloy(color, metalness = .43, roughness = .35) {
      return keep(new T.MeshStandardMaterial({color, metalness, roughness}));
    }
    function surface(options) {
      return keep(new T.MeshBasicMaterial(options));
    }
    function sheet(w, h, radius, depth, bevel = .0006) {
      const r = radius, x = w / 2 - bevel, y = h / 2 - bevel;
      const shape = new T.Shape();
      shape.moveTo(-x+r, -y); shape.lineTo(x-r, -y);
      shape.quadraticCurveTo(x, -y, x, -y+r); shape.lineTo(x, y-r);
      shape.quadraticCurveTo(x, y, x-r, y); shape.lineTo(-x+r, y);
      shape.quadraticCurveTo(-x, y, -x, y-r); shape.lineTo(-x, -y+r);
      shape.quadraticCurveTo(-x, -y, -x+r, -y);
      const g = new T.ExtrudeGeometry(shape, {
        depth:depth-2*bevel, bevelSegments:2, steps:1, bevelSize:bevel,
        bevelThickness:bevel, curveSegments:5, bevelEnabled:!!bevel
      });
      return keep(g.translate(0, 0, -(depth-2*bevel)/2));
    }
    const plane = (w, h) => keep(new T.PlaneGeometry(w, h));
    function place(parent, geometry, material, x, y, z, flat = false) {
      const m = new T.Mesh(geometry, material);
      m.position.set(x, y, z);
      if (flat) m.rotation.x = -Math.PI / 2;
      parent.add(m);
      return m;
    }
    function texture(w,h) {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const map = keep(new T.CanvasTexture(c));
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      return [map,c.getContext("2d")];
    }
    const silver = alloy(0xbfc7dc, .35, .32);
    const rim = alloy(0xf3f4ff, .28, .26);
    const edge = alloy(0x818798, .48, .35);
    const dark = alloy(0x121421, .14, .64);
    const graphite = alloy(0x242736, .12, .46);
    const black = surface({color:0x05060b});
    scene.add(new T.HemisphereLight(0xe0e7ff, 0x78769e, 1.24));
    function light(color, intensity, x, y, z) {
      const l = new T.DirectionalLight(color, intensity);
      l.position.set(x,y,z);
      scene.add(l);
      return l;
    }
    light(0xfff7f0, 2.35, -2, 3, 4);
    light(0xb9caff, 2.15, 3, 1, -1);
    light(0xbdacff, 1.4, -4, .5, -2);
    // The lid pivots at the back of the deck, independently of the camera.
    const lid = new T.Group();
    lid.position.set(0,.0045,0);
    scene.add(lid);
    place(lid, sheet(1.041,.609,.022,.014,.002), silver, 0,.308,-.010);
    place(lid, sheet(1.037,.605,.02,.003), dark, 0,.308,-.002);
    place(lid, keep(new T.CircleGeometry(.0041,20)),black,0,.596,.0001);
    place(lid, keep(new T.CircleGeometry(.0016,14)),surface({color:0x485278}),0,.596,.0003);
    const [display, ink] = texture(1440,810);
    display.generateMipmaps = false;
    display.minFilter = T.LinearFilter;
    place(lid, plane(1,.5625), surface({map:display}),0,.308,0);
    // The rounded outer case, seam, hinge, inset keyboard and glass touch surface.
    place(scene, sheet(1.039,.68,.03,.011,.0035),edge,0,-.026,.341,true);
    place(scene, sheet(1.04,.684,.031,.003),dark,0,-.020,.342,true);
    place(scene, sheet(1.041,.685,.031,.019,.0032),silver,0,-.0095,.342,true);
    place(scene, sheet(1.037,.681,.029,.002),rim,0,-.0018,.342,true);
    place(scene, sheet(.70,.022,.008,.017),dark,0,.0001,.016,true);
    place(scene, sheet(.898,.347,.014,.003),edge,0,.001,.225,true);
    place(scene, sheet(.892,.342,.011,.002),dark,0,.002,.225,true);
    place(scene, sheet(.401,.245,.014,.0014),edge,0,.00085,.538,true);
    place(scene, sheet(.396,.240,.012,.0016),alloy(0xb9c1d4,.30,.54),0,.0012,.538,true);
    place(scene, sheet(.164,.013,.005,.003),edge,0,-.004,.684);
    for (const side of [-1,1]) {
      for (const z of [.082,.15,.218]) {
        const port = place(scene,sheet(.042,.009,.004,.002),black,.5204*side,-.010,z);
        port.rotation.y = side*Math.PI/2;
      }
    }
    // Individual keys share geometry and material. A single printed layer
    // provides key legends and both perforated speaker grilles.
    const [details, pen] = texture(2048,1360);
    pen.scale(2048/1.04,1360/.685);
    pen.translate(.52,0);
    pen.fillStyle = "#171928";
    for (const sign of [-1,1]) for(let col=0;col<7;col++) for(let row=0;row<62;row++) {
      pen.fillRect(sign*(.460+col*.0055),.058+row*.00542,.00265,.00265);
    }
    const rows = [
      "esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 •",
      "~ 1 2 3 4 5 6 7 8 9 0 - = delete",
      "tab Q W E R T Y U I O P [ ] |",
      "caps A S D F G H J K L : ' enter",
      "shift Z X C V B N M , . / shift",
      "fn ctrl alt cmd space cmd alt ◀ ▲ ▶"
    ];
    const keys = [];
    pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillStyle = "#e6e9fa";
    rows.forEach((row, n) => {
      const labels = row.split(" ");
      const weights = labels.map(name => name === "space" ? 5.6 : name === "shift" ? 2.15 :
        name.length >= 3 && n > 0 ? 1.48 : 1);
      const unit = .883 / weights.reduce((a,b) => a+b,0);
      let x = -.4415;
      const z = n === 0 ? .079 : .127+(n-1)*.059;
      labels.forEach((label,i) => {
        const width = weights[i] * unit, cx = x + width/2;
        const matrix = new T.Matrix4().makeRotationX(-Math.PI/2);
        matrix.scale(new T.Vector3((width-.005)/.054, n === 0 ? .62 : 1, 1));
        keys.push(matrix.setPosition(cx,.0063,z));
        pen.font = (n === 0 || label.length > 1) ? "18px Arial" : "24px Arial";
        if (label !== "space") {
          pen.save(); pen.translate(cx,z); pen.scale(.00058,.00058);
          pen.fillText(label,0,0);
          pen.restore();
        }
        x += width;
      });
    });
    const board = new T.InstancedMesh(sheet(.054,.053,.005,.007,.001),graphite,keys.length);
    keys.forEach((mat,i) => board.setMatrixAt(i,mat));
    scene.add(board); keep(board);
    place(scene,plane(1.04,.685),surface({map:details,transparent:true,depthWrite:false}),0,.0102,.3425,true);

    let previous, lastPose, disposed = false, shown = false;
    function drawDisplay(a,b,mix,signature) {
      const key = [a.src,b?.src,Math.round(mix*100),Math.round(signature*60)].join("|");
      if (previous === key) return;
      previous = key;
      ink.globalAlpha = 1;
      ink.drawImage(a,0,0,1440,810);
      if (a === sky && signature) {
        ink.globalAlpha = signature;
        ink.fillStyle = "#f4f6ff"; ink.font = "bold 132px Arial, sans-serif";
        ink.textAlign = "center"; ink.textBaseline = "middle"; ink.fillText("SW.",720,405);
      }
      if (b && mix > 0) {
        ink.globalAlpha = mix;
        ink.drawImage(b,0,0,1440,810);
      }
      ink.globalAlpha = 1;
      const sheen = ink.createLinearGradient(0,0,1440,810);
      sheen.addColorStop(0,"rgba(224,232,255,0.075)");
      sheen.addColorStop(.52,"rgba(215,225,255,0)");
      sheen.addColorStop(1,"rgba(148,168,224,0.04)");
      ink.fillStyle = sheen; ink.fillRect(0,0,1440,810);
      display.needsUpdate = true;
    }
    const lerp = (a,b,t) => a*(1-t)+b*t;
    function render(t, into, slide, a, b, mix) {
      if (disposed) return;
      // During the initial pull-back only the CSS scale changes. Reuse the
      // previous WebGL frame until a joint, the camera or the texture moves.
      const pose = [t,into,slide,a,b,mix];
      if (lastPose && pose.every((v,i) => v === lastPose[i])) return;
      lastPose = pose;
      const s = Math.sin(Math.PI*t);
      const yaw = lerp(-.06*Math.sin(2*Math.PI*t)+.55*t, .14*Math.cos(Math.PI*slide),into);
      const elev = lerp(.31*t+.088*s,.148+.042*Math.sin(Math.PI*slide),into);
      const x = lerp(-.055*s,0,into), y = lerp(.3125-.121*t-.042*s,.258,into);
      const z = lerp(.29*t,.122,into);
      lid.rotation.x = -lerp(.252*t,.156,into);
      const radius = 2.95;
      camera.position.set(x+radius*Math.sin(yaw)*Math.cos(elev), y+radius*Math.sin(elev), z+radius*Math.cos(yaw)*Math.cos(elev));
      camera.lookAt(x,y,z);
      drawDisplay(a || sky,b,mix,Math.min(1,Math.max(0,(t-.16)/.53)));
      renderer.render(scene,camera);
      if (!shown) { host.append(canvas); shown = true; }
    }
    function resize(w) {
      const resolution = Math.round(Math.min(1920,Math.max(1120,w*Math.min(1.5,devicePixelRatio || 1))));
      if (canvas.width !== resolution) {
        lastPose = null;
        renderer.setSize(resolution,Math.round(resolution*.7),false);
      }
    }
    function dispose() {
      disposed = true;
      canvas.removeEventListener("webglcontextlost", lost);
      for (const a of assets) a.dispose();
      renderer.dispose();
      canvas.remove();
    }
    canvas.addEventListener("webglcontextlost",lost,{once:true});
    return {render,resize,dispose};
  };
})();
