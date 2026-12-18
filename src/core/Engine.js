import * as THREE from 'three';
import { GRAPHICS_PRESETS } from '../data/settings.js';

/**
 * Three.js WebGLRenderer, Scene ve Camera kurulumunu yöneten motor katmanı.
 */
export class Engine {
  constructor(canvas, settings) {
    this.canvas = canvas;
    this.settings = settings;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      58,
      window.innerWidth / Math.max(window.innerHeight, 1),
      0.15,
      360
    );

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.applyGraphicsSettings(settings);

    this._onResize = this.handleResize.bind(this);
    window.addEventListener('resize', this._onResize);
    this.handleResize();
  }

  applyGraphicsSettings(settings) {
    this.settings = settings;
    const preset = GRAPHICS_PRESETS[settings.graphicsQuality] || GRAPHICS_PRESETS.medium;
    const dpr = Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap);

    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = Boolean(settings.shadows && preset.shadowsEnabled);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  handleResize() {
    const width = window.innerWidth;
    const height = Math.max(window.innerHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }
}
