(function () {
  function createPlaBumpTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle horizontal FDM 3D-printing layer lines
    for (let y = 0; y < 256; y++) {
      const wave = Math.sin((y / 256) * Math.PI * 2 * 56);
      const grain = (Math.sin(y * 19.7) + 1) * 5;
      const v = Math.round(128 + wave * 52 + grain);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 256, 1);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2.8);
    return tex;
  }

  function createScreenHeaderTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 384;
    const ctx = c.getContext('2d');

    // Chalkboard dark forest-green PLA surface
    const g = ctx.createLinearGradient(0, 0, 0, 384);
    g.addColorStop(0, '#1B382D');
    g.addColorStop(1, '#132820');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 384);

    // Subtle grid lines like a classroom display
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.08)';
    ctx.lineWidth = 2;
    for (let x = 32; x < 512; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 384);
      ctx.stroke();
    }
    for (let y = 32; y < 384; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    // Header code banner on top of chalkboard screen
    ctx.fillStyle = 'rgba(167, 243, 208, 0.9)';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('01 · CO₂ · SORT · 3D', 256, 48);

    const tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function roundedRectShape(w, h, r) {
    const s = new THREE.Shape();
    const hw = w / 2;
    const hh = h / 2;
    const rad = Math.min(r, hw, hh);
    s.moveTo(-hw + rad, -hh);
    s.lineTo(hw - rad, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
    s.lineTo(hw, hh - rad);
    s.quadraticCurveTo(hw, hh, hw - rad, hh);
    s.lineTo(-hw + rad, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
    s.lineTo(-hw, -hh + rad);
    s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
    return s;
  }

  function extrudedBox(w, h, r, depth, bevelSize, bevelThickness) {
    const geom = new THREE.ExtrudeGeometry(roundedRectShape(w, h, r), {
      depth,
      bevelEnabled: true,
      bevelSegments: 5,
      steps: 1,
      bevelSize: bevelSize ?? 0.08,
      bevelThickness: bevelThickness ?? 0.08
    });
    geom.center();
    return geom;
  }

  function initPcMascot3D() {
    const stage = document.getElementById('pc3dStage');
    const fallback = document.getElementById('pcFallbackSvg');
    if (!stage || typeof THREE === 'undefined') return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.ACESFilmicToneMapping) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
    }
    if (THREE.sRGBEncoding) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.cursor = 'grab';
    canvas.setAttribute('aria-label', 'Modelo 3D interactivo del ordenador docente impreso en plástico PLA');
    stage.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(33, 236 / 182, 0.1, 40);
    camera.position.set(0, 0.68, 5.5);
    camera.lookAt(0, -0.02, 0);

    function resize() {
      const rect = stage.getBoundingClientRect();
      const w = Math.max(160, Math.round(rect.width || 210));
      const h = Math.max(140, Math.round(rect.height || 176));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();

    // 3-point studio lighting for crisp glossy PLA plastic highlights
    const hemi = new THREE.HemisphereLight(0xfffdf8, 0x64748b, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.12);
    keyLight.position.set(3.2, 5.2, 4.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    const d = 2.6;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfde68a, 0.78);
    rimLight.position.set(-3.8, 2.4, -3.2);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.36);
    fillLight.position.set(-2.5, -0.5, 3.6);
    scene.add(fillLight);

    const plaBump = createPlaBumpTexture();
    const plaMat = (hex, extra = {}) =>
      new THREE.MeshPhysicalMaterial({
        color: hex,
        roughness: extra.roughness ?? 0.32,
        metalness: extra.metalness ?? 0.03,
        clearcoat: extra.clearcoat ?? 0.68,
        clearcoatRoughness: extra.clearcoatRoughness ?? 0.2,
        bumpMap: extra.noBump ? null : plaBump,
        bumpScale: extra.bumpScale ?? 0.02,
        emissive: extra.emissive ?? 0x000000,
        emissiveIntensity: extra.emissiveIntensity ?? 0,
        map: extra.map ?? null
      });

    const navyPla = plaMat(0x0b2540, { clearcoat: 0.75, roughness: 0.26 });
    const slateShellPla = plaMat(0x163a5f, { clearcoat: 0.58, roughness: 0.34 });
    const silverPla = plaMat(0xcbd5e1, { roughness: 0.36, clearcoat: 0.5 });
    const plinthTopPla = plaMat(0x94a3b8, { roughness: 0.48, clearcoat: 0.35 });
    const darkStandPla = plaMat(0x334155, { roughness: 0.34 });
    const amberPla = plaMat(0xf59e0b, { clearcoat: 0.78, roughness: 0.24 });
    const coralPla = plaMat(0xe11d48, { clearcoat: 0.72, roughness: 0.26 });
    const coralDarkPla = plaMat(0x9f1239, { clearcoat: 0.65, roughness: 0.3 });
    const pinkCheekPla = plaMat(0xfb7185, { roughness: 0.35 });
    const yellowPla = plaMat(0xfde047, { clearcoat: 0.75, roughness: 0.25 });
    const mintPla = plaMat(0x10b981, { clearcoat: 0.65, roughness: 0.3 });
    const bluePla = plaMat(0x2563eb, { clearcoat: 0.65, roughness: 0.3 });
    const whitePla = plaMat(0xffffff, { roughness: 0.22, clearcoat: 0.8, noBump: true });
    const pupilPla = plaMat(0x0b1f33, { roughness: 0.14, clearcoat: 0.9, noBump: true });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.95,
      roughness: 0.2
    });
    const screenMat = plaMat(0xffffff, {
      map: createScreenHeaderTexture(),
      roughness: 0.46,
      clearcoat: 0.28,
      bumpScale: 0.004
    });

    // Ground shadow catcher
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.15, 48),
      new THREE.ShadowMaterial({ opacity: 0.16 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = -1.16;
    shadowDisc.receiveShadow = true;
    scene.add(shadowDisc);

    // Master Turntable Group
    const root = new THREE.Group();
    scene.add(root);

    // 1. 3D-Printed Circular Desk Plinth / Build Base
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.56, 0.12, 48), plinthTopPla);
    plinth.position.y = -1.08;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    root.add(plinth);

    const plinthRim = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.035, 16, 48), mintPla);
    plinthRim.rotation.x = Math.PI / 2;
    plinthRim.position.y = -1.02;
    root.add(plinthRim);

    // 2. Angled Monitor Stand Neck
    const standFoot = new THREE.Mesh(extrudedBox(0.86, 0.14, 0.06, 0.64, 0.03, 0.03), darkStandPla);
    standFoot.position.set(0, -0.95, -0.14);
    standFoot.castShadow = true;
    root.add(standFoot);

    const standNeck = new THREE.Mesh(extrudedBox(0.42, 0.56, 0.08, 0.24, 0.03, 0.03), darkStandPla);
    standNeck.position.set(0, -0.68, -0.26);
    standNeck.rotation.x = -0.14;
    standNeck.castShadow = true;
    root.add(standNeck);

    // 3. Mini 3D-Printed Mechanical Keyboard with Colorful PLA Keycaps
    const kbGroup = new THREE.Group();
    kbGroup.position.set(0.02, -0.97, 0.68);
    kbGroup.rotation.x = 0.16;
    root.add(kbGroup);

    const kbBody = new THREE.Mesh(extrudedBox(1.48, 0.09, 0.04, 0.56, 0.03, 0.03), silverPla);
    kbBody.castShadow = true;
    kbBody.receiveShadow = true;
    kbGroup.add(kbBody);

    const keyPalette = [amberPla, whitePla, bluePla, whitePla, mintPla, coralPla, whitePla, amberPla];
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 6; col++) {
        const capMat = keyPalette[(row * 6 + col) % keyPalette.length];
        const keyCap = new THREE.Mesh(extrudedBox(0.15, 0.06, 0.02, 0.14, 0.015, 0.015), capMat);
        keyCap.position.set(-0.5 + col * 0.2, 0.065, -0.12 + row * 0.2);
        keyCap.castShadow = true;
        kbGroup.add(keyCap);
      }
    }

    // 4. Teacher Red 3D-Printed Tie on Stand Front
    const tieGroup = new THREE.Group();
    tieGroup.position.set(0, -0.58, 0.1);
    root.add(tieGroup);

    const tieKnot = new THREE.Mesh(extrudedBox(0.18, 0.15, 0.04, 0.08, 0.02, 0.02), coralDarkPla);
    tieKnot.position.set(0, 0.16, 0.02);
    tieGroup.add(tieKnot);

    const tieShape = new THREE.Shape();
    tieShape.moveTo(-0.07, 0.12);
    tieShape.lineTo(0.07, 0.12);
    tieShape.lineTo(0.14, -0.16);
    tieShape.lineTo(0, -0.34);
    tieShape.lineTo(-0.14, -0.16);
    tieShape.closePath();
    const tieBladeGeom = new THREE.ExtrudeGeometry(tieShape, {
      depth: 0.07,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.02,
      bevelThickness: 0.02
    });
    tieBladeGeom.center();
    const tieBlade = new THREE.Mesh(tieBladeGeom, coralPla);
    tieBlade.position.set(0, -0.06, 0.01);
    tieBlade.castShadow = true;
    tieGroup.add(tieBlade);

    // 5. Head / Monitor Assembly (rotates slightly toward cursor!)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.24, -0.08);
    root.add(headGroup);

    // Main Beveled Monitor Front Shell
    const bezel = new THREE.Mesh(extrudedBox(2.2, 1.72, 0.24, 0.44, 0.08, 0.08), navyPla);
    bezel.castShadow = true;
    bezel.receiveShadow = true;
    headGroup.add(bezel);

    // Sculpted Retro-CRT Tapered Back Housing (makes 360 rotation look awesome!)
    const backCase = new THREE.Mesh(extrudedBox(1.74, 1.32, 0.18, 0.56, 0.06, 0.06), slateShellPla);
    backCase.position.set(0, 0, -0.44);
    backCase.castShadow = true;
    headGroup.add(backCase);

    // 3D-printed back cooling vent ribs + red power button
    for (let i = -2; i <= 2; i++) {
      const rib = new THREE.Mesh(extrudedBox(0.9, 0.045, 0.02, 0.06, 0.01, 0.01), navyPla);
      rib.position.set(0, 0.16 + i * 0.12, -0.76);
      headGroup.add(rib);
    }
    const powerBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 20), coralPla);
    powerBtn.rotation.x = Math.PI / 2;
    powerBtn.position.set(0.48, -0.38, -0.76);
    headGroup.add(powerBtn);

    // Chalkboard Screen Recessed Plane + Mint Trim Border
    const screenBorder = new THREE.Mesh(extrudedBox(1.88, 1.4, 0.14, 0.08, 0.025, 0.025), mintPla);
    screenBorder.position.set(0, 0, 0.25);
    headGroup.add(screenBorder);

    const screenPlane = new THREE.Mesh(extrudedBox(1.76, 1.28, 0.11, 0.06, 0.015, 0.015), screenMat);
    screenPlane.position.set(0, 0, 0.28);
    headGroup.add(screenPlane);

    // Top Cyan Status LED
    const statusLed = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 16), ledMat);
    statusLed.position.set(0, 0.78, 0.29);
    headGroup.add(statusLed);

    // 6. Sculpted Eyes + 3D Amber Teacher Glasses
    function makeEye(x) {
      const eyeSocket = new THREE.Group();
      eyeSocket.position.set(x, 0.05, 0.34);

      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.18, 24, 24), whitePla);
      sclera.scale.set(1, 1, 0.55);
      eyeSocket.add(sclera);

      const pupilPivot = new THREE.Group();
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 20), pupilPla);
      pupil.position.set(0, 0, 0.085);
      pupil.scale.set(1, 1, 0.6);
      pupilPivot.add(pupil);

      const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), whitePla);
      catchlight.position.set(0.038, 0.038, 0.13);
      pupilPivot.add(catchlight);

      eyeSocket.add(pupilPivot);
      headGroup.add(eyeSocket);
      return { eyeSocket, pupilPivot };
    }

    const eyeL = makeEye(-0.37);
    const eyeR = makeEye(0.37);

    // 3D Round Teacher Glasses Frame
    const glassesGroup = new THREE.Group();
    glassesGroup.position.set(0, 0.05, 0.42);
    headGroup.add(glassesGroup);

    const ringL = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.042, 16, 36), amberPla);
    ringL.position.x = -0.37;
    ringL.castShadow = true;
    glassesGroup.add(ringL);

    const ringR = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.042, 16, 36), amberPla);
    ringR.position.x = 0.37;
    ringR.castShadow = true;
    glassesGroup.add(ringR);

    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.28, 12), amberPla);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.y = 0.02;
    glassesGroup.add(bridge);

    // Rosy 3D Printed Cheeks
    const cheekGeo = new THREE.SphereGeometry(0.09, 18, 18);
    const cheekL = new THREE.Mesh(cheekGeo, pinkCheekPla);
    cheekL.scale.set(1.3, 0.72, 0.45);
    cheekL.position.set(-0.56, -0.22, 0.34);
    headGroup.add(cheekL);

    const cheekR = new THREE.Mesh(cheekGeo, pinkCheekPla);
    cheekR.scale.set(1.3, 0.72, 0.45);
    cheekR.position.set(0.56, -0.22, 0.34);
    headGroup.add(cheekR);

    // Yellow 3D Printed Curved Smile
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.26, -0.28, 0.35),
      new THREE.Vector3(0, -0.4, 0.37),
      new THREE.Vector3(0.26, -0.28, 0.35)
    ]);
    const smileMesh = new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 24, 0.042, 12, false), yellowPla);
    headGroup.add(smileMesh);

    // 7. Articulated 3D Printed Arm + Classroom Pointer Stick
    const armPivot = new THREE.Group();
    armPivot.position.set(-1.14, -0.22, 0.02);
    headGroup.add(armPivot);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 18), darkStandPla);
    armPivot.add(shoulder);

    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.28, -0.02, 0.14),
      new THREE.Vector3(-0.34, 0.26, 0.26)
    ]);
    const armTube = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 20, 0.075, 14, false), silverPla);
    armTube.castShadow = true;
    armPivot.add(armTube);

    const handSphere = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 20), navyPla);
    handSphere.position.set(-0.34, 0.28, 0.27);
    handSphere.castShadow = true;
    armPivot.add(handSphere);

    const pointerStick = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.036, 0.72, 14), amberPla);
    pointerStick.position.set(-0.46, 0.56, 0.36);
    pointerStick.rotation.z = 0.36;
    pointerStick.rotation.x = 0.22;
    pointerStick.castShadow = true;
    armPivot.add(pointerStick);

    const pointerTip = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 18), yellowPla);
    pointerTip.position.set(-0.58, 0.87, 0.44);
    armPivot.add(pointerTip);

    // Interactive state: drag to rotate 360, click to jump & spin, hover to track cursor
    let isDragging = false;
    let dragMoved = 0;
    let prevX = 0;
    let prevY = 0;
    let userYaw = -0.18;
    let userPitch = 0.06;
    let targetYaw = -0.18;
    let targetPitch = 0.06;
    let pointerLookX = 0;
    let pointerLookY = 0;
    let celebrateTime = 0;
    let nextBlinkAt = 2.6;
    let blinkProgress = 0;

    canvas.addEventListener('pointerdown', (e) => {
      isDragging = true;
      dragMoved = 0;
      prevX = e.clientX;
      prevY = e.clientY;
      canvas.style.cursor = 'grabbing';
      canvas.setPointerCapture?.(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      dragMoved += Math.abs(dx) + Math.abs(dy);
      targetYaw += dx * 0.015;
      targetPitch = Math.max(-0.45, Math.min(0.45, targetPitch + dy * 0.01));
      prevX = e.clientX;
      prevY = e.clientY;
    });

    const releaseDrag = () => {
      if (!isDragging) return;
      isDragging = false;
      canvas.style.cursor = 'grab';
      if (dragMoved < 6) {
        celebrateTime = 1.05;
      }
    };
    canvas.addEventListener('pointerup', releaseDrag);
    canvas.addEventListener('pointercancel', releaseDrag);

    window.addEventListener('pointermove', (e) => {
      const rect = stage.getBoundingClientRect();
      if (!rect.width) return;
      const nx = (e.clientX - (rect.left + rect.width / 2)) / 420;
      const ny = (e.clientY - (rect.top + rect.height / 2)) / 320;
      pointerLookX = Math.max(-1, Math.min(1, nx));
      pointerLookY = Math.max(-1, Math.min(1, ny));
    });

    // Pause WebGL render loop when offscreen or when an interactive app modal/stage covers the catalog
    let isVisible = true;
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      }, { threshold: 0.05 });
      io.observe(stage);
    }

    window.addEventListener('resize', resize);

    let lastT = performance.now();
    let elapsed = 0;
    let revealed = false;

    function animate(now) {
      requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      if (!isVisible || document.body.classList.contains('stage-open')) return;

      elapsed += dt;

      // Gentle elastic return toward showcase angle when not dragging
      if (!isDragging) {
        const idleYaw = -0.18 + Math.sin(elapsed * 0.85) * 0.24 + pointerLookX * 0.18;
        const idlePitch = 0.05 + Math.cos(elapsed * 0.65) * 0.04 + pointerLookY * 0.08;
        targetYaw += (idleYaw - targetYaw) * Math.min(1, dt * 1.4);
        targetPitch += (idlePitch - targetPitch) * Math.min(1, dt * 2.2);
      }

      userYaw += (targetYaw - userYaw) * Math.min(1, dt * 8);
      userPitch += (targetPitch - userPitch) * Math.min(1, dt * 8);

      // Celebration 360 spin + hop on click
      let spinOffset = 0;
      let hopY = Math.sin(elapsed * 2.1) * 0.04;
      let waveBoost = 0;
      if (celebrateTime > 0) {
        celebrateTime = Math.max(0, celebrateTime - dt);
        const p = 1 - celebrateTime / 1.05;
        spinOffset = Math.sin(p * Math.PI * 0.5) * Math.PI * 2;
        hopY += Math.sin(p * Math.PI) * 0.24;
        waveBoost = Math.sin(p * Math.PI * 6) * 0.28;
      }

      root.rotation.y = userYaw + spinOffset;
      root.rotation.x = userPitch;
      root.position.y = hopY;

      // Head subtle nod & arm waving with pointer
      headGroup.rotation.z = Math.sin(elapsed * 1.4) * 0.035;
      armPivot.rotation.z = 0.08 + Math.sin(elapsed * 2.6) * 0.14 + waveBoost;
      armPivot.rotation.x = Math.cos(elapsed * 2.1) * 0.08;

      // Pupils track cursor softly
      eyeL.pupilPivot.rotation.y = pointerLookX * 0.22;
      eyeL.pupilPivot.rotation.x = pointerLookY * 0.16;
      eyeR.pupilPivot.rotation.y = pointerLookX * 0.22;
      eyeR.pupilPivot.rotation.x = pointerLookY * 0.16;

      // Natural blinking every ~3.5s
      if (elapsed >= nextBlinkAt && blinkProgress === 0) {
        blinkProgress = 0.001;
      }
      if (blinkProgress > 0) {
        blinkProgress += dt * 7.2;
        const scaleY = blinkProgress < 0.5 ? 1 - blinkProgress * 1.84 : (blinkProgress - 0.5) * 1.84 + 0.08;
        const clamped = Math.max(0.08, Math.min(1, scaleY));
        eyeL.eyeSocket.scale.y = clamped;
        eyeR.eyeSocket.scale.y = clamped;
        if (blinkProgress >= 1) {
          blinkProgress = 0;
          eyeL.eyeSocket.scale.y = 1;
          eyeR.eyeSocket.scale.y = 1;
          nextBlinkAt = elapsed + 2.8 + Math.random() * 2.5;
        }
      }

      // Soft LED breathing pulse
      ledMat.emissiveIntensity = 0.65 + Math.sin(elapsed * 3.2) * 0.35;

      renderer.render(scene, camera);

      if (!revealed) {
        revealed = true;
        if (fallback) fallback.style.display = 'none';
      }
    }

    requestAnimationFrame(animate);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPcMascot3D);
  } else {
    initPcMascot3D();
  }
})();
