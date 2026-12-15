(function (globalScope) {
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

  function makeExtrudedBox(w, h, r, depth, bevel = 0.04) {
    const g = new THREE.ExtrudeGeometry(roundedRectShape(w, h, r), {
      depth,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: bevel,
      bevelThickness: bevel
    });
    g.center();
    return g;
  }

  function makeCoordTexture(text, maxAniso = 4) {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0F2942';
    ctx.beginPath();
    ctx.roundRect(6, 6, 148, 148, 34);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#93C5FD';
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 94px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 80, 84);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = maxAniso;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeStarGeometry(outerR = 0.24, innerR = 0.11, depth = 0.08) {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.02,
      bevelThickness: 0.02
    });
    g.center();
    return g;
  }

  function createRobotBoard3D(container, callbacks) {
    if (!container || typeof THREE === 'undefined') return null;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      return null;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.ACESFilmicToneMapping) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
    }
    if (THREE.sRGBEncoding) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.cursor = 'grab';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);

    // 3-point toy plastic studio lighting (balanced saturation & crisp shadows)
    const hemi = new THREE.HemisphereLight(0xfffef8, 0x64748b, 0.68);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 0.96);
    keyLight.position.set(5.5, 11.5, 6.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 30;
    const sd = 6.5;
    keyLight.shadow.camera.left = -sd;
    keyLight.shadow.camera.right = sd;
    keyLight.shadow.camera.top = sd;
    keyLight.shadow.camera.bottom = -sd;
    keyLight.shadow.bias = -0.0006;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfde68a, 0.56);
    rimLight.position.set(-6, 5, -5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.34);
    fillLight.position.set(-4, 4, 6);
    scene.add(fillLight);

    const plastic = (hex, opts = {}) =>
      new THREE.MeshPhysicalMaterial({
        color: hex,
        roughness: opts.roughness ?? 0.32,
        metalness: opts.metalness ?? 0.04,
        clearcoat: opts.clearcoat ?? 0.62,
        clearcoatRoughness: opts.clearcoatRoughness ?? 0.22,
        emissive: opts.emissive ?? 0x000000,
        emissiveIntensity: opts.emissiveIntensity ?? 0
      });

    // Shared Materials (rich Duplo/toy contrast)
    const matBaseTop = plastic(0xcbd5e1, { roughness: 0.44, clearcoat: 0.35 });
    const matBaseSkirt = plastic(0x0f2942, { roughness: 0.34, clearcoat: 0.5 });
    const matTileIdle = plastic(0xffffff, { roughness: 0.28, clearcoat: 0.58 });
    const matTileStart = plastic(0xbfdbfe, { roughness: 0.28, clearcoat: 0.6 });
    const matTileGoal = plastic(0x86efac, { roughness: 0.26, clearcoat: 0.65, emissive: 0x10b981, emissiveIntensity: 0.22 });
    const matTileVisited = plastic(0x7dd3fc, { roughness: 0.24, clearcoat: 0.72, emissive: 0x0ea5e9, emissiveIntensity: 0.28 });
    const matTileSpike = plastic(0xfecdd3, { roughness: 0.3, clearcoat: 0.55, emissive: 0xe11d48, emissiveIntensity: 0.14 });
    const matTileCrash = plastic(0xfb7185, { roughness: 0.26, emissive: 0xe11d48, emissiveIntensity: 0.4 });
    const matTileHover = plastic(0xfde68a, { roughness: 0.24, emissive: 0xf59e0b, emissiveIntensity: 0.22 });

    const matConeOrange = plastic(0xea580c, { roughness: 0.24, clearcoat: 0.76 });
    const matConeWhite = plastic(0xffffff, { roughness: 0.2, clearcoat: 0.85 });
    const matConeBase = plastic(0x9a3412, { roughness: 0.36 });

    const matSpikePad = plastic(0x1e293b, { roughness: 0.4, metalness: 0.25 });
    const matSpikeMetal = plastic(0xe11d48, { roughness: 0.18, metalness: 0.42, clearcoat: 0.85, emissive: 0x9f1239, emissiveIntensity: 0.15 });
    const matSpikeTip = plastic(0xf1f5f9, { roughness: 0.14, metalness: 0.65, clearcoat: 0.9 });

    const matGold = plastic(0xfbbf24, { roughness: 0.18, metalness: 0.28, clearcoat: 0.88, emissive: 0xf59e0b, emissiveIntensity: 0.24 });
    const matStarPad = plastic(0xfef3c7, { roughness: 0.34, clearcoat: 0.45, emissive: 0xf59e0b, emissiveIntensity: 0.08 });
    const matBtnRim = plastic(0x1e293b, { roughness: 0.35, metalness: 0.2 });
    const matBtnBlue = plastic(0x0284c7, { roughness: 0.2, clearcoat: 0.85, emissive: 0x0ea5e9, emissiveIntensity: 0.35 });
    const matBtnGreen = plastic(0x10b981, { roughness: 0.2, clearcoat: 0.85, emissive: 0x059669, emissiveIntensity: 0.42 });
    const matGatePost = plastic(0x0f2942, { roughness: 0.32, clearcoat: 0.55 });
    const matGateYellow = plastic(0xfacc15, { roughness: 0.22, clearcoat: 0.78, emissive: 0xeab308, emissiveIntensity: 0.14 });
    const matGateStripe = plastic(0x0f172a, { roughness: 0.3 });
    const matFlagPole = plastic(0xe2e8f0, { roughness: 0.16, metalness: 0.55, clearcoat: 0.8 });
    const matFlagCloth = new THREE.MeshPhysicalMaterial({
      color: 0x10b981,
      roughness: 0.34,
      clearcoat: 0.45,
      emissive: 0x059669,
      emissiveIntensity: 0.15,
      side: THREE.DoubleSide
    });
    const matHaloRing = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide
    });

    // Master World Pivot (for gentle 3D platform tilt/orbit)
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 11),
      new THREE.ShadowMaterial({ opacity: 0.18 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = -0.34;
    shadowDisc.receiveShadow = true;
    worldGroup.add(shadowDisc);

    const boardGroup = new THREE.Group();
    worldGroup.add(boardGroup);

    const propGroup = new THREE.Group();
    worldGroup.add(propGroup);

    // Build 3D Robot Actor (persistent for smooth hop & rotation interpolation!)
    const actorRoot = new THREE.Group();
    worldGroup.add(actorRoot);

    const actorShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.34, 24),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.2 })
    );
    actorShadow.rotation.x = -Math.PI / 2;
    actorShadow.position.y = 0.085;
    actorRoot.add(actorShadow);

    const actorVisual = new THREE.Group();
    actorRoot.add(actorVisual);

    const matBotBody = plastic(0x0f2942, { roughness: 0.25, clearcoat: 0.78 });
    const matBotTrim = plastic(0xf59e0b, { roughness: 0.24, clearcoat: 0.78 });
    const matBotBlue = plastic(0x2563eb, { roughness: 0.24, clearcoat: 0.75 });
    const matVisor = plastic(0x38bdf8, { roughness: 0.16, clearcoat: 0.9, emissive: 0x0284c7, emissiveIntensity: 0.35 });
    const matEye = plastic(0xffffff, { roughness: 0.15, clearcoat: 0.9 });
    const matPupil = plastic(0x091526, { roughness: 0.12 });
    const matGlowBall = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xfacc15,
      emissiveIntensity: 0.85,
      roughness: 0.2
    });

    // Feet (forward pointing!)
    const footGeom = makeExtrudedBox(0.14, 0.09, 0.04, 0.24, 0.02);
    const footL = new THREE.Mesh(footGeom, matBotTrim);
    footL.position.set(-0.14, 0.13, 0.04);
    footL.castShadow = true;
    actorVisual.add(footL);

    const footR = new THREE.Mesh(footGeom, matBotTrim);
    footR.position.set(0.14, 0.13, 0.04);
    footR.castShadow = true;
    actorVisual.add(footR);

    // Forward direction arrow badge right at the robot's feet (makes orientation 100% obvious!)
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.22);
    arrowShape.lineTo(0.16, 0.0);
    arrowShape.lineTo(0.06, 0.0);
    arrowShape.lineTo(0.06, -0.06);
    arrowShape.lineTo(-0.06, -0.06);
    arrowShape.lineTo(-0.06, 0.0);
    arrowShape.lineTo(-0.16, 0.0);
    arrowShape.closePath();
    const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.015,
      bevelThickness: 0.015
    });
    arrowGeo.rotateX(Math.PI / 2);
    const forwardArrowMesh = new THREE.Mesh(arrowGeo, matBotBlue);
    forwardArrowMesh.position.set(0, 0.12, 0.36);
    forwardArrowMesh.castShadow = true;
    actorVisual.add(forwardArrowMesh);

    // Rounded Torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.32, 24), matBotBlue);
    torso.position.y = 0.33;
    torso.castShadow = true;
    actorVisual.add(torso);

    // Shoulder Arms
    const armGeo = new THREE.SphereGeometry(0.095, 16, 16);
    const armL = new THREE.Mesh(armGeo, matBotTrim);
    armL.scale.set(0.9, 1.35, 0.9);
    armL.position.set(-0.31, 0.34, 0);
    armL.castShadow = true;
    actorVisual.add(armL);

    const armR = new THREE.Mesh(armGeo, matBotTrim);
    armR.scale.set(0.9, 1.35, 0.9);
    armR.position.set(0.31, 0.34, 0);
    armR.castShadow = true;
    actorVisual.add(armR);

    // Rounded TV-Style Robot Head (clearly facing +Z!)
    const headMesh = new THREE.Mesh(makeExtrudedBox(0.54, 0.4, 0.14, 0.38, 0.045), matBotBody);
    headMesh.position.set(0, 0.69, 0);
    headMesh.castShadow = true;
    actorVisual.add(headMesh);

    // Glowing Visor Plate on Front (+Z face!)
    const visorMesh = new THREE.Mesh(makeExtrudedBox(0.42, 0.25, 0.08, 0.05, 0.015), matVisor);
    visorMesh.position.set(0, 0.69, 0.21);
    actorVisual.add(visorMesh);

    // Expressive Blinking Eyes on +Z face
    const eyeSocketL = new THREE.Group();
    eyeSocketL.position.set(-0.11, 0.71, 0.25);
    const eyeSocketR = new THREE.Group();
    eyeSocketR.position.set(0.11, 0.71, 0.25);

    [eyeSocketL, eyeSocketR].forEach((sock) => {
      const whiteBall = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 16), matEye);
      whiteBall.scale.set(1, 1, 0.55);
      sock.add(whiteBall);
      const pupilBall = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), matPupil);
      pupilBall.position.z = 0.032;
      sock.add(pupilBall);
      actorVisual.add(sock);
    });

    // Antenna on Top
    const antennaGroup = new THREE.Group();
    antennaGroup.position.set(0, 0.92, 0);
    actorVisual.add(antennaGroup);
    const antStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.19, 10), matFlagPole);
    antStem.position.y = 0.09;
    antennaGroup.add(antStem);
    const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 16), matGlowBall);
    antTip.position.y = 0.2;
    antennaGroup.add(antTip);

    // Dynamic Scene State
    let curSize = 5;
    let cellStep = 1.05;
    let tileMeshes = [];
    let flagClothMesh = null;
    let flagBasePosAttr = null;
    let haloMesh = null;
    let starMeshes = [];
    let buttonCapMeshes = [];
    let gateArmPivots = [];
    let isButtonPressedState = false;
    let coordTexCache = new Map();
    let cameraMode = 'iso'; // 'iso' | 'top'

    // Animation Targets
    let targetActorX = 0;
    let targetActorZ = 0;
    let curActorX = 0;
    let curActorZ = 0;
    let targetYaw = 0;
    let curYaw = 0;
    let hopProgress = 1;
    let shakeTimer = 0;
    let victoryTimer = 0;
    let hoveredKey = null;

    function gridToWorld(r, c, size) {
      const half = (size - 1) / 2;
      return {
        x: (c - half) * cellStep,
        z: (r - half) * cellStep
      };
    }

    function getCoordMesh(txt) {
      let tex = coordTexCache.get(txt);
      if (!tex) {
        tex = makeCoordTexture(txt, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
        coordTexCache.set(txt, tex);
      }
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.66, 0.66),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true })
      );
      m.rotation.x = -Math.PI / 2;
      return m;
    }

    function clearGroup(g) {
      while (g.children.length) {
        g.remove(g.children[0]);
      }
    }

    function createConeMesh() {
      const g = new THREE.Group();
      const base = new THREE.Mesh(makeExtrudedBox(0.58, 0.58, 0.08, 0.07, 0.02), matConeBase);
      base.rotation.x = Math.PI / 2;
      base.position.y = 0.04;
      base.castShadow = true;
      base.receiveShadow = true;
      g.add(base);

      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.22, 20), matConeOrange);
      lower.position.y = 0.18;
      lower.castShadow = true;
      g.add(lower);

      const stripe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.13, 20), matConeWhite);
      stripe1.position.y = 0.35;
      stripe1.castShadow = true;
      g.add(stripe1);

      const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 0.12, 20), matConeOrange);
      mid.position.y = 0.47;
      mid.castShadow = true;
      g.add(mid);

      const stripe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.10, 0.09, 20), matConeWhite);
      stripe2.position.y = 0.57;
      stripe2.castShadow = true;
      g.add(stripe2);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.14, 20), matConeOrange);
      tip.position.y = 0.68;
      tip.castShadow = true;
      g.add(tip);
      return g;
    }

    function createSpikesMesh() {
      const g = new THREE.Group();
      const pad = new THREE.Mesh(makeExtrudedBox(0.76, 0.76, 0.1, 0.06, 0.02), matSpikePad);
      pad.rotation.x = Math.PI / 2;
      pad.position.y = 0.03;
      pad.castShadow = true;
      pad.receiveShadow = true;
      g.add(pad);

      const offsets = [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]];
      const coneGeo = new THREE.ConeGeometry(0.115, 0.36, 4);
      const tipGeo = new THREE.ConeGeometry(0.055, 0.16, 4);
      offsets.forEach(([ox, oz]) => {
        const sp = new THREE.Mesh(coneGeo, matSpikeMetal);
        sp.position.set(ox, 0.22, oz);
        sp.rotation.y = Math.PI / 4;
        sp.castShadow = true;
        g.add(sp);

        const cap = new THREE.Mesh(tipGeo, matSpikeTip);
        cap.position.set(ox, 0.34, oz);
        cap.rotation.y = Math.PI / 4;
        g.add(cap);
      });
      return g;
    }

    function createGoalFlagMesh() {
      const g = new THREE.Group();

      haloMesh = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.44, 32), matHaloRing.clone());
      haloMesh.rotation.x = -Math.PI / 2;
      haloMesh.position.y = 0.015;
      g.add(haloMesh);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.08, 24), matFlagPole);
      base.position.y = 0.04;
      base.castShadow = true;
      g.add(base);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.05, 14), matFlagPole);
      mast.position.y = 0.56;
      mast.castShadow = true;
      g.add(mast);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), matGold);
      finial.position.y = 1.1;
      g.add(finial);

      const clothGeo = new THREE.PlaneGeometry(0.58, 0.36, 12, 4);
      clothGeo.translate(0.3, 0, 0);
      flagBasePosAttr = clothGeo.attributes.position.array.slice();
      flagClothMesh = new THREE.Mesh(clothGeo, matFlagCloth);
      flagClothMesh.position.set(0, 0.88, 0);
      flagClothMesh.castShadow = true;
      g.add(flagClothMesh);

      return g;
    }

    function createButtonMesh(pressed) {
      const g = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.08, 24), matBtnRim);
      rim.position.y = 0.04;
      rim.castShadow = true;
      rim.receiveShadow = true;
      g.add(rim);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.14, 24), pressed ? matBtnGreen : matBtnBlue);
      cap.position.y = pressed ? 0.065 : 0.125;
      cap.castShadow = true;
      g.add(cap);
      buttonCapMeshes.push(cap);
      return g;
    }

    function createGateMesh(isOpen) {
      const g = new THREE.Group();
      // Left & right gate posts
      const postGeo = makeExtrudedBox(0.14, 0.44, 0.04, 0.14, 0.02);
      const postL = new THREE.Mesh(postGeo, matGatePost);
      postL.position.set(-0.34, 0.22, 0);
      postL.castShadow = true;
      g.add(postL);

      const postR = new THREE.Mesh(postGeo, matGatePost);
      postR.position.set(0.34, 0.22, 0);
      postR.castShadow = true;
      g.add(postR);

      // Pivoting striped toll barrier arm
      const pivot = new THREE.Group();
      pivot.position.set(-0.32, 0.34, 0);
      pivot.rotation.z = isOpen ? Math.PI * 0.44 : 0;

      const armBeam = new THREE.Mesh(makeExtrudedBox(0.68, 0.11, 0.03, 0.08, 0.015), matGateYellow);
      armBeam.position.set(0.32, 0, 0);
      armBeam.castShadow = true;
      pivot.add(armBeam);

      for (let i = 0; i < 3; i++) {
        const band = new THREE.Mesh(makeExtrudedBox(0.08, 0.12, 0.01, 0.09, 0.005), matGateStripe);
        band.position.set(0.12 + i * 0.2, 0, 0);
        pivot.add(band);
      }

      g.add(pivot);
      gateArmPivots.push(pivot);
      return g;
    }

    const starGeom = makeStarGeometry(0.26, 0.115, 0.08);

    let lastBoardSig = '';

    function syncState(snapshot, triggerEffects) {
      curSize = snapshot.size;
      isButtonPressedState = Boolean(snapshot.buttonPressed);
      // Scale tile spacing nicely so 5x5..8x8 fits camera cleanly
      cellStep = curSize <= 5 ? 1.08 : (curSize === 6 ? 0.96 : (curSize === 7 ? 0.85 : 0.76));
      const boardSpan = curSize * cellStep;

      const boardSig = `${curSize}:${snapshot.start.r},${snapshot.start.c}:${snapshot.goal.r},${snapshot.goal.c}:${Array.from(snapshot.walls).join(';')}:${Array.from(snapshot.spikes).join(';')}:${Array.from(snapshot.buttons || []).join(';')}:${Array.from(snapshot.gates || []).join(';')}:${Array.from(snapshot.stars).join(';')}:${Array.from(snapshot.collectedStars).join(';')}:${Array.from(snapshot.visited).join(';')}:${snapshot.crashCell || ''}:${snapshot.mode}`;

      if (boardSig !== lastBoardSig) {
        lastBoardSig = boardSig;
        clearGroup(boardGroup);
        clearGroup(propGroup);
        tileMeshes = [];
        starMeshes = [];
        buttonCapMeshes = [];
        gateArmPivots = [];
        flagClothMesh = null;
        haloMesh = null;

        // 1. Thick Rounded Floating Platform Slab + Bottom Skirt
        const rimPad = 1.28;
        const outerSpan = boardSpan + rimPad;
        const skirt = new THREE.Mesh(makeExtrudedBox(outerSpan + 0.06, outerSpan + 0.06, 0.36, 0.24, 0.04), matBaseSkirt);
        skirt.rotation.x = Math.PI / 2;
        skirt.position.y = -0.18;
        skirt.castShadow = true;
        skirt.receiveShadow = true;
        boardGroup.add(skirt);

        const deck = new THREE.Mesh(makeExtrudedBox(outerSpan, outerSpan, 0.34, 0.14, 0.05), matBaseTop);
        deck.rotation.x = Math.PI / 2;
        deck.position.y = -0.02;
        deck.castShadow = true;
        deck.receiveShadow = true;
        boardGroup.add(deck);

        // 2. Coordinate Plaques integrated cleanly on top & left rim ABOVE deck top (y = 0.108)
        const coordScale = cellStep * 0.72;
        const topEdgeZ = -(boardSpan / 2 + 0.32);
        const leftEdgeX = -(boardSpan / 2 + 0.32);
        for (let i = 0; i < curSize; i++) {
          const p = gridToWorld(0, i, curSize);
          const colBadge = getCoordMesh(String.fromCharCode(65 + i));
          colBadge.scale.set(coordScale, coordScale, 1);
          colBadge.position.set(p.x, 0.108, topEdgeZ);
          boardGroup.add(colBadge);

          const pr = gridToWorld(i, 0, curSize);
          const rowBadge = getCoordMesh(String(i + 1));
          rowBadge.scale.set(coordScale, coordScale, 1);
          rowBadge.position.set(leftEdgeX, 0.108, pr.z);
          boardGroup.add(rowBadge);
        }

        // 3. Lego-like Raised Physical Tiles
        const tileSize = cellStep * 0.88;
        const tileGeo = makeExtrudedBox(tileSize, tileSize, tileSize * 0.18, 0.08, 0.025);
        for (let r = 0; r < curSize; r++) {
          for (let c = 0; c < curSize; c++) {
            const k = `${r},${c}`;
            const pos = gridToWorld(r, c, curSize);
            const isStart = r === snapshot.start.r && c === snapshot.start.c;
            const isGoal = r === snapshot.goal.r && c === snapshot.goal.c;
            const isSpike = snapshot.spikes.has(k);
            const isButton = (snapshot.buttons || new Set()).has(k);
            const isGate = (snapshot.gates || new Set()).has(k);
            const hasUncollectedStar = snapshot.stars.has(k) && !snapshot.collectedStars.has(k);
            const isVisited = snapshot.visited.has(k) && !isStart && !isGoal;
            const isCrash = snapshot.crashCell === k;

            let mat = matTileIdle;
            if (isCrash) mat = matTileCrash;
            else if (isGoal) mat = matTileGoal;
            else if (isSpike) mat = matTileSpike;
            else if (hasUncollectedStar) mat = matStarPad;
            else if (isVisited) mat = matTileVisited;
            else if (isStart) mat = matTileStart;

            const tile = new THREE.Mesh(tileGeo, mat);
            tile.rotation.x = Math.PI / 2;
            tile.position.set(pos.x, 0.07, pos.z);
            tile.castShadow = true;
            tile.receiveShadow = true;
            tile.userData = { r, c, key: k, baseMat: mat, baseY: 0.07 };
            boardGroup.add(tile);
            tileMeshes.push(tile);

            // Progressive light trail dot on visited tiles
            if (isVisited && !snapshot.walls.has(k) && !isSpike && !isButton && !isGate) {
              const dot = new THREE.Mesh(
                new THREE.CylinderGeometry(tileSize * 0.14, tileSize * 0.14, 0.03, 16),
                new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x38bdf8, emissiveIntensity: 0.8 })
              );
              dot.position.set(pos.x, 0.12, pos.z);
              boardGroup.add(dot);
            }

            // Props scaled neatly to tileSize
            const propScale = tileSize / 0.94;
            if (snapshot.walls.has(k)) {
              const cone = createConeMesh();
              cone.scale.setScalar(propScale);
              cone.position.set(pos.x, 0.11, pos.z);
              propGroup.add(cone);
            } else if (isSpike) {
              const spikes = createSpikesMesh();
              spikes.scale.setScalar(propScale);
              spikes.position.set(pos.x, 0.11, pos.z);
              propGroup.add(spikes);
            } else if (isButton) {
              const btnObj = createButtonMesh(isButtonPressedState);
              btnObj.scale.setScalar(propScale);
              btnObj.position.set(pos.x, 0.11, pos.z);
              propGroup.add(btnObj);
            } else if (isGate) {
              const gateObj = createGateMesh(isButtonPressedState);
              gateObj.scale.setScalar(propScale);
              gateObj.position.set(pos.x, 0.11, pos.z);
              propGroup.add(gateObj);
            } else if (isGoal) {
              const flag = createGoalFlagMesh();
              flag.scale.setScalar(propScale);
              flag.position.set(pos.x, 0.11, pos.z);
              propGroup.add(flag);
            } else if (hasUncollectedStar) {
              const starHalo = new THREE.Mesh(
                new THREE.RingGeometry(0.24 * propScale, 0.34 * propScale, 24),
                new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
              );
              starHalo.rotation.x = -Math.PI / 2;
              starHalo.position.set(pos.x, 0.125, pos.z);
              propGroup.add(starHalo);

              const star = new THREE.Mesh(starGeom, matGold);
              star.scale.setScalar(propScale);
              star.position.set(pos.x, 0.44 * propScale, pos.z);
              star.castShadow = true;
              propGroup.add(star);
              starMeshes.push({ mesh: star, baseY: 0.44 * propScale, phase: r * 0.7 + c });
            }
          }
        }
      }

      // Update Actor position & orientation targets smoothly
      const ap = gridToWorld(snapshot.actor.r, snapshot.actor.c, curSize);
      const moved = Math.abs(ap.x - targetActorX) > 0.01 || Math.abs(ap.z - targetActorZ) > 0.01;
      targetActorX = ap.x;
      targetActorZ = ap.z;

      // Visual angle mapping: North(0°)->π, East(90°)->π/2, South(180°)->0, West(270°)->-π/2
      targetYaw = Math.PI - (snapshot.actor.visualAngle * Math.PI) / 180;
      const actorScale = (cellStep * 0.88) / 0.94;
      actorRoot.scale.setScalar(actorScale);

      forwardArrowMesh.visible = snapshot.controlStyle === 'robot';

      if (triggerEffects?.instant) {
        curActorX = targetActorX;
        curActorZ = targetActorZ;
        curYaw = targetYaw;
        hopProgress = 1;
        shakeTimer = 0;
        victoryTimer = 0;
      } else if (moved) {
        hopProgress = 0;
      }

      if (triggerEffects?.bug) {
        shakeTimer = 0.55;
      }
      if (triggerEffects?.win) {
        victoryTimer = 1.7;
      }

      // Frame camera gracefully around active board size & viewport aspect (desktop + mobile!)
      updateCameraFraming();
    }

    function updateCameraFraming() {
      const baseDist = curSize <= 5 ? 8.6 : (curSize === 6 ? 9.0 : (curSize === 7 ? 9.4 : 9.7));
      const asp = camera.aspect || 1.25;
      const camDist = asp < 1.25 ? baseDist * (1.28 / Math.max(0.86, asp)) : baseDist;
      if (cameraMode === 'top') {
        camera.position.set(0, camDist * 1.15, 0.95);
        camera.lookAt(0, 0, 0);
      } else {
        camera.position.set(0, camDist * 0.86, camDist * 0.86);
        camera.lookAt(0, -0.08, 0.02);
      }
      camera.updateProjectionMatrix();
    }

    // Mouse / Touch Interaction (Tilt + Raycast tile click in Create mode)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let isDragging = false;
    let dragDist = 0;
    let prevX = 0;
    let prevY = 0;
    let userOrbitY = 0;
    let userOrbitX = 0;
    let targetOrbitY = 0;
    let targetOrbitX = 0;

    function updateRayHover(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(tileMeshes, false);
      return hits[0]?.object || null;
    }

    canvas.addEventListener('pointerdown', (e) => {
      isDragging = true;
      dragDist = 0;
      prevX = e.clientX;
      prevY = e.clientY;
      canvas.style.cursor = 'grabbing';
      canvas.setPointerCapture?.(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (isDragging) {
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        dragDist += Math.abs(dx) + Math.abs(dy);
        targetOrbitY = Math.max(-0.55, Math.min(0.55, targetOrbitY + dx * 0.008));
        targetOrbitX = Math.max(-0.22, Math.min(0.24, targetOrbitX + dy * 0.006));
        prevX = e.clientX;
        prevY = e.clientY;
        return;
      }

      const hit = updateRayHover(e.clientX, e.clientY);
      const newKey = hit ? hit.userData.key : null;
      if (newKey !== hoveredKey) {
        hoveredKey = newKey;
        tileMeshes.forEach((m) => {
          const isH = m.userData.key === hoveredKey;
          m.material = isH && callbacks?.isEditable?.() ? matTileHover : m.userData.baseMat;
        });
      }
    });

    const onPointerUp = (e) => {
      if (!isDragging) return;
      isDragging = false;
      canvas.style.cursor = 'grab';
      if (dragDist < 7) {
        const hit = updateRayHover(e.clientX, e.clientY);
        if (hit && callbacks?.onTileClick) {
          callbacks.onTileClick(hit.userData.r, hit.userData.c);
        }
      }
    };
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', () => {
      hoveredKey = null;
      tileMeshes.forEach((m) => {
        m.material = m.userData.baseMat;
      });
    });

    function resize() {
      const rect = container.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width || 460));
      const h = Math.max(260, Math.round(rect.height || 420));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      updateCameraFraming();
    }
    resize();

    if ('ResizeObserver' in window) {
      new ResizeObserver(resize).observe(container);
    } else {
      window.addEventListener('resize', resize);
    }

    // Main Render Loop
    let lastT = performance.now();
    let elapsed = 0;
    let nextBlink = 2.4;
    let blinkProg = 0;
    let disposed = false;

    function animate(now) {
      if (disposed) return;
      requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      if (container.offsetParent === null) return; // Hidden during Print tab!

      elapsed += dt;

      // Soft spring-back tilt on floating platform
      if (!isDragging) {
        targetOrbitY += (0 - targetOrbitY) * Math.min(1, dt * 1.1);
        targetOrbitX += (0 - targetOrbitX) * Math.min(1, dt * 1.1);
      }
      userOrbitY += (targetOrbitY - userOrbitY) * Math.min(1, dt * 8);
      userOrbitX += (targetOrbitX - userOrbitX) * Math.min(1, dt * 8);

      worldGroup.rotation.y = userOrbitY;
      worldGroup.rotation.x = userOrbitX;
      worldGroup.position.y = Math.sin(elapsed * 1.5) * 0.04;

      // Smooth actor XY glide + bouncy hop + rotation
      curActorX += (targetActorX - curActorX) * Math.min(1, dt * 14);
      curActorZ += (targetActorZ - curActorZ) * Math.min(1, dt * 14);
      curYaw += (targetYaw - curYaw) * Math.min(1, dt * 13);

      let hopY = 0;
      if (hopProgress < 1) {
        hopProgress = Math.min(1, hopProgress + dt * 4.4);
        hopY = Math.sin(hopProgress * Math.PI) * 0.34;
      }

      let shakeX = 0;
      if (shakeTimer > 0) {
        shakeTimer = Math.max(0, shakeTimer - dt);
        shakeX = Math.sin(shakeTimer * 48) * 0.14 * shakeTimer;
      }

      let danceSpin = 0;
      if (victoryTimer > 0) {
        victoryTimer = Math.max(0, victoryTimer - dt);
        const vp = 1 - victoryTimer / 1.7;
        hopY += Math.abs(Math.sin(vp * Math.PI * 4)) * 0.36;
        danceSpin = Math.sin(vp * Math.PI * 0.5) * Math.PI * 2;
      }

      actorRoot.position.set(curActorX + shakeX, 0.03, curActorZ);
      actorVisual.position.y = hopY;
      actorVisual.rotation.y = curYaw + danceSpin;

      // Shrink contact shadow subtly as robot jumps
      const sScale = Math.max(0.55, 1 - hopY * 0.9);
      actorShadow.scale.set(sScale, sScale, 1);

      // Antenna gentle bounce & glowing tip
      antennaGroup.rotation.z = Math.sin(elapsed * 4) * 0.12;
      antTip.material.emissiveIntensity = 0.6 + Math.sin(elapsed * 4.5) * 0.35;

      // Natural blinking
      if (elapsed >= nextBlink && blinkProg === 0) blinkProg = 0.001;
      if (blinkProg > 0) {
        blinkProg += dt * 7.5;
        const sy = blinkProg < 0.5 ? 1 - blinkProg * 1.85 : (blinkProg - 0.5) * 1.85 + 0.08;
        const clamped = Math.max(0.08, Math.min(1, sy));
        eyeSocketL.scale.y = clamped;
        eyeSocketR.scale.y = clamped;
        if (blinkProg >= 1) {
          blinkProg = 0;
          eyeSocketL.scale.y = 1;
          eyeSocketR.scale.y = 1;
          nextBlink = elapsed + 2.5 + Math.random() * 2.4;
        }
      }

      // Wave goal flag cloth + pulse emerald floor halo
      if (flagClothMesh && flagBasePosAttr) {
        const posAttr = flagClothMesh.geometry.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
          const bx = flagBasePosAttr[i * 3];
          const by = flagBasePosAttr[i * 3 + 1];
          const wave = Math.sin(bx * 8 - elapsed * 5.2 + by * 2) * (bx / 0.58) * 0.08;
          posAttr.setZ(i, wave);
        }
        posAttr.needsUpdate = true;
      }
      if (haloMesh) {
        const p = 1 + Math.sin(elapsed * 3.2) * 0.12;
        haloMesh.scale.set(p, p, 1);
        haloMesh.material.opacity = 0.42 + Math.sin(elapsed * 3.2) * 0.2;
      }

      // Spin floating 3D golden stars
      starMeshes.forEach((s) => {
        s.mesh.rotation.y = elapsed * 2.1 + s.phase;
        s.mesh.position.y = s.baseY + Math.sin(elapsed * 3 + s.phase) * 0.05;
      });

      // Animate 3D buttons (press down & turn emerald) & gate barrier arms (raise smoothly!)
      const tgtCapY = isButtonPressedState ? 0.065 : 0.125;
      buttonCapMeshes.forEach((cap) => {
        cap.position.y += (tgtCapY - cap.position.y) * Math.min(1, dt * 12);
        cap.material = isButtonPressedState ? matBtnGreen : matBtnBlue;
      });
      const tgtGateRot = isButtonPressedState ? Math.PI * 0.44 : 0;
      gateArmPivots.forEach((pv) => {
        pv.rotation.z += (tgtGateRot - pv.rotation.z) * Math.min(1, dt * 10);
      });

      // Subtle hover float on hovered tile in Create mode
      tileMeshes.forEach((m) => {
        const tgtY = m.userData.key === hoveredKey && callbacks?.isEditable?.() ? 0.13 : m.userData.baseY;
        m.position.y += (tgtY - m.position.y) * Math.min(1, dt * 12);
      });

      renderer.render(scene, camera);
    }

    requestAnimationFrame(animate);

    return {
      syncState,
      resize,
      setCameraMode(mode) {
        cameraMode = mode === 'top' ? 'top' : 'iso';
        targetOrbitX = 0;
        targetOrbitY = 0;
        updateCameraFraming();
      },
      resetView() {
        targetOrbitX = 0;
        targetOrbitY = 0;
        updateCameraFraming();
      },
      dispose() {
        disposed = true;
        renderer.dispose();
      }
    };
  }

  globalScope.createRobotBoard3D = createRobotBoard3D;
})(window);
