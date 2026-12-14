import React, { useEffect, useRef, useState } from "react";
import { cx } from "./ui.jsx";
import { useT } from "../lib/i18n.js";

const MODEL = `${import.meta.env.BASE_URL}assets/products3d/tile-floating-layers-animation-ready.glb`;
const LOOP = 12;
const FINAL = 9.8;
// Evenly spaced so every layer can be read when the stack is pulled apart
const APART = { base: -0.035, bed: 0.285, tiles: 0.605, grout: 0.925 };
// Layer heights (metres) once everything is laid: slab top, 5 mm bed, 10 mm tiles, 8 mm joints.
// The real joints are 3 mm wide, under a pixel at this size. Widen them so the grout can be seen.
const JOINT = 0.034;
const GROUT_HOVER = 0.1; // how far the loose grout rests above the joints before it is pressed in
const LAID = { base: -0.035, bed: -0.0025, grout: 0.004, tiles: 0.005 };

const STAGES = {
  grout: [
    [0, "Four layers make a tiled floor"],
    [2.6, "Adhesive is spread over the base"],
    [4.2, "Tiles are set with a gap for the joints"],
    [6.2, "A rubber float presses grout into the joints"],
    [9.4, "The joints are full and the floor is finished"],
  ],
  adhesive: [
    [0, "Four layers make a tiled floor"],
    [2.6, "Adhesive is spread over the base"],
    [4.2, "Tiles are pressed into the adhesive"],
    [6.2, "The adhesive bed holds every tile in place"],
    [9.4, "The adhesive bed holds every tile in place"],
  ],
};
const stageAt = (time) => {
  if (time >= 10.4) return 0;
  let index = 0;
  STAGES.grout.forEach(([start], i) => {
    if (time >= start) index = i;
  });
  return index;
};

const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const span = (t, a, b) => ease(clamp((t - a) / (b - a)));
const lerp = (a, b, k) => a + (b - a) * k;
const LABELS = [
  ["tiles", "Tiles", 3],
  ["grout", "Grout", 4],
  ["bed", "Adhesive", 2],
  ["base", "Base", 1],
];
const down = (t, a, b, c, d) => span(t, a, b) - span(t, c, d);

/**
 * The tile-layer model, looped: layers float apart, close up, then a rubber float
 * spreads grout into the joints. Drag to turn it; it eases back on release.
 * `focus="adhesive"` leaves the grout out. Without WebGL it shows `fallback`.
 */
