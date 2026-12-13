(() => {
  const root = document.querySelector('#game');
  const scoreEl = document.querySelector('#score');
  const timerEl = document.querySelector('#timer');
  const overlay = document.querySelector('#overlay');
  const startButton = document.querySelector('#start');
  const soundButton = document.querySelector('#sound-toggle');
  const keys = new Set();
  const platforms = [];
  const crystals = [];
  const clock = new THREE.Clock();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#9bcdeb');
  scene.fog = new THREE.Fog('#b9dfec', 36, 105);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  root.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 150);
  camera.position.set(0, 7, 12);
  scene.add(new THREE.HemisphereLight('#e8f8ff', '#58637e', 0.5));
  const sun = new THREE.DirectionalLight('#fff0d1', 0.85);
  sun.position.set(-10, 18, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -34;
  sun.shadow.camera.right = 34;
  sun.shadow.camera.top = 30;
  sun.shadow.camera.bottom = -35;
  sun.shadow.bias = -0.0004;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);

  const material = (color, roughness = 0.82, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const grassSide = material('#28747b');
  const rockMaterial = material('#3d5274', 0.95);
  const tuftMaterials = ['#21866e', '#2ba782', '#3dbb92'].map(color => material(color));
  const playerMaterial = material('#f4a647', 0.54);
  const scarfMaterial = material('#de5874', 0.62);
  const crystalMaterial = new THREE.MeshStandardMaterial({
    color: '#bafff4', emissive: '#26d8c8', emissiveIntensity: 1.15, roughness: 0.2, metalness: 0.16
  });

  function addPlatform(x, z, y, width, depth, color) {
    const topMaterial = material(color, 0.88);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.72, depth), grassSide);
    slab.position.set(x, y - 0.36, z);
    slab.castShadow = true;
    slab.receiveShadow = true;
    scene.add(slab);

    const top = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.12, depth + 0.12), topMaterial);
    top.position.set(x, y - 0.06, z);
    top.castShadow = true;
    top.receiveShadow = true;
    scene.add(top);

    const underside = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(width, depth) * 0.47, 2.8, 6),
      rockMaterial
    );
    underside.rotation.x = Math.PI;
    underside.position.set(x + Math.sin(x + z) * 0.25, y - 1.7, z);
    underside.castShadow = true;
    scene.add(underside);

    for (let i = 0; i < 5; i++) {
      const seed = Math.abs(Math.sin((x + 12.7) * (i + 1) * 29 + z * 0.71));
      const tuft = new THREE.Mesh(
        new THREE.ConeGeometry(0.17 + seed * 0.08, 0.42 + seed * 0.38, 5),
        tuftMaterials[i % tuftMaterials.length]
      );
      tuft.position.set(x + (seed - 0.5) * width * 0.78, y + 0.2, z + (Math.cos(seed * 15 + i) * 0.32) * depth);
      tuft.rotation.z = (seed - 0.5) * 0.55;
      tuft.castShadow = true;
      scene.add(tuft);
    }

    const platform = { x, z, y, width, depth };
    platforms.push(platform);
    return platform;
  }

  addPlatform(0, 0, 0, 8, 8, '#48c393');
  addPlatform(0, -8, 0.7, 7.2, 6, '#56cb9f');
  addPlatform(3, -14.2, 1.45, 7.2, 6, '#68d2a9');
  addPlatform(6, -20.4, 2.2, 7.2, 6, '#46bd90');
  addPlatform(3, -26.6, 2.95, 7.2, 6, '#68d2a9');
  addPlatform(0, -32.8, 3.7, 7.2, 6, '#56cb9f');
  addPlatform(-3, -39, 4.45, 7.2, 6, '#61cea0');
  addPlatform(-1.5, -45.4, 5.15, 8.5, 7.5, '#79d8ad');

  function addCrystal(x, y, z) {
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), crystalMaterial);
    mesh.position.set(x, y + 1.05, z);
    mesh.castShadow = true;
    scene.add(mesh);
    crystals.push({ mesh, collected: false, baseY: mesh.position.y });
  }
  addCrystal(0, 0.7, -8);
  addCrystal(3, 1.45, -14.2);
  addCrystal(6, 2.2, -20.4);
  addCrystal(3, 2.95, -26.6);
  addCrystal(-1.5, 5.15, -45.4);

  const goal = new THREE.Group();
  const goalBase = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.22, 8), material('#ffc96c', 0.42, 0.12));
  goalBase.position.y = 0.12;
  goalBase.castShadow = true;
  goal.add(goalBase);
  const goalRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.02, 0.14, 14, 48),
    new THREE.MeshStandardMaterial({ color: '#ffdf86', emissive: '#ff9e47', emissiveIntensity: 0.85, roughness: 0.28 })
  );
  goalRing.position.y = 1.4;
  goal.add(goalRing);
  goal.position.set(-1.5, 5.15, -45.4);
  scene.add(goal);

  const cloudMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.76 });
  const clouds = [];
  for (let i = 0; i < 22; i++) {
    const group = new THREE.Group();
    for (let puff = 0; puff < 4; puff++) {
      const cloud = new THREE.Mesh(
        new THREE.SphereGeometry(0.9 + (puff % 2) * 0.28, 12, 10),
        cloudMaterial
      );
      cloud.position.set(puff * 0.82 - 1.2, (puff % 2) * 0.23, 0);
      cloud.scale.y = 0.68;
      group.add(cloud);
    }
    group.position.set(Math.sin(i * 8.3) * 22, -1.7 + (i % 4) * 1.25, -i * 4.7 + 7);
    group.scale.setScalar(1.2 + (i % 3) * 0.25);
    scene.add(group);
    clouds.push(group);
  }

  const starPositions = [];
  for (let i = 0; i < 190; i++) {
    starPositions.push((Math.random() - 0.5) * 100, Math.random() * 38 + 2, -Math.random() * 110);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  scene.add(new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: '#fff8de', size: 0.09, transparent: true, opacity: 0.7 })));

  const player = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.02, 0.7), playerMaterial);
  body.position.y = 0.64;
  body.castShadow = true;
  player.add(body);
  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.17, 0.77), scarfMaterial);
  scarf.position.y = 0.92;
  scarf.castShadow = true;
  player.add(scarf);
  const darkMaterial = material('#423653', 0.46);
  for (const x of [-0.18, 0.18]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), darkMaterial);
    eye.position.set(x, 0.72, 0.36);
    player.add(eye);
  }
  const armMaterial = material('#f4a45f', 0.6);
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.48, 0.24), armMaterial);
    arm.position.set(side * 0.5, 0.58, 0);
    arm.castShadow = true;
    player.add(arm);
    arms.push(arm);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.34), darkMaterial);
    shoe.position.set(side * 0.21, 0.09, 0.02);
    shoe.castShadow = true;
    player.add(shoe);
  }
  scene.add(player);

  const state = {
    running: false,
    grounded: true,
    velocity: new THREE.Vector3(),
    verticalSpeed: 0,
    jumpBuffer: 0,
    jumpHold: 0,
    coyoteTime: 0.14,
    score: 0,
    startTime: 0,
    lastSafe: new THREE.Vector3(0, 0.001, 0)
  };
  const cameraTarget = new THREE.Vector3();
  const cameraPositionTarget = new THREE.Vector3();
  const cameraOffset = new THREE.Vector3(0, 6.4, 11.4);
  const worldUp = new THREE.Vector3(0, 1, 0);
  const movement = new THREE.Vector3();
  let audioContext = null;
  let soundEnabled = true;

  function enableAudio() {
    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioContext = new AudioContextClass();
    }
    if (audioContext?.state === 'suspended') audioContext.resume();
  }
  function tone(frequency, duration = 0.18, wave = 'sine', volume = 0.055, delay = 0, endFrequency = frequency) {
    if (!soundEnabled || !audioContext) return;
    const start = audioContext.currentTime + delay;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }
  function updateSoundButton() {
    soundButton.setAttribute('aria-pressed', String(!soundEnabled));
    soundButton.setAttribute('aria-label', soundEnabled ? 'Silenciar sonido' : 'Activar sonido');
    soundButton.title = soundEnabled ? 'Sonido activado' : 'Sonido silenciado';
    soundButton.innerHTML = soundEnabled
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18 5.5a9 9 0 0 1 0 13"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 5 6m0-6-5 6"/></svg>';
  }
  soundButton.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    if (soundEnabled) enableAudio();
    updateSoundButton();
  });

  function setPlayer(position) {
    player.position.copy(position);
    state.velocity.set(0, 0, 0);
    state.verticalSpeed = 0;
    state.grounded = true;
    state.coyoteTime = 0.14;
  }
  function startGame() {
    enableAudio();
    state.running = true;
    state.score = 0;
    state.startTime = performance.now();
    state.lastSafe.set(0, 0.001, 0);
    state.jumpBuffer = 0;
    crystals.forEach(crystal => {
      crystal.collected = false;
      crystal.mesh.visible = true;
    });
    scoreEl.textContent = `0 / ${crystals.length}`;
    timerEl.textContent = '00:00';
    setPlayer(state.lastSafe);
    camera.position.copy(player.position).add(cameraOffset);
    overlay.classList.add('hidden');
  }
  function finishGame() {
    state.running = false;
    [523, 659, 784, 1047].forEach((frequency, index) => tone(frequency, 0.48, 'triangle', 0.065, index * 0.12));
    document.querySelector('#eyebrow').textContent = '¡Aventura completada!';
    document.querySelector('#title').innerHTML = '¡Lo<br>lograste!';
    document.querySelector('#message').textContent =
      `Reuniste los ${state.score} cristales en ${timerEl.textContent}. ¡El cielo es tuyo!`;
    startButton.textContent = 'Jugar de nuevo';
    overlay.classList.remove('hidden');
  }
  function requestJump() {
    if (!state.running) return;
    state.jumpBuffer = 0.16;
  }
  function keyDown(event) {
    const key = event.code === 'Space' ? 'Space' : event.key.toLowerCase();
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code) || ['w', 'a', 's', 'd'].includes(key)) {
      event.preventDefault();
    }
    keys.add(key);
    if (key === 'Space' && !event.repeat) requestJump();
  }
  function keyUp(event) {
    keys.delete(event.code === 'Space' ? 'Space' : event.key.toLowerCase());
  }
  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);

  document.querySelectorAll('[data-key]').forEach(button => {
    const key = button.dataset.key;
    const storedKey = key === 'Space' ? 'Space' : key.toLowerCase();
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      keys.add(storedKey);
      if (key === 'Space') requestJump();
    });
    const release = event => {
      event.preventDefault();
      keys.delete(storedKey);
    };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  });
  startButton.addEventListener('click', startGame);
  updateSoundButton();

  function update(delta, now) {
    crystals.forEach(crystal => {
      if (crystal.collected) return;
      crystal.mesh.rotation.y += delta * 1.45;
      crystal.mesh.position.y = crystal.baseY + Math.sin(now * 0.002 + crystal.baseY) * 0.16;
      if (crystal.mesh.position.distanceTo(player.position.clone().add(new THREE.Vector3(0, 0.55, 0))) < 2.2) {
        crystal.collected = true;
        crystal.mesh.visible = false;
        state.score++;
        scoreEl.textContent = `${state.score} / ${crystals.length}`;
        tone(587, 0.22, 'sine', 0.07);
        tone(784, 0.24, 'triangle', 0.06, 0.08);
        tone(1175, 0.32, 'sine', 0.05, 0.16);
        if (navigator.vibrate) navigator.vibrate([12, 24, 18]);
      }
    });

    clouds.forEach((cloud, index) => {
      cloud.position.x += Math.sin(now * 0.00012 + index) * delta * 0.08;
    });
    goalRing.rotation.z = Math.sin(now * 0.0015) * 0.12;
    goalRing.rotation.y += delta * 0.42;

    if (state.running) {
      const x = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      const z = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
      movement.set(x, 0, z);
      if (movement.lengthSq() > 1) movement.normalize();

      const maxSpeed = state.grounded ? 6.5 : 6.1;
      const acceleration = state.grounded ? 20 : 12;
      const targetX = movement.x * maxSpeed;
      const targetZ = movement.z * maxSpeed;
      const blend = 1 - Math.exp(-acceleration * delta);
      state.velocity.x += (targetX - state.velocity.x) * blend;
      state.velocity.z += (targetZ - state.velocity.z) * blend;

      if (movement.lengthSq() > 0) {
        player.rotation.y = Math.atan2(movement.x, movement.z);
        arms[0].rotation.x = Math.sin(now * 0.015) * 0.28;
        arms[1].rotation.x = -arms[0].rotation.x;
      } else {
        arms[0].rotation.x *= 0.86;
        arms[1].rotation.x *= 0.86;
      }

      player.position.x += state.velocity.x * delta;
      player.position.z += state.velocity.z * delta;
      const previousY = player.position.y;
      state.jumpBuffer = Math.max(0, state.jumpBuffer - delta);
      if (state.grounded) state.coyoteTime = 0.14;
      else state.coyoteTime = Math.max(0, state.coyoteTime - delta);

      if (state.jumpBuffer > 0 && state.coyoteTime > 0) {
        state.verticalSpeed = 9.6;
        state.jumpHold = 0.2;
        state.grounded = false;
        state.coyoteTime = 0;
        state.jumpBuffer = 0;
        tone(260, 0.2, 'triangle', 0.045, 0, 520);
        if (navigator.vibrate) navigator.vibrate(12);
      }

      const holdingJump = keys.has('Space') && state.jumpHold > 0 && state.verticalSpeed > 0;
      state.verticalSpeed -= (holdingJump ? 12 : 20.5) * delta;
      state.jumpHold = Math.max(0, state.jumpHold - delta);
      player.position.y += state.verticalSpeed * delta;
      const wasGrounded = state.grounded;
      state.grounded = false;
      for (const platform of platforms) {
        const within = Math.abs(player.position.x - platform.x) < platform.width / 2 + 0.28 &&
          Math.abs(player.position.z - platform.z) < platform.depth / 2 + 0.28;
        if (within && state.verticalSpeed <= 0 && previousY >= platform.y - 0.02 && player.position.y <= platform.y) {
          player.position.y = platform.y;
          state.verticalSpeed = 0;
          state.grounded = true;
          state.lastSafe.set(player.position.x, platform.y + 0.001, player.position.z);
        }
      }
      if (state.grounded && !wasGrounded) tone(150, 0.12, 'sine', 0.035, 0, 100);
      if (player.position.y < -8) {
        tone(320, 0.5, 'triangle', 0.06, 0, 95);
        setPlayer(state.lastSafe);
      }
      if (Math.hypot(player.position.x - goal.position.x, player.position.y - goal.position.y, player.position.z - goal.position.z) < 1.8 &&
          state.score === crystals.length) finishGame();
      const seconds = Math.floor((now - state.startTime) / 1000);
      timerEl.textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    }

    const lookAhead = state.velocity.z < -0.5 ? -2.6 : -1.2;
    cameraTarget.set(player.position.x * 0.78, player.position.y + 0.42, player.position.z + lookAhead);
    cameraPositionTarget.copy(player.position).add(cameraOffset);
    camera.position.lerp(cameraPositionTarget, 1 - Math.exp(-delta * 3.6));
    camera.lookAt(cameraTarget);
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.045);
    const now = performance.now();
    update(delta, now);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
})();
