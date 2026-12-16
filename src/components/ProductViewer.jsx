import React, { useEffect, useRef, useState } from "react";
import { cx } from "./ui.jsx";
import { useT } from "../lib/i18n.js";

let three;
const loadThree = () =>
  (three ||= Promise.all([
    import("three"),
    import("three/examples/jsm/loaders/GLTFLoader.js"),
    import("three/examples/jsm/environments/RoomEnvironment.js"),
    import("three/examples/jsm/libs/meshopt_decoder.module.js"),
  ]).then(([THREE, { GLTFLoader }, { RoomEnvironment }, { MeshoptDecoder }]) => ({
    THREE,
    GLTFLoader,
    RoomEnvironment,
    MeshoptDecoder,
  })));

const models = new Map();
const loadModel = (GLTFLoader, MeshoptDecoder, url) => {
  if (!models.has(url)) models.set(url, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url));
  return models.get(url);
};

const AUTO_SPEED = 0.55; // radians per second
const IDLE_MS = 1800; // wait after a drag before spinning again

/**
 * A 3D pack standing on a floor with a soft shadow. It spins by itself, can be
 * dragged to turn, and keeps its momentum after a flick. Without WebGL it
 * shows the flat `fallback` image instead.
 */
/**
 * `hold`: keep the front of the pack facing out. Instead of a full turn it sways
 * gently either side of its starting angle, and after a drag it eases back.
 * Used where the pack is a picture of the product, not a thing to inspect.
 */
