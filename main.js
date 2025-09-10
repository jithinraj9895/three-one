import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

// Scene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xfffdd0); // cream background

// Ground
const groundGeometry = new THREE.PlaneGeometry(500, 500);
const groundMaterial = new THREE.MeshPhongMaterial({ color: 0x90ee90 }); // light green
const ground = new THREE.Mesh(groundGeometry, groundMaterial);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Camera
const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
);

// Lights
const light = new THREE.DirectionalLight(0xffffff, 2);
light.position.set(10, 20, 10);
scene.add(light);
scene.add(new THREE.AmbientLight(0xffffff, 0.5));

// Model reference
let model, mixer;
const loader = new GLTFLoader();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
loader.setDRACOLoader(dracoLoader);

loader.load(
    './models/man.glb',
    (gltf) => {
        model = gltf.scene;
        scene.add(model);

        // Put player at origin
        model.position.set(0, 0, 0);

        // Place camera behind and above the model
        camera.position.set(0, 0, 0);
        camera.lookAt(model.position);

        mixer = new THREE.AnimationMixer(model);

        // Just pick the walking clip (check index or name)
        const walkAction = mixer.clipAction(gltf.animations[0]); // or [1] if walk is second
        walkAction.play();
    },
    undefined,
    (error) => {
        console.error('Error loading model', error);
    }
);

// Key state
const keys = { w: false };
window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'w') keys.w = true;
});
window.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() === 'w') keys.w = false;
});

const clock = new THREE.Clock();
// Animate
function animate() {
    requestAnimationFrame(animate);

    if (model) {
        if (keys.w) {
            // Move model forward along local Z
            model.translateZ(0.2);
        }

        const delta = clock.getDelta();
        if (mixer) mixer.update(delta);


        // Offset for camera behind the player
        const offset = new THREE.Vector3(0, 1.6, -1.6);

        // Instead of looking at model.position (feet),
        // look at a point a little higher (chest/head)
        const target = model.position.clone();
        // adjust to taste
        target.x += -0.7;
        target.y += 1.6;
        const camPos = model.position.clone().add(offset);
        camera.position.lerp(camPos, 0.2);
        camera.lookAt(target);

    }

    renderer.render(scene, camera);
}
animate();

// Resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
