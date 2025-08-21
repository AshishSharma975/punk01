import './style.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RGBShiftShader } from 'three/examples/jsm/shaders/RGBShiftShader.js';
import gsap from 'gsap';



// --- Scene setup ---
const canvas = document.querySelector('#canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.outputEncoding = THREE.sRGBEncoding;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.z = 13;

// Basic light so the model is visible even before envmap loads
const hemi = new THREE.HemisphereLight(0xffffff, 0x222233, 0.6);
scene.add(hemi);
const dir = new THREE.DirectionalLight(0xffffff, 0.6);
dir.position.set(3, 5, 5);
scene.add(dir);

// --- Environment HDR (for nice PBR reflections) ---
const pmrem = new THREE.PMREMGenerator(renderer);
pmrem.compileEquirectangularShader();

new RGBELoader()
  .load(
    'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/pond_bridge_night_1k.hdr',
    (hdr) => {
      const envMap = pmrem.fromEquirectangular(hdr).texture;
      scene.environment = envMap;       // keep canvas transparent: no scene.background
      hdr.dispose();
      pmrem.dispose();
    }
  );

let model;


const loader = new GLTFLoader();
loader.load(
  '/DamagedHelmet.gltf',
  (gltf) => {
    model = gltf.scene;
  
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3()).length();
    const center = box.getCenter(new THREE.Vector3());
    model.position.sub(center);          // center it at origin
    const scale = 2.0 / size;            // scale to fit
    model.scale.setScalar(scale * 5);    // tweak to taste
    scene.add(model);
  },
  undefined,
  (err) => console.error('GLTF load error:', err)
);

// --- Postprocessing ---
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const rgbShiftPass = new ShaderPass(RGBShiftShader);
rgbShiftPass.uniforms['amount'].value = 0.003; // adjust effect strength
composer.addPass(rgbShiftPass);

// Mouse rotate the model
window.addEventListener('mousemove', (e) => {
  if (!model) return;
  const rotX = (e.clientY / window.innerHeight - 0.5) * Math.PI * 0.25;
  const rotY = (e.clientX / window.innerWidth  - 0.5) * Math.PI * 0.25;
  gsap.to(model.rotation, { x: rotX, y: rotY, duration: 0.6, ease: 'power2.out' });
});

// --- Animate loop ---
function animate() {
  requestAnimationFrame(animate);
  composer.render();
}
animate();

// --- Resize handling ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
