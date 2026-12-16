    // Hero 3D scene: a low-poly crystal with orbiting rings, rendered with Three.js.
    // If WebGL or the Three.js script is unavailable, the original SVG artwork stays visible.
    (() => {
      const art = document.getElementById("heroArt");
      const canvas = document.getElementById("heroCanvas");
      const THREE = window.THREE;
      if (!art || !canvas || !THREE) return;

      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      } catch (error) {
        return;
      }
      renderer.setClearColor(0x000000, 0);

      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      const isAnimated = () => !reduceMotion.matches;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
      const tiltGroup = new THREE.Group();   // gentle floating motion
      const spinGroup = new THREE.Group();   // full 3-axis orientation (auto-spin and drag)
      scene.add(tiltGroup);
      tiltGroup.add(spinGroup);

      // ---------- Textures ----------
      const radialTexture = (stops) => {
        const c = document.createElement("canvas");
        c.width = c.height = 128;
        const g = c.getContext("2d");
        const gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
        g.fillStyle = gradient;
        g.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(c);
      };
      const dotTexture = radialTexture([[0, "rgba(232,230,225,1)"], [0.55, "rgba(232,230,225,1)"], [0.62, "rgba(232,230,225,0)"], [1, "rgba(232,230,225,0)"]]);

      // ---------- Lights ----------
      scene.add(new THREE.AmbientLight(0x2c4a3e, 1.0));
      const key = new THREE.DirectionalLight(0xeaf6f0, 1.45);
      key.position.set(-3, 4, 5);
      scene.add(key);
      const fill = new THREE.PointLight(0x4db08f, 2.0, 16);
      fill.position.set(4, -1, 4);
      scene.add(fill);
      const rim = new THREE.PointLight(0x8fe0c3, 1.4, 16);
      rim.position.set(-4, 2, -3);
      scene.add(rim);

      // ---------- Crystal (hexagonal prism with pointed caps, flat shaded) ----------
      const R = 0.95, H = 0.75, TIP = 1.75, SIDES = 6;
      const ring = (y) => Array.from({ length: SIDES }, (_, i) => {
        const a = (i / SIDES) * Math.PI * 2;
        return [Math.cos(a) * R, y, Math.sin(a) * R];
      });
      const top = ring(H), bottom = ring(-H);
      const apexTop = [0, TIP, 0], apexBottom = [0, -TIP, 0];
      const tris = [];
      for (let i = 0; i < SIDES; i++) {
        const j = (i + 1) % SIDES;
        tris.push(apexTop, top[j], top[i]);                // upper cap
        tris.push(apexBottom, bottom[i], bottom[j]);       // lower cap
        tris.push(top[i], top[j], bottom[i]);              // side quad, first half
        tris.push(top[j], bottom[j], bottom[i]);           // side quad, second half
      }
      const crystalGeo = new THREE.BufferGeometry();
      crystalGeo.setAttribute("position", new THREE.Float32BufferAttribute(tris.flat(), 3));
      crystalGeo.computeVertexNormals();

      const shellMaterial = {
        color: 0x3fa585, emissive: 0x0f2a20, specular: 0xdff5ec, shininess: 85,
        flatShading: true, transparent: true, depthWrite: false
      };
      const crystalBack = new THREE.Mesh(crystalGeo, new THREE.MeshPhongMaterial({ ...shellMaterial, color: 0x276650, opacity: 0.6, side: THREE.BackSide }));
      const crystalFront = new THREE.Mesh(crystalGeo, new THREE.MeshPhongMaterial({ ...shellMaterial, opacity: 0.62, side: THREE.FrontSide }));
      crystalBack.renderOrder = 1;
      crystalFront.renderOrder = 2;

      const edgePoints = [];
      for (let i = 0; i < SIDES; i++) {
        const j = (i + 1) % SIDES;
        edgePoints.push(...top[i], ...top[j], ...bottom[i], ...bottom[j], ...top[i], ...bottom[i], ...apexTop, ...top[i], ...apexBottom, ...bottom[i]);
      }
      const edgeGeo = new THREE.BufferGeometry();
      edgeGeo.setAttribute("position", new THREE.Float32BufferAttribute(edgePoints, 3));
      const crystalEdges = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: 0xdcf2e8, transparent: true, opacity: 0.6 }));
      crystalEdges.renderOrder = 3;

      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), new THREE.MeshBasicMaterial({ color: 0xdcf2e8 }));

      const crystal = new THREE.Group();
      crystal.add(core, crystalBack, crystalFront, crystalEdges);
      crystal.rotation.z = 0.1;
      spinGroup.add(crystal);

      // ---------- Wireframe cage ----------
      const cage = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(2.15, 1)),
        new THREE.LineBasicMaterial({ color: 0x4db08f, transparent: true, opacity: 0.28 })
      );
      spinGroup.add(cage);

      // ---------- Orbit rings with riding nodes ----------
      const orbits = [
        { radius: 2.75, tube: 0.05, tiltX: 1.12, tiltZ: 0.35, speed: 0.55, color: 0x4db08f, emissive: 0x153a2c },
        { radius: 3.1, tube: 0.022, tiltX: 0.5, tiltZ: -0.65, speed: -0.38, color: 0x9edfc4, emissive: 0x1d4a38 }
      ].map((o) => {
        const group = new THREE.Group();
        group.rotation.set(o.tiltX, 0, o.tiltZ);
        group.add(new THREE.Mesh(
          new THREE.TorusGeometry(o.radius, o.tube, 12, 128),
          new THREE.MeshPhongMaterial({ color: o.color, emissive: o.emissive, specular: 0xeaf6f0, shininess: 100 })
        ));
        const pivot = new THREE.Group();
        const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), new THREE.MeshBasicMaterial({ color: 0xeaf6f0 }));
        node.position.set(o.radius, 0, 0);
        pivot.add(node);
        group.add(pivot);
        spinGroup.add(group);
        return { pivot, speed: o.speed };
      });

      // ---------- Platform (stays level while the crystal turns) ----------
      const floor = new THREE.Group();
      floor.position.y = -2.4;
      [[2.95, 0.5], [2.1, 0.3]].forEach(([radius, opacity]) => {
        const line = new THREE.Mesh(
          new THREE.RingGeometry(radius - 0.012, radius + 0.012, 128),
          new THREE.MeshBasicMaterial({ color: 0x4db08f, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })
        );
        line.rotation.x = -Math.PI / 2;
        floor.add(line);
      });
      const dashPoints = [];
      for (let i = 0; i < 128; i++) {
        const a = (i / 128) * Math.PI * 2;
        dashPoints.push(new THREE.Vector3(Math.cos(a) * 3.65, 0, Math.sin(a) * 3.65));
      }
      const dashed = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(dashPoints),
        new THREE.LineDashedMaterial({ color: 0x7fd1b2, dashSize: 0.14, gapSize: 0.22, transparent: true, opacity: 0.4 })
      );
      dashed.computeLineDistances();
      floor.add(dashed);
      scene.add(floor);

      // ---------- Floating particles ----------
      const COUNT = 110;
      const positions = new Float32Array(COUNT * 3);
      for (let i = 0; i < COUNT; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 2.7 + Math.random() * 2.3;
        positions[i * 3] = Math.cos(a) * r;
        positions[i * 3 + 1] = (Math.random() - 0.45) * 6;
        positions[i * 3 + 2] = Math.sin(a) * r;
      }
      const particleGeo = new THREE.BufferGeometry();
      particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const particles = new THREE.Points(particleGeo, new THREE.PointsMaterial({
        map: dotTexture, color: 0x7fd1b2, size: 0.09, transparent: true, opacity: 0.55, depthWrite: false
      }));
      scene.add(particles);

      // ---------- Sizing ----------
      const resize = () => {
        const w = art.clientWidth, h = art.clientHeight;
        if (!w || !h) return;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 520 ? 1.5 : 2));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        const distance = 11 * Math.max(1, 1.15 / camera.aspect);
        camera.position.set(0, 1.3, distance);
        camera.lookAt(0, -0.15, 0);
        camera.updateProjectionMatrix();
        draw();
      };

      // ---------- Interaction: drag to turn the crystal in any direction ----------
      const AXIS_X = new THREE.Vector3(1, 0, 0), AXIS_Y = new THREE.Vector3(0, 1, 0);
      const stepQuat = new THREE.Quaternion();
      const homeQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, -0.5, 0));
      spinGroup.quaternion.copy(homeQuat);
      // Rotations are applied in screen space, so dragging right always turns the crystal right,
      // dragging up always tips it up, and combined drags reach every orientation.
      const rotateBy = (yawStep, pitchStep) => {
        spinGroup.quaternion.premultiply(stepQuat.setFromAxisAngle(AXIS_Y, yawStep));
        spinGroup.quaternion.premultiply(stepQuat.setFromAxisAngle(AXIS_X, pitchStep));
      };
      const SENSITIVITY = 0.009, AUTO_SPIN = 0.35, MAX_SPEED = 9;
      let dragging = false, homing = false, lastX = 0, lastY = 0, lastMove = 0, velYaw = 0, velPitch = 0;

      art.addEventListener("pointerdown", (event) => {
        dragging = true;
        homing = false;
        velYaw = velPitch = 0;
        lastX = event.clientX;
        lastY = event.clientY;
        lastMove = performance.now();
        art.classList.add("is-dragging", "is-touched");
        try { art.setPointerCapture(event.pointerId); } catch (error) { /* ignore */ }
      });
      art.addEventListener("pointermove", (event) => {
        if (!dragging) return;
        const now = performance.now();
        const dYaw = (event.clientX - lastX) * SENSITIVITY;
        const dPitch = (event.clientY - lastY) * SENSITIVITY;
        const seconds = Math.max((now - lastMove) / 1000, 0.008);
        rotateBy(dYaw, dPitch);
        velYaw = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, dYaw / seconds));
        velPitch = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, dPitch / seconds));
        lastX = event.clientX;
        lastY = event.clientY;
        lastMove = now;
        draw();
      });
      const endDrag = () => {
        if (!dragging) return;
        dragging = false;
        art.classList.remove("is-dragging");
        // Letting go after pausing should not fling the model.
        if (!isAnimated() || performance.now() - lastMove > 90) velYaw = velPitch = 0;
        draw();
      };
      art.addEventListener("pointerup", endDrag);
      art.addEventListener("pointercancel", endDrag);
      art.addEventListener("dblclick", () => { homing = true; draw(); });

      // ---------- Render loop (runs only while visible) ----------
      let raf = 0, last = 0, inView = true;
      const shouldRun = () => inView && !document.hidden && isAnimated();

      const update = (dt, t) => {
        const motion = isAnimated();
        const phase = motion ? t : 1.2;
        if (homing) {
          spinGroup.quaternion.slerp(homeQuat, motion ? Math.min(1, dt * 5) : 1);
          velYaw = velPitch = 0;
          if (spinGroup.quaternion.angleTo(homeQuat) < 0.002) homing = false;
        } else if (!dragging) {
          rotateBy(velYaw * dt, velPitch * dt);
          velPitch += (0 - velPitch) * Math.min(1, dt * 2.2);
          velYaw += ((motion ? AUTO_SPIN : 0) - velYaw) * Math.min(1, dt * 1.4);
        }

        tiltGroup.position.y = Math.sin(phase * 0.9) * 0.12;
        cage.rotation.y = -phase * 0.12;
        cage.rotation.x = phase * 0.07;
        orbits.forEach((o) => { o.pivot.rotation.z = phase * o.speed; });
        floor.rotation.y = phase * 0.08;
        particles.rotation.y = phase * 0.03;

        const pulse = 1 + Math.sin(phase * 2.2) * 0.08;
        core.scale.setScalar(pulse);
        core.rotation.y = phase * 0.8;
      };

      const frame = (now) => {
        raf = 0;
        const t = now / 1000;
        const dt = Math.min(last ? t - last : 0.016, 0.05);
        last = t;
        update(dt, t);
        renderer.render(scene, camera);
        if (shouldRun()) raf = requestAnimationFrame(frame);
      };
      function draw() {
        if (!raf && inView && !document.hidden) raf = requestAnimationFrame(frame);
      }

      if ("IntersectionObserver" in window) {
        new IntersectionObserver(([entry]) => {
          inView = entry.isIntersecting;
          last = 0;
          if (inView) draw();
        }, { threshold: 0.01 }).observe(art);
      }
      document.addEventListener("visibilitychange", () => { last = 0; draw(); });
      const onMotionChange = () => { last = 0; draw(); };
      if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", onMotionChange);

      if ("ResizeObserver" in window) new ResizeObserver(resize).observe(art);
      else window.addEventListener("resize", resize);

      resize();
      art.classList.add("is-3d");
    })();
  
