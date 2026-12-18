import * as THREE from 'three';
import { GRAPHICS_PRESETS } from '../data/settings.js';
import { clamp, lerp, smoothstep } from '../utils/math.js';

/**
 * Gökyüzü kubbesi, güneş/ay ışığı, dinamik gölgeler, sis, gündüz/gece döngüsü,
 * yağmur parçacıkları ve meşale/kamp ateşi titreme efektlerini yönetir.
 */
export class Atmosphere {
  constructor(scene, settings) {
    this.scene = scene;
    this.settings = settings;
    this.fireLights = []; // { light, baseIntensity, phase, flameMesh }

    this._createSkyDome();
    this._createLights();
    this._createFog();
    this._createRain();
    this.applySettings(settings);
  }

  _createSkyDome() {
    const geo = new THREE.SphereGeometry(260, 28, 18);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: true,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x2d445d) },
        uHorizonColor: { value: new THREE.Color(0x6c6560) },
        uSunDir: { value: new THREE.Vector3(0.4, 0.5, 0.6).normalize() },
        uSunColor: { value: new THREE.Color(0xffb570) },
        uSunStrength: { value: 0.65 }
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunStrength;
        varying vec3 vWorldDir;

        void main() {
          float h = clamp(vWorldDir.y, 0.0, 1.0);
          vec3 sky = mix(uHorizonColor, uTopColor, pow(h, 0.55));

          float sunDot = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
          float halo = pow(sunDot, 12.0) * 0.42 * uSunStrength;
          float disc = smoothstep(0.9965, 0.9992, sunDot) * 1.3 * uSunStrength;
          sky += uSunColor * (halo + disc);

          gl_FragColor = vec4(sky, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });

    this.skyDome = new THREE.Mesh(geo, mat);
    this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);
    this._createNightSkyObjects();
  }

  _createNightSkyObjects() {
    // Başlangıç kamerası -Z yönüne baktığından ayı bu yarımkürede tut.
    this.moonDirection = new THREE.Vector3(-0.22, 0.38, -0.9).normalize();
    const moonCanvas = document.createElement('canvas');
    moonCanvas.width = 256;
    moonCanvas.height = 256;
    const moonCtx = moonCanvas.getContext('2d');
    const moonGradient = moonCtx.createRadialGradient(96, 86, 8, 128, 128, 118);
    moonGradient.addColorStop(0, '#ffffff');
    moonGradient.addColorStop(0.72, '#edf2ff');
    moonGradient.addColorStop(1, '#b8c7e2');
    moonCtx.fillStyle = moonGradient;
    moonCtx.beginPath();
    moonCtx.arc(128, 128, 118, 0, Math.PI * 2);
    moonCtx.fill();
    moonCtx.fillStyle = 'rgba(92, 111, 148, 0.15)';
    for (const crater of [[82, 72, 17], [160, 93, 12], [126, 151, 23], [75, 174, 10], [178, 177, 16], [113, 211, 8]]) {
      moonCtx.beginPath();
      moonCtx.arc(crater[0], crater[1], crater[2], 0, Math.PI * 2);
      moonCtx.fill();
    }
    const moonTexture = new THREE.CanvasTexture(moonCanvas);
    moonTexture.colorSpace = THREE.SRGBColorSpace;
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({
      map: moonTexture,
      color: 0xe3edff,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      toneMapped: false
    }));
    this.moon.scale.set(18, 18, 1);
    this.moon.renderOrder = 2;
    this.skyDome.add(this.moon);

    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 128;
    haloCanvas.height = 128;
    const ctx = haloCanvas.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 7, 64, 64, 62);
    gradient.addColorStop(0, 'rgba(190, 214, 255, 0.42)');
    gradient.addColorStop(0.26, 'rgba(162, 190, 244, 0.20)');
    gradient.addColorStop(1, 'rgba(130, 166, 230, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const haloTexture = new THREE.CanvasTexture(haloCanvas);
    haloTexture.colorSpace = THREE.SRGBColorSpace;
    this.moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: haloTexture,
      color: 0xd8e8ff,
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    }));
    this.moonHalo.scale.set(34, 34, 1);
    this.skyDome.add(this.moonHalo);

    const count = 360;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const azimuth = Math.random() * Math.PI * 2;
      const elevation = 0.12 + Math.random() * 0.86;
      const radius = 218 + Math.random() * 8;
      const horizontal = Math.sqrt(1 - elevation * elevation);
      positions[i * 3] = Math.cos(azimuth) * horizontal * radius;
      positions[i * 3 + 1] = elevation * radius;
      positions[i * 3 + 2] = Math.sin(azimuth) * horizontal * radius;
      phases[i] = Math.random() * Math.PI * 2;
      sizes[i] = 0.7 + Math.random() * 1.4;
    }
    const starsGeometry = new THREE.BufferGeometry();
    starsGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starsGeometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    starsGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    const starsMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
      vertexShader: `
        attribute float aPhase;
        attribute float aSize;
        uniform float uTime;
        varying float vTwinkle;
        void main() {
          vTwinkle = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * 1.35 + aPhase));
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * (0.8 + vTwinkle) * (270.0 / max(1.0, -mvPosition.z)), 1.0, 3.2);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying float vTwinkle;
        void main() {
          float radius = length(gl_PointCoord - vec2(0.5));
          if (radius > 0.5) discard;
          float glow = 1.0 - smoothstep(0.08, 0.5, radius);
          gl_FragColor = vec4(vec3(0.70, 0.82, 1.0), glow * vTwinkle * uOpacity);
        }
      `
    });
    this.stars = new THREE.Points(starsGeometry, starsMaterial);
    this.stars.frustumCulled = false;
    this.skyDome.add(this.stars);
  }

  _createLights() {
    this.hemiLight = new THREE.HemisphereLight(0x8899b0, 0x2f2b25, 0.72);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0x3a3d46, 0.35);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xffdfb0, 1.85);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.035;

    const d = 52;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 175;

    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Karakter seçme ekranında kahramanı önden aydınlatan dolgu ışığı
    this.heroKeyLight = new THREE.PointLight(0xffdcb0, 0, 10, 1.4);
    this.scene.add(this.heroKeyLight);
    this.heroRimLight = new THREE.PointLight(0x88a8d8, 0, 10, 1.4);
    this.scene.add(this.heroRimLight);
  }

  setCharacterPreviewLight(active, playerPos = null) {
    if (!active || !playerPos) {
      this.heroKeyLight.intensity = 0;
      this.heroRimLight.intensity = 0;
      return;
    }
    this.heroKeyLight.position.set(playerPos.x - 1.4, playerPos.y + 2.1, playerPos.z - 2.3);
    this.heroKeyLight.intensity = 9.5;
    this.heroRimLight.position.set(playerPos.x + 1.6, playerPos.y + 2.2, playerPos.z + 1.8);
    this.heroRimLight.intensity = 5.5;
  }

  _createFog() {
    this.fog = new THREE.FogExp2(0x52555e, 0.0095);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x52555e);
  }

  _createRain() {
    this.maxRainCount = 1800;
    this.rainSpan = 48;
    this.rainHeight = 26;

    const positions = new Float32Array(this.maxRainCount * 3);
    for (let i = 0; i < this.maxRainCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * this.rainSpan;
      positions[i * 3 + 1] = Math.random() * this.rainHeight;
      positions[i * 3 + 2] = (Math.random() - 0.5) * this.rainSpan;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const rainTex = this._createRainStreakTexture();
    const mat = new THREE.PointsMaterial({
      color: 0xc2d0e2,
      map: rainTex,
      size: 0.44,
      transparent: true,
      opacity: 0.58,
      depthWrite: false
    });

    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPoints.frustumCulled = false;
    this.scene.add(this.rainPoints);
  }

  _createRainStreakTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, 'rgba(220, 232, 248, 0)');
    grad.addColorStop(0.35, 'rgba(220, 232, 248, 0.85)');
    grad.addColorStop(0.75, 'rgba(220, 232, 248, 0.95)');
    grad.addColorStop(1, 'rgba(220, 232, 248, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(6, 4, 4, 56);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  registerFireLight(light, baseIntensity, flameMesh = null) {
    this.fireLights.push({
      light,
      baseIntensity,
      flameMesh,
      phase: Math.random() * Math.PI * 2
    });
  }

  applySettings(settings) {
    this.settings = settings;
    const preset = GRAPHICS_PRESETS[settings.graphicsQuality] || GRAPHICS_PRESETS.medium;
    const shadowSize = preset.shadowMapSize;

    if (this.sunLight.shadow.mapSize.width !== shadowSize) {
      this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }

    this.sunLight.castShadow = Boolean(settings.shadows && preset.shadowsEnabled);
    this.rainPoints.visible = Boolean(settings.rainEnabled);
    this.rainPoints.geometry.setDrawRange(0, Math.min(preset.rainCount, this.maxRainCount));
  }

  update(dt, elapsed, timeOfDay, focusPosition) {
    // Gökyüzü ve yağmur oyuncuyu takip etsin
    this.skyDome.position.copy(focusPosition);

    // Güneş/Ay yörünge açısı (0.25 doğuş, 0.50 tepe, 0.75 batış)
    const angle = (timeOfDay - 0.25) * Math.PI * 2;
    const sunY = Math.sin(angle);
    const sunX = Math.cos(angle) * 0.85;
    const sunZ = 0.42;

    const isDay = sunY > -0.08;
    const dayWeight = smoothstep(-0.15, 0.28, sunY);
    const duskWeight = Math.exp(-Math.pow(sunY * 4.2, 2)); // şafak & alacakaranlık sıcaklığı

    const sunDirection = new THREE.Vector3(sunX, Math.max(0.18, sunY), sunZ).normalize();
    const lightDir = sunDirection.lerp(this.moonDirection, 1 - dayWeight).normalize();

    // Gölge titremesini (shadow swimming) önlemek için hedefi 2m ızgaraya oturt
    const snapX = Math.round(focusPosition.x * 0.5) * 2;
    const snapZ = Math.round(focusPosition.z * 0.5) * 2;
    this.sunLight.target.position.set(snapX, focusPosition.y, snapZ);
    this.sunLight.position
      .copy(this.sunLight.target.position)
      .addScaledVector(lightDir, 76);

    // Renk paleti geçişleri (karanlık orta çağ atmosferi + yağmurlu kasvet dengesi)
    const rainDarken = this.settings.rainEnabled ? 0.78 : 1.0;

    const nightTop = new THREE.Color(0x121c35);
    const dayTop = new THREE.Color(0x3a5472);
    const duskTop = new THREE.Color(0x4a3442);

    const nightHoriz = new THREE.Color(0x25334b);
    const dayHoriz = new THREE.Color(0x747e8c);
    const duskHoriz = new THREE.Color(0x945846);

    const topCol = nightTop.clone().lerp(dayTop, dayWeight).lerp(duskTop, duskWeight * 0.65);
    const horizCol = nightHoriz
      .clone()
      .lerp(dayHoriz, dayWeight)
      .lerp(duskHoriz, duskWeight * 0.72);

    if (this.settings.rainEnabled) {
      topCol.multiplyScalar(0.88);
      horizCol.lerp(new THREE.Color(0x3a4048), 0.45);
    }

    const skyUniforms = this.skyDome.material.uniforms;
    skyUniforms.uTopColor.value.copy(topCol);
    skyUniforms.uHorizonColor.value.copy(horizCol);
    skyUniforms.uSunDir.value.copy(lightDir);
    skyUniforms.uSunColor.value
      .setHex(0xffb06b)
      .lerp(new THREE.Color(0x9cb4d9), 1 - dayWeight);
    skyUniforms.uSunStrength.value = this.settings.rainEnabled ? 0.28 : lerp(0.35, 0.9, dayWeight);

    const nightVisibility = 1 - smoothstep(0.02, 0.34, dayWeight);
    const skyVisibility = this.settings.rainEnabled ? nightVisibility * 0.62 : nightVisibility;
    this.moon.position.copy(lightDir).multiplyScalar(211);
    this.moonHalo.position.copy(this.moon.position);
    this.moon.visible = nightVisibility > 0.02;
    this.moon.material.opacity = skyVisibility * 0.94;
    this.moonHalo.material.opacity = skyVisibility * 0.48;
    this.stars.material.uniforms.uOpacity.value = skyVisibility;
    this.stars.material.uniforms.uTime.value = elapsed;

    // Sis rengi ve yoğunluğu
    this.fog.color.copy(horizCol);
    this.scene.background.copy(horizCol);
    this.fog.density = this.settings.rainEnabled
      ? lerp(0.012, 0.0105, dayWeight)
      : lerp(0.009, 0.0082, dayWeight);

    // Işık şiddetleri (geceleri karanlık ama oynanabilir gümüş ay ışığı)
    const sunColor = new THREE.Color(0x91addc)
      .lerp(new THREE.Color(0xfff0d4), dayWeight)
      .lerp(new THREE.Color(0xff9452), duskWeight * 0.68);
    this.sunLight.color.copy(sunColor);
    this.sunLight.intensity = lerp(0.74, 2.05, dayWeight) * rainDarken;

    this.hemiLight.color.copy(topCol).lerp(new THREE.Color(0x9fb0c4), 0.35);
    this.hemiLight.groundColor.setHex(0x343b4d);
    this.hemiLight.intensity = lerp(1.18, 0.82, dayWeight);
    this.ambientLight.color.setHex(0x64799e);
    this.ambientLight.intensity = lerp(0.82, 0.42, dayWeight);

    // Yağmur güncelleme
    if (this.rainPoints.visible) {
      this.rainPoints.position.set(focusPosition.x, focusPosition.y, focusPosition.z);
      const posAttr = this.rainPoints.geometry.attributes.position;
      const arr = posAttr.array;
      const preset = GRAPHICS_PRESETS[this.settings.graphicsQuality] || GRAPHICS_PRESETS.medium;
      const count = Math.min(preset.rainCount, this.maxRainCount);
      const fallSpeed = 24 * dt;
      const windX = 2.6 * dt;

      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        arr[idx] -= windX;
        arr[idx + 1] -= fallSpeed;

        if (arr[idx + 1] < -2) {
          arr[idx] = (Math.random() - 0.5) * this.rainSpan;
          arr[idx + 1] = this.rainHeight - Math.random() * 2;
          arr[idx + 2] = (Math.random() - 0.5) * this.rainSpan;
        }
      }
      posAttr.needsUpdate = true;
    }

    // Meşale & kamp ateşi titreşimi (geceleri daha parlak)
    const nightBoost = lerp(1.35, 0.85, dayWeight);
    for (let i = 0; i < this.fireLights.length; i++) {
      const f = this.fireLights[i];
      const flicker =
        0.86 +
        Math.sin(elapsed * 9.5 + f.phase) * 0.09 +
        Math.sin(elapsed * 17.3 + f.phase * 1.7) * 0.06;
      f.light.intensity = f.baseIntensity * flicker * nightBoost;
      if (f.flameMesh) {
        const s = clamp(0.88 + (flicker - 0.86) * 2.2, 0.75, 1.25);
        f.flameMesh.scale.set(1, s, 1);
      }
    }
  }
}