export default function ProductViewer({ model, fallback, label, className, hold = false, interactive = true }) {
  const t = useT();
  const host = useRef(null);
  const [state, setState] = useState("loading"); // loading | ready | failed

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
    setState("loading");

    (async () => {
      try {
        const { THREE, GLTFLoader, RoomEnvironment, MeshoptDecoder } = await loadThree();
        const gltf = await loadModel(GLTFLoader, MeshoptDecoder, model);
        if (disposed) return;

        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        // Neutral keeps the printed colours true; ACES washed whites out and dulled the reds and blues
        renderer.toneMapping = THREE.NeutralToneMapping;
        renderer.toneMappingExposure = 0.92;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        const canvas = renderer.domElement;
        canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab";
        el.appendChild(canvas);

        const scene = new THREE.Scene();
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTex;
        // Low ambient reflection: enough to lift the shadow side, not enough to mirror the room
        scene.environmentIntensity = 0.42;

        // Warm key from the front left, cool fill from the right: a clear light-to-shade turn on every face
        const key = new THREE.DirectionalLight(0xfff4e6, 2.3);
        key.position.set(-0.7, 2.3, 1.3);
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        key.shadow.radius = 7;
        key.shadow.bias = -0.0004;
        Object.assign(key.shadow.camera, { left: -0.6, right: 0.6, top: 0.6, bottom: -0.6, near: 0.1, far: 4 });
        scene.add(key);
        const fill = new THREE.DirectionalLight(0xdfe8ff, 0.5);
        fill.position.set(1.6, 0.7, 0.8);
        scene.add(fill);

        // Pack, scaled so its height is 1 and its base sits on y = 0
        const pack = gltf.scene.clone(true);
        const box = new THREE.Box3().setFromObject(pack);
        const size = box.getSize(new THREE.Vector3());
        const centre = box.getCenter(new THREE.Vector3());
        pack.position.set(-centre.x, -box.min.y, -centre.z);
        pack.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = true;
          o.receiveShadow = false;
          // Woven paper bags and moulded plastic are matte. The files ship with roughness/metalness
          // maps and specular/clearcoat extensions that read as shiny under studio light, so flatten them.
          for (const m of [].concat(o.material)) {
            if (!m || m.userData.matte) continue;
            m.userData.matte = true;
            const plastic = "clearcoat" in m && m.clearcoat > 0;
            m.metalness = 0;
            m.metalnessMap = null;
            m.roughnessMap = null;
            m.roughness = plastic ? 0.78 : 0.94;
            if ("specularIntensity" in m) {
              m.specularIntensity = plastic ? 0.25 : 0.1;
              m.specularIntensityMap = null;
              m.specularColorMap = null;
            }
            if ("clearcoat" in m) {
              m.clearcoat = 0;
              m.clearcoatMap = null;
              m.clearcoatRoughnessMap = null;
            }
            if ("sheen" in m) m.sheen = 0;
            if (m.normalScale) m.normalScale.multiplyScalar(0.8);
            m.envMapIntensity = 1;
            if (m.map) m.map.anisotropy = maxAniso;
            m.needsUpdate = true;
          }
        });
        const k = 1 / size.y;
        const pivot = new THREE.Group();
        pivot.scale.setScalar(k);
        pivot.add(pack);
        scene.add(pivot);
        const w = Math.max(size.x, size.z) * k;

        // Floor: a shadow catcher plus a soft contact pool under the pack
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShadowMaterial({ opacity: 0.28 }));
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        scene.add(floor);

        const c = document.createElement("canvas");
        c.width = c.height = 128;
        const g = c.getContext("2d");
        const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        grad.addColorStop(0, "rgba(0,0,0,0.55)");
        grad.addColorStop(0.55, "rgba(0,0,0,0.18)");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = grad;
        g.fillRect(0, 0, 128, 128);
        const poolTex = new THREE.CanvasTexture(c);
        const pool = new THREE.Mesh(
          new THREE.PlaneGeometry(1, 1),
          new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false }),
        );
        pool.rotation.x = -Math.PI / 2;
        pool.position.y = 0.002;
        pool.scale.set(w * 1.5, w * 1.1, 1);
        scene.add(pool);

        const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 30);
        const fit = () => {
          const { clientWidth: cw, clientHeight: ch } = el;
          if (!cw || !ch) return;
          renderer.setSize(cw, ch, false);
          camera.aspect = cw / ch;
          const vFov = (camera.fov * Math.PI) / 180;
          const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
          const needH = 1.28 / 2 / Math.tan(vFov / 2);
          const needW = (w * 1.45) / 2 / Math.tan(hFov / 2);
          const d = Math.max(needH, needW);
          camera.position.set(0, 0.62 + d * 0.1, d);
          camera.lookAt(0, 0.46, 0);
          camera.updateProjectionMatrix();
        };
        fit();
        ro = new ResizeObserver(() => {
          fit();
          if (still) draw();
        });
        ro.observe(el);

        // Rotation: auto spin, drag to turn, momentum after a flick
        const HOME = 0.5;
        let angle = HOME;
        let swayT = 0;
        let vel = 0;
        let spin = 0;
        let dragging = false;
        let lastX = 0;
        let lastT = 0;
        let idleUntil = 0;
        let visible = true;
        function draw() {
          pivot.rotation.y = angle;
          renderer.render(scene, camera);
        }

        const down = (e) => {
          dragging = true;
          lastX = e.clientX;
          lastT = performance.now();
          vel = 0;
          spin = 0;
          canvas.setPointerCapture(e.pointerId);
          canvas.style.cursor = "grabbing";
        };
        const move = (e) => {
          if (!dragging) return;
          const now = performance.now();
          const dx = e.clientX - lastX;
          const dt = Math.max(1, now - lastT);
          const da = (dx / el.clientWidth) * Math.PI * 1.6;
          angle += da;
          vel = da / (dt / 1000);
          lastX = e.clientX;
          lastT = now;
          if (still) draw();
        };
        const up = () => {
          if (!dragging) return;
          dragging = false;
          canvas.style.cursor = "grab";
          idleUntil = performance.now() + IDLE_MS;
          if (performance.now() - lastT > 90) vel = 0;
        };
        const onKey = (e) => {
          if (e.key === "ArrowLeft") angle -= 0.35;
          else if (e.key === "ArrowRight") angle += 0.35;
          else return;
          idleUntil = performance.now() + IDLE_MS;
          if (still) draw();
        };
        canvas.addEventListener("pointerdown", down);
        canvas.addEventListener("pointermove", move);
        canvas.addEventListener("pointerup", up);
        canvas.addEventListener("pointercancel", up);
        el.addEventListener("keydown", onKey);

        io = new IntersectionObserver(([e]) => {
          visible = e.isIntersecting;
        });
        io.observe(el);

        let prev = performance.now();
        const frame = (now) => {
          raf = requestAnimationFrame(frame);
          const dt = Math.min(0.05, (now - prev) / 1000);
          prev = now;
          if (!visible || document.hidden) return;
          if (!dragging) {
            if (Math.abs(vel) > 0.02) {
              angle += vel * dt;
              vel *= Math.pow(0.04, dt);
            } else if (now > idleUntil && hold) {
              vel = 0;
              // Sway ±0.3 rad around the front-facing start, easing there from wherever a drag left it
              swayT += dt;
              const target = HOME + 0.3 * Math.sin(swayT * 0.7);
              angle += (target - angle) * Math.min(1, dt * 2.5);
            } else if (now > idleUntil) {
              vel = 0;
              spin += (AUTO_SPEED - spin) * Math.min(1, dt * 2); // ease into the spin
              angle += spin * dt;
            } else {
              spin = 0;
            }
          }
          draw();
        };
        if (still) draw();
        else raf = requestAnimationFrame(frame);
        draw();
        setState("ready");

        cleanups.push(() => {
          canvas.removeEventListener("pointerdown", down);
          canvas.removeEventListener("pointermove", move);
          canvas.removeEventListener("pointerup", up);
          canvas.removeEventListener("pointercancel", up);
          el.removeEventListener("keydown", onKey);
          poolTex.dispose();
          pmrem.dispose();
          envTex.dispose();
          floor.geometry.dispose();
          floor.material.dispose();
          pool.geometry.dispose();
          pool.material.dispose();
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
  }, [model, hold]);

  return (
    <div
      ref={host}
      className={cx("pv", `is-${state}`, className)}
      role="img"
      aria-label={
        interactive
          ? label ? t("{label}, 3D view. Drag to turn.", { label: t(label) }) : t("3D view. Drag to turn.")
          : label ? t(label) : undefined
      }
      aria-hidden={interactive ? undefined : true}
      tabIndex={interactive ? 0 : undefined}
    >
      {state !== "ready" && fallback ? <img className="pv-fallback" src={fallback} alt="" /> : null}
    </div>
  );
}