export default function TileAnimation({ focus = "grout", fallback, className }) {
  const t = useT();
  const host = useRef(null);
  const [state, setState] = useState("loading");
  const [stage, setStage] = useState(0);
  const captions = STAGES[focus];

  useEffect(() => {
    const el = host.current;
    if (!el) return undefined;
    let disposed = false;
    let raf = 0;
    let renderer;
    let ro;
    let io;
    const cleanups = [];
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const withGrout = focus === "grout";
    setState("loading");

    (async () => {
      try {
        const [THREE, { GLTFLoader }, { RoomEnvironment }] = await Promise.all([
          import("three"),
          import("three/examples/jsm/loaders/GLTFLoader.js"),
          import("three/examples/jsm/environments/RoomEnvironment.js"),
        ]);
        const gltf = await new GLTFLoader().loadAsync(MODEL);
        if (disposed) return;

        const model = gltf.scenes.find((s) => /floating/i.test(s.name)) || gltf.scenes[gltf.scenes.length - 1];
        const find = (re) => {
          let hit;
          model.traverse((o) => {
            if (!hit && re.test(o.name.replace(/_/g, " "))) hit = o;
          });
          return hit;
        };
        const layers = {
          base: find(/support base/i),
          bed: find(/adhesive layer/i),
          grout: find(/floating grout layer/i),
          tiles: find(/porcelain tile layer/i),
        };
        if (Object.values(layers).some((l) => !l)) throw new Error("Unexpected model");
        // Shrink each tile about its own centre and widen the grout cross to match
        const shrink = (0.6 - (JOINT - 0.003) / 2) / 0.6;
        const grow = JOINT / 0.003;
        const armEnd = 0.3015 + 0.3 * shrink;
        layers.tiles.traverse((o) => {
          if (!o.isMesh) return;
          o.geometry.computeBoundingBox();
          const c = o.geometry.boundingBox.getCenter(new THREE.Vector3());
          o.geometry.translate(-c.x, 0, -c.z);
          o.position.x += c.x;
          o.position.z += c.z;
          o.scale.set(shrink, 1, shrink);
        });
        layers.grout.traverse((o) => {
          if (!o.isMesh) return;
          const pos = o.geometry.attributes.position;
          const trim = armEnd / 0.6015;
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = pos.getZ(i);
            const inX = Math.abs(x) < 0.005;
            const inZ = Math.abs(z) < 0.005;
            if (inX) pos.setX(i, x * grow);
            else if (inZ) pos.setX(i, x * trim);
            if (inZ) pos.setZ(i, z * grow);
            else if (inX) pos.setZ(i, z * trim);
          }
          pos.needsUpdate = true;
          o.geometry.computeBoundingBox();
          o.geometry.computeBoundingSphere();
          o.geometry.computeVertexNormals();
        });
        const apart = APART;
        const marks = Object.fromEntries(
          LABELS.map(([k]) => [
            k,
            {
              label: el.parentNode.querySelector(`[data-label="${k}"]`),
              line: el.parentNode.querySelector(`[data-line="${k}"]`),
            },
          ]),
        );
        layers.grout.visible = withGrout;

        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.NeutralToneMapping;
        renderer.toneMappingExposure = 0.95;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        const canvas = renderer.domElement;
        canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab";
        el.appendChild(canvas);

        const scene = new THREE.Scene();
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTex;
        scene.environmentIntensity = 0.5;
        const key = new THREE.DirectionalLight(0xfff4e6, 2.4);
        key.position.set(-1.4, 3, 1.8);
        key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048);
        key.shadow.radius = 5;
        key.shadow.bias = -0.0004;
        key.shadow.normalBias = 0.003;
        Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 0.5, far: 8 });
        scene.add(key);
        const fill = new THREE.DirectionalLight(0xdfe8ff, 0.5);
        fill.position.set(2, 1, 1);
        scene.add(fill);

        // Everything that turns together
        const holder = new THREE.Group();
        scene.add(holder);
        const box = new THREE.Box3().setFromObject(model);
        const centre = box.getCenter(new THREE.Vector3());
        model.position.set(-centre.x, 0, -centre.z);
        holder.add(model);
        model.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });

        // Grout ahead of the float sits proud of the tiles; behind it, it has been pressed into the joints
        const groutUniforms = { uFloatX: { value: -1 }, uLift: { value: 0 } };
        const groutMaterials = [];
        layers.grout.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = false;
          o.material = o.material.clone();
          o.material.emissive = new THREE.Color(0xcb350d);
          o.material.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, groutUniforms);
            shader.vertexShader = shader.vertexShader
              .replace("#include <common>", "#include <common>\nuniform float uFloatX;\nuniform float uLift;")
              .replace(
                "#include <begin_vertex>",
                "#include <begin_vertex>\ntransformed.y += uLift * smoothstep(0.0, 0.3, position.x - uFloatX);",
              );
          };
          groutMaterials.push(o.material);
        });

        // The float: orange rubber blade with a dark grip, leaning into its stroke
        const tool = new THREE.Group();
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.012, 0.07, 1.3),
          new THREE.MeshStandardMaterial({ color: 0xcb350d, roughness: 0.55 }),
        );
        blade.position.y = 0.035;
        const grip = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.04, 0.4),
          new THREE.MeshStandardMaterial({ color: 0x2c2b28, roughness: 0.6 }),
        );
        grip.position.set(0.012, 0.09, 0);
        blade.castShadow = grip.castShadow = true;
        tool.add(blade, grip);
        tool.rotation.z = -0.55;
        tool.visible = false;
        holder.add(tool);

        const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.22 }));
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -0.066;
        floor.receiveShadow = true;
        scene.add(floor);

        const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
        const view = { cw: 1, ch: 1 };
        const fit = () => {
          const { clientWidth: cw, clientHeight: ch } = el;
          if (!cw || !ch) return;
          Object.assign(view, { cw, ch });
          renderer.setSize(cw, ch, false);
          camera.aspect = cw / ch;
          camera.updateProjectionMatrix();
        };
        fit();

        let time = 0;
        let yaw = 0;
        let drag = 0;
        let dragging = false;
        let lastX = 0;
        let visible = true;
        let shown = -1;

        const pose = (loop) => {
          const p = {
            bed: down(loop, 2.6, 4, 10.8, 11.6),
            tiles: down(loop, 4.2, 5.8, 10.4, 11.2),
          };
          layers.base.position.y = LAID.base;
          layers.bed.position.y = lerp(apart.bed, LAID.bed, p.bed);
          layers.tiles.position.y = lerp(apart.tiles, LAID.tiles, p.tiles);

          // Grout tops the stack, comes down to rest just above the tiles, then the float presses it in
          layers.grout.position.y = lerp(apart.grout, LAID.grout, p.tiles);
          const apartAmount = (1 - p.bed + (1 - p.tiles)) / 2;
          for (const m of groutMaterials) m.emissiveIntensity = clamp((apartAmount - 0.3) / 0.7) * 0.9;
          floor.material.opacity = 0.22 * (1 - 0.85 * apartAmount);

          const floatX = lerp(-0.95, 0.72, span(loop, 6.6, 9));
          tool.visible = withGrout && loop >= 6 && loop < 9.4;
          tool.position.set(floatX, 0.012 + 0.28 * (1 - span(loop, 6, 6.5)) + 0.28 * span(loop, 9, 9.4), 0);
          groutUniforms.uFloatX.value = floatX;
          groutUniforms.uLift.value = GROUT_HOVER * p.tiles;

          for (const [i, k] of ["bed", "tiles"].entries()) {
            layers[k].position.y += Math.sin(time * 1.4 + i * 2) * 0.012 * (1 - p[k]);
          }
          layers.grout.position.y += Math.sin(time * 1.4 + 4) * 0.012 * (1 - p.tiles);
          return { apartness: apartAmount, groutOpacity: 1 };
        };

        const corner = new THREE.Vector3();
        const draw = (loop) => {
          const { apartness, groutOpacity } = pose(loop);
          holder.rotation.y = 0.62 + 0.22 * Math.sin(time * 0.3) + drag;
          holder.updateMatrixWorld(true);

          // Leave a gutter on the right for the layer names while the stack is apart
          const gutter = view.cw < 480 ? 96 : 120;
          const room = view.cw - gutter * apartness;
          const vFov = (camera.fov * Math.PI) / 180;
          const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
          const needW = (2.2 / 2 / Math.tan(hFov / 2)) * (view.cw / room);
          const needH = lerp(1.25, 2.05, apartness) / 2 / Math.tan(vFov / 2);
          const d = Math.max(needW, needH);
          const lookY = lerp(0, 0.43, apartness);
          const elevation = lerp(0.5, 0.68, apartness);
          camera.position.set(0, lookY + d * Math.sin(elevation), d * Math.cos(elevation));
          camera.lookAt(0, lookY, 0);
          camera.setViewOffset(view.cw, view.ch, (gutter / 2) * apartness, 0, view.cw, view.ch);
          camera.updateMatrixWorld(true);
          renderer.render(scene, camera);

          // Name tags follow each layer's right-hand corner
          const alpha = clamp((apartness - 0.75) / 0.25);
          for (const [k] of LABELS) {
            const { label, line } = marks[k];
            if (!label) continue;
            const visibleAmount = alpha * (k === "grout" ? (withGrout ? groutOpacity : 0) : 1);
            label.style.opacity = visibleAmount;
            line.style.opacity = visibleAmount;
            if (!visibleAmount) continue;
            let best = null;
            // The grout is a cross, so its label points at the end of an arm
            const points =
              k === "grout"
                ? [
                    [0.6, 0],
                    [0, 0.6],
                    [0, -0.6],
                    [-0.6, 0],
                  ]
                : [
                    [0.6, 0.6],
                    [0.6, -0.6],
                    [-0.6, 0.6],
                    [-0.6, -0.6],
                  ];
            for (const [sx, sz] of points) {
              corner.set(sx, layers[k].position.y, sz);
              holder.localToWorld(corner).project(camera);
              const x = (corner.x * 0.5 + 0.5) * view.cw;
              const y = (-corner.y * 0.5 + 0.5) * view.ch;
              if (!best || x > best.x) best = { x, y };
            }
            const labelX = view.cw - gutter + 8;
            label.style.transform = `translate(${labelX}px, ${best.y - 11}px)`;
            line.setAttribute("x1", best.x + 4);
            line.setAttribute("y1", best.y);
            line.setAttribute("x2", labelX - 6);
            line.setAttribute("y2", best.y);
          }

          const next = stageAt(loop);
          if (next !== shown) {
            shown = next;
            setStage(next);
          }
        };

        ro = new ResizeObserver(() => {
          fit();
          if (still) draw(FINAL);
        });
        ro.observe(el);

        const down_ = (e) => {
          dragging = true;
          lastX = e.clientX;
          canvas.setPointerCapture(e.pointerId);
          canvas.style.cursor = "grabbing";
        };
        const move = (e) => {
          if (!dragging) return;
          drag += ((e.clientX - lastX) / view.cw) * Math.PI * 1.6;
          lastX = e.clientX;
          if (still) draw(FINAL);
        };
        const up = () => {
          dragging = false;
          canvas.style.cursor = "grab";
        };
        canvas.addEventListener("pointerdown", down_);
        canvas.addEventListener("pointermove", move);
        canvas.addEventListener("pointerup", up);
        canvas.addEventListener("pointercancel", up);

        io = new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
        });
        io.observe(el);

        let prev = performance.now();
        const frame = (now) => {
          raf = requestAnimationFrame(frame);
          const dt = Math.min(0.05, (now - prev) / 1000);
          prev = now;
          if (!visible || document.hidden) return;
          time += dt;
          if (!dragging) drag *= 1 - Math.min(1, dt * 1.6);
          draw(time % LOOP);
        };
        if (still) draw(FINAL);
        else raf = requestAnimationFrame(frame);
        setState("ready");

        cleanups.push(() => {
          canvas.removeEventListener("pointerdown", down_);
          canvas.removeEventListener("pointermove", move);
          canvas.removeEventListener("pointerup", up);
          canvas.removeEventListener("pointercancel", up);
          pmrem.dispose();
          envTex.dispose();
          floor.geometry.dispose();
          floor.material.dispose();
          for (const m of [blade, grip]) {
            m.geometry.dispose();
            m.material.dispose();
          }
          model.traverse((o) => {
            if (!o.isMesh) return;
            o.geometry.dispose();
            for (const m of [].concat(o.material)) m.dispose();
          });
        });
      } catch {
        if (!disposed) setState("failed");
      }
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      io?.disconnect();
      cleanups.forEach((f) => f());
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
      }
    };
  }, [focus]);

  if (state === "failed") return fallback ?? null;
  return (
    <div className={cx("tile-anim", className)}>
      <div ref={host} className="tile-anim-stage" role="img" aria-label={t("Animated tile layers. Drag to turn.")} />
      <div className="tile-anim-overlay" aria-hidden="true">
        <svg>
          {LABELS.map(([k]) => (
            <line key={k} data-line={k} />
          ))}
        </svg>
        {LABELS.map(([k, name, n]) => (
          <p key={k} data-label={k}>
            <i>{n}</i>
            {t(name)}
          </p>
        ))}
      </div>
      {state === "ready" && (
        <div className="tile-anim-caption" aria-live="off">
          <p>{t(captions[stage][1])}</p>
          <span className="tile-anim-dots" aria-hidden="true">
            {captions.map(([start], i) => (
              <i key={start} className={i === stage ? "is-current" : ""} />
            ))}
          </span>
        </div>
      )}
    </div>
  );
}
