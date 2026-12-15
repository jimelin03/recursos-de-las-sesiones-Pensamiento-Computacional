(function (globalScope) {
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function key(r, c) {
    return r + ',' + c;
  }

  // Exact state-space BFS over (r, c, btnPressed, starMask)
  function validateLevel(lvl, ignoreButtonUnlock = false) {
    const size = lvl.size;
    const walls = new Set((lvl.walls || []).map(([r, c]) => key(r, c)));
    const spikes = new Set((lvl.spikes || []).map(([r, c]) => key(r, c)));
    const buttons = new Set((lvl.buttons || []).map(([r, c]) => key(r, c)));
    const gates = new Set((lvl.gates || []).map(([r, c]) => key(r, c)));
    const stars = lvl.stars || [];
    const starIdxMap = new Map();
    stars.forEach(([r, c], i) => starIdxMap.set(key(r, c), i));
    const fullStarMask = (1 << stars.length) - 1;

    const sk = key(lvl.start.r, lvl.start.c);
    const gk = key(lvl.goal.r, lvl.goal.c);
    if (walls.has(sk) || spikes.has(sk) || gates.has(sk)) return -1;
    if (walls.has(gk) || spikes.has(gk) || gates.has(gk)) return -1;

    const initBtn = buttons.has(sk) && !ignoreButtonUnlock ? 1 : 0;
    const initMask = starIdxMap.has(sk) ? (1 << starIdxMap.get(sk)) : 0;

    const q = [[lvl.start.r, lvl.start.c, initBtn, initMask, 0]];
    const seen = new Set([`${lvl.start.r},${lvl.start.c},${initBtn},${initMask}`]);
    const dirs = [[-1, 0], [0, 1], [1, 0], [0, -1]];

    while (q.length) {
      const [r, c, btn, mask, dist] = q.shift();
      if (r === lvl.goal.r && c === lvl.goal.c && mask === fullStarMask) {
        return dist;
      }
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        const nk = key(nr, nc);
        if (walls.has(nk) || spikes.has(nk)) continue;
        if (gates.has(nk) && (!btn || ignoreButtonUnlock)) continue;

        const nBtn = btn || (!ignoreButtonUnlock && buttons.has(nk) ? 1 : 0);
        const sIdx = starIdxMap.get(nk);
        const nMask = sIdx !== undefined ? (mask | (1 << sIdx)) : mask;
        const stKey = `${nr},${nc},${nBtn},${nMask}`;
        if (seen.has(stKey)) continue;
        seen.add(stKey);
        q.push([nr, nc, nBtn, nMask, dist + 1]);
      }
    }
    return -1;
  }

  const HAND_LEVELS = [
    {
      id: 1, chapter: 'Inicio (1–20)', title: 'Primer viaje directo',
      desc: 'Lleva al muñeco desde la salida hasta la bandera verde evitando los conos.',
      size: 5, start: { r: 4, c: 0, dir: 1 }, goal: { r: 4, c: 4 },
      walls: [[3,1],[3,2],[3,3]], spikes: [], buttons: [], gates: [], stars: []
    },
    {
      id: 2, chapter: 'Inicio (1–20)', title: 'La primera esquina',
      desc: 'Avanza hacia delante, gira a la izquierda y sube hasta la bandera.',
      size: 5, start: { r: 4, c: 0, dir: 1 }, goal: { r: 1, c: 3 },
      walls: [[3,0],[3,1],[3,2],[2,4]], spikes: [], buttons: [], gates: [], stars: []
    },
    {
      id: 3, chapter: 'Inicio (1–20)', title: '¡Cuidado con los pinchos!',
      desc: 'Han aparecido pinchos metálicos en el centro. Rodéalos sin pisarlos.',
      size: 5, start: { r: 2, c: 0, dir: 1 }, goal: { r: 2, c: 4 },
      walls: [[1,2],[3,2]], spikes: [[2,2]], buttons: [], gates: [], stars: []
    },
    {
      id: 4, chapter: 'Inicio (1–20)', title: 'Estrella entre trampas',
      desc: 'Recoge la estrella dorada antes de ir a la meta y esquiva los pinchos.',
      size: 5, start: { r: 4, c: 1, dir: 0 }, goal: { r: 0, c: 4 },
      walls: [[3,2],[2,2],[1,1]], spikes: [[1,2],[2,3]], buttons: [], gates: [], stars: [[0,1]]
    },
    {
      id: 5, chapter: 'Inicio (1–20)', title: '¡Caza el fallo! (Bug)',
      desc: 'Este programa ya está montado, pero falla arriba. Arrastra la tarjeta correcta sobre la tarjeta equivocada para sustituirla.',
      size: 5, start: { r: 4, c: 0, dir: 0 }, goal: { r: 1, c: 3 },
      walls: [[2,1],[3,1],[3,2]], spikes: [[0,2],[0,0]], buttons: [], gates: [], stars: [],
      presetRobot: ['FWD','FWD','FWD','LEFT','FWD','FWD','FWD'],
      presetCompass: ['N','N','N','W','E','E','E']
    },
    {
      id: 6, chapter: 'Inicio (1–20)', title: 'El botón abre la barrera',
      desc: 'Una barrera amarilla bloquea el camino a la meta. Pisa primero el botón azul para abrirla.',
      size: 5, start: { r: 4, c: 0, dir: 1 }, goal: { r: 0, c: 4 },
      walls: [[1,2],[2,2],[3,2],[4,2]], spikes: [[2,0]], buttons: [[0,0]], gates: [[0,2]], stars: []
    },
    {
      id: 7, chapter: 'Inicio (1–20)', title: 'Campo minado',
      desc: 'Muchas trampas de pinchos protegen el centro. Busca el rodeo más seguro.',
      size: 5, start: { r: 0, c: 0, dir: 1 }, goal: { r: 4, c: 4 },
      walls: [[1,1],[3,3]], spikes: [[1,2],[2,1],[2,3],[3,2]], buttons: [], gates: [], stars: [[4,0]]
    },
    {
      id: 8, chapter: 'Inicio (1–20)', title: 'Doble curva y barrera',
      desc: 'Activa el botón inferior para abrir la puerta hacia la bandera y recoge la estrella.',
      size: 5, start: { r: 4, c: 4, dir: 3 }, goal: { r: 0, c: 0 },
      walls: [[1,0],[1,2],[3,2]], spikes: [[2,2],[0,2]], buttons: [[4,0]], gates: [[1,1]], stars: [[2,0]]
    },
    {
      id: 9, chapter: 'Inicio (1–20)', title: 'Puente estrecho',
      desc: 'Solo hay un pasillo libre entre los pinchos laterales. ¡Mide cada paso!',
      size: 5, start: { r: 2, c: 0, dir: 1 }, goal: { r: 2, c: 4 },
      walls: [[0,2],[4,2]], spikes: [[1,1],[1,2],[1,3],[3,1],[3,2],[3,3]], buttons: [], gates: [], stars: [[0,4]]
    },
    {
      id: 10, chapter: 'Inicio (1–20)', title: 'Examen de Nivel 10',
      desc: 'Supera el último reto inicial: pulsa el botón, recoge las 2 estrellas y cruza la barrera.',
      size: 5, start: { r: 4, c: 0, dir: 0 }, goal: { r: 0, c: 4 },
      walls: [[2,2],[1,3],[3,1],[0,3]], spikes: [[2,1],[2,3],[4,3]], buttons: [[4,4]], gates: [[1,4]], stars: [[0,0],[3,4]]
    }
  ];

  const THEMES = [
    { min: 1,  max: 20,  size: 5, chapter: 'Inicio (1–20)',      wallCount: [3, 5],  spikeCount: [2, 5],  starCount: [0, 2], hasGatesProb: 0.45, names: ['Sendero Seguro','Botón Azul','Esquina de Conos','Trampa Oculta','Barrera Norte','Cruce de Pinchos','Paso Lateral','Estrella Norte','Salto Seguro','Circuito Flash'] },
    { min: 21, max: 45,  size: 6, chapter: 'Pinchos (21–45)',    wallCount: [4, 7],  spikeCount: [4, 8],  starCount: [1, 2], hasGatesProb: 0.55, names: ['Zona de Pinchos','Foso Central','Barrera Doble','Desvío Seguro','Puerta Lógica','Ronda Peligrosa','Corredor Rojo','Botón Secreto','Vuelta al Cono','Pista de Acero'] },
    { min: 46, max: 75,  size: 7, chapter: 'Laberintos (46–75)', wallCount: [6, 10], spikeCount: [6, 11], starCount: [1, 3], hasGatesProb: 0.65, names: ['Laberinto Vivo','Tres Estrellas','Cruce Maestro','Muralla y Puerta','Pasadizo Largo','Trampa en Cruz','Ruta Escarpada','Espiral Segura','Botón Maestro','Vía Estrecha'] },
    { min: 76, max: 100, size: 8, chapter: 'Maestro (76–100)',   wallCount: [8, 13], spikeCount: [9, 15], starCount: [2, 3], hasGatesProb: 0.75, names: ['Mega Pista','Cámara de Pinchos','Gran Barrera','Campo de Pruebas','Ruta Suprema','Tormenta de Conos','Circuito Olímpico','Prueba Final','Código Maestro','Campeón del Tablero'] }
  ];

  function build100Levels() {
    const levels = [];
    const fingerprints = new Set();

    HAND_LEVELS.forEach((h) => {
      const dist = validateLevel(h, false);
      levels.push({ ...h, minDist: dist });
      fingerprints.add(JSON.stringify([h.size, h.start, h.goal, h.walls, h.spikes, h.buttons, h.gates, h.stars]));
    });

    const rand = mulberry32(202612159);

    for (let id = 11; id <= 100; id++) {
      const th = THEMES.find((t) => id >= t.min && id <= t.max);
      const size = th.size;
      let built = null;
      let guard = 0;

      while (!built && guard < 450) {
        guard++;
        const cornerMode = (id + guard) % 4;
        let start, goal;
        if (cornerMode === 0) {
          start = { r: size - 1, c: 0, dir: Math.floor(rand() * 2) };
          goal = { r: 0, c: size - 1 };
        } else if (cornerMode === 1) {
          start = { r: 0, c: 0, dir: rand() < 0.5 ? 1 : 2 };
          goal = { r: size - 1, c: size - 1 };
        } else if (cornerMode === 2) {
          start = { r: size - 1, c: size - 1, dir: rand() < 0.5 ? 0 : 3 };
          goal = { r: 0, c: 0 };
        } else {
          start = { r: Math.floor(size / 2), c: 0, dir: 1 };
          goal = { r: Math.floor(rand() * size), c: size - 1 };
          if (Math.abs(goal.r - start.r) < 1) goal.r = 0;
        }

        const occupied = new Set([key(start.r, start.c), key(goal.r, goal.c)]);
        const pickFree = () => {
          for (let tries = 0; tries < 40; tries++) {
            const r = Math.floor(rand() * size);
            const c = Math.floor(rand() * size);
            const k = key(r, c);
            if (!occupied.has(k)) {
              occupied.add(k);
              return [r, c];
            }
          }
          return null;
        };

        const useButtonGate = rand() < th.hasGatesProb;
        const buttons = [];
        const gates = [];
        const walls = [];
        const spikes = [];
        const stars = [];

        if (useButtonGate) {
          // Place a neat wall+gate barrier near the goal or a divider line so the button actually matters!
          const gNbs = [[-1, 0], [0, 1], [1, 0], [0, -1]]
            .map(([dr, dc]) => [goal.r + dr, goal.c + dc])
            .filter(([r, c]) => r >= 0 && r < size && c >= 0 && c < size && !occupied.has(key(r, c)));

          if (gNbs.length >= 2) {
            const gateIdx = Math.floor(rand() * gNbs.length);
            const gatePos = gNbs[gateIdx];
            occupied.add(key(gatePos[0], gatePos[1]));
            gates.push(gatePos);
            // Block the other immediate neighbor(s) around goal with cones so the gate is a real choke point
            gNbs.forEach((nb, i) => {
              if (i !== gateIdx && !occupied.has(key(nb[0], nb[1]))) {
                occupied.add(key(nb[0], nb[1]));
                walls.push(nb);
              }
            });
            const btnPos = pickFree();
            if (btnPos) buttons.push(btnPos);
          }
        }

        const numWalls = th.wallCount[0] + Math.floor(rand() * (th.wallCount[1] - th.wallCount[0] + 1));
        const numSpikes = th.spikeCount[0] + Math.floor(rand() * (th.spikeCount[1] - th.spikeCount[0] + 1));
        const numStars = th.starCount[0] + Math.floor(rand() * (th.starCount[1] - th.starCount[0] + 1));

        for (let i = walls.length; i < numWalls; i++) {
          const p = pickFree();
          if (p) walls.push(p);
        }
        for (let i = 0; i < numSpikes; i++) {
          const p = pickFree();
          if (p) spikes.push(p);
        }
        for (let i = 0; i < numStars; i++) {
          const p = pickFree();
          if (p) stars.push(p);
        }

        const candidate = {
          id,
          chapter: th.chapter,
          title: `${th.names[id % th.names.length]} #${id}`,
          desc: buttons.length
            ? `Pulsa el botón azul para abrir la barrera amarilla${stars.length ? `, recoge ${stars.length === 1 ? 'la estrella' : `las ${stars.length} estrellas`}` : ''} y esquiva los pinchos.`
            : (stars.length
                ? `Recoge ${stars.length === 1 ? 'la estrella dorada' : `las ${stars.length} estrellas`} y lleva al muñeco hasta la bandera sin pisar los pinchos.`
                : 'Planifica el camino rodeando conos y zonas de pinchos hasta alcanzar la bandera verde.'),
          size,
          start,
          goal,
          walls,
          spikes,
          buttons,
          gates,
          stars
        };

        const dist = validateLevel(candidate, false);
        const minRequired = size + (stars.length ? 2 : 0) + (buttons.length ? 2 : 0);
        if (dist >= minRequired) {
          // If it has a gate, ensure the gate is actually needed (not bypassed easily)!
          if (gates.length && validateLevel(candidate, true) > 0) {
            continue;
          }
          const fp = JSON.stringify([size, start, goal, walls, spikes, buttons, gates, stars]);
          if (!fingerprints.has(fp)) {
            fingerprints.add(fp);
            built = { ...candidate, minDist: dist };
          }
        }
      }

      if (!built) {
        const fb = {
          id,
          chapter: th.chapter,
          title: `Puerta Táctica #${id}`,
          desc: 'Pulsa el botón azul para abrir la barrera y esquiva los pinchos.',
          size,
          start: { r: size - 1, c: 0, dir: 1 },
          goal: { r: 0, c: size - 1 },
          walls: [[0, size - 2], [2, 2]],
          spikes: [[1, 2], [2, 1]],
          buttons: [[size - 1, size - 1]],
          gates: [[1, size - 1]],
          stars: [[0, 0]]
        };
        built = { ...fb, minDist: validateLevel(fb, false) };
      }

      levels.push(built);
    }

    return levels;
  }

  globalScope.ROBOT_LEVELS = build100Levels();
  globalScope.validateRobotLevel = validateLevel;
})(typeof window !== 'undefined' ? window : globalThis);
