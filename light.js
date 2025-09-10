import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';


// Global
let robot, mixer, activeAction, house, maze;
const clock = new THREE.Clock();
const actions = {};
const cameraOffset = new THREE.Vector3(); // Will be calculated based on angles


// Dark background color

// Scene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xfef6e4);
scene.fog = new THREE.FogExp2(0xfaf3d7, 0.01);

// Camera
const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.6,
    1000
);

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Trigger fullscreen on click or key
function goFullscreen() {
    const canvas = renderer.domElement;

    if (canvas.requestFullscreen) {
        canvas.requestFullscreen();
    } else if (canvas.webkitRequestFullscreen) {
        canvas.webkitRequestFullscreen();
    } else if (canvas.mozRequestFullScreen) {
        canvas.mozRequestFullScreen();
    } else if (canvas.msRequestFullscreen) {
        canvas.msRequestFullscreen();
    }
}

window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'f') {
        goFullscreen();
    }
});

// Hemisphere Light (natural ambient from sky and ground)
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1.2);
hemiLight.position.set(0, 20, 0);
scene.add(hemiLight);

// Directional light (sun-like key light)
const dirLight = new THREE.DirectionalLight(0xfff2cc, 0.8);
dirLight.position.set(10, 20, 10);
dirLight.castShadow = true;
dirLight.shadow.camera.top = 20;
dirLight.shadow.camera.bottom = -10;
dirLight.shadow.camera.left = -12;
dirLight.shadow.camera.right = 12;
dirLight.shadow.mapSize.set(2048, 2048); // higher shadow resolution
scene.add(dirLight);

// Remove or comment out this line (too strong)
/// scene.add(new THREE.DirectionalLightHelper(dirLight, 1));

// Ambient light (soft indirect bounce light)
const ambient = new THREE.AmbientLight(0x404040, 1.2);
scene.add(ambient);

// Load robot

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/v1/decoders/');

const loader = new GLTFLoader();

loader.setDRACOLoader(dracoLoader);
loader.load(
    'models/man3.glb',
    (gltf) => {
        robot = gltf.scene;
        robot.scale.set(3, 3, 3);
        robot.position.set(0, 7, -100);
        scene.add(robot);

        mixer = new THREE.AnimationMixer(robot);
        gltf.animations.forEach((clip) => {
            actions[clip.name] = mixer.clipAction(clip);
        });

        gltf.animations.forEach((clip, index) => {
            console.log(`Clip ${index}: ${clip.name}`);
        });

        activeAction = actions['Idle'];
        activeAction.play();
    },
    undefined,
    (error) => console.error('Model load error:', error)
);


// Resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Animation switching
function changeAnimation(name) {
    if (!actions[name] || activeAction === actions[name]) return;
    activeAction.fadeOut(0.2);
    activeAction = actions[name];
    activeAction.reset().fadeIn(0.2).play();
}

// Keyboard movement
let keysPressed = {};
window.addEventListener('keydown', (e) => {
    keysPressed[e.key.toLowerCase()] = true;
    if (['w', 's', 'd', 'a'].includes(e.key.toLowerCase()))
        changeAnimation('Walking');
});
window.addEventListener('keyup', (e) => {
    keysPressed[e.key.toLowerCase()] = false;
    if (
        !keysPressed['w'] &&
        !keysPressed['s'] &&
        !keysPressed['d'] &&
        !keysPressed['a']
    )
        changeAnimation('Idle');
});

// === Mouse Control for Camera Rotation ===
let yaw = 0; // horizontal rotation (left/right)
let pitch = 0.3; // vertical rotation (up/down)

renderer.domElement.addEventListener('click', () => {
    renderer.domElement.requestPointerLock();
});

let targetYaw = 0;
let targetPitch = 0.3;

document.addEventListener('mousemove', (event) => {
    if (document.pointerLockElement === renderer.domElement) {
        targetYaw -= event.movementX * 0.002;
        targetPitch -= event.movementY * 0.002;

        // Clamp pitch only (to avoid flipping camera upside down)
        targetPitch = THREE.MathUtils.clamp(
            targetPitch,
            -Math.PI / 2 + 0.1,
            Math.PI / 2 - 0.1
        );
    }
});

// Add these variables outside your animate function (at the top of your file)
let previousKeysPressed = {};
let targetRotationY = 0; // Track the target rotation for smooth turning
let currentDirection = 0; // 0=forward, 1=right, 2=backward, 3=left (in 90-degree increments)

function mouseMovement(robot) {
    // Calculate movement vector based on current direction
    const moveVector = new THREE.Vector3();
    const moveSpeed = 0.1;

    // Direction 0: facing forward (default)
    // Direction 1: facing right (after one D press)
    // Direction 2: facing backward (after two D presses)
    // Direction 3: facing left (after three D presses)

    if (keysPressed['s']) {
        switch (currentDirection) {
            case 0: moveVector.z -= 1; break; // Forward = -Z
            case 1: moveVector.x += 1; break; // Right = +X
            case 2: moveVector.z += 1; break; // Backward = +Z
            case 3: moveVector.x -= 1; break; // Left = -X
        }
    }
    if (keysPressed['w']) {
        switch (currentDirection) {
            case 0: moveVector.z += 1; break; // Backward = +Z
            case 1: moveVector.x -= 1; break; // Left = -X
            case 2: moveVector.z -= 1; break; // Forward = -Z
            case 3: moveVector.x += 1; break; // Right = +X
        }
    }

    // Move the robot if any movement vector exists
    if (moveVector.length() > 0) {
        moveVector.normalize();
        robot.position.add(moveVector.multiplyScalar(moveSpeed));
    }

    // Update previous keys state for next frame
    previousKeysPressed = { ...keysPressed };

    // Smooth mouse-driven yaw and pitch for camera
    yaw += (targetYaw - yaw) * 0.4;
    pitch += (targetPitch - pitch) * 0.4;

    // Clamp the yaw and pitch to a tight range
    const clampedYaw = THREE.MathUtils.clamp(yaw, -0.9, 0.9);
    const clampedPitch = THREE.MathUtils.clamp(pitch, 0.1, 0.4);

    // Base offset behind the robot
    const distance = 2.5;
    const height = 4;

    const offset = new THREE.Vector3(
        Math.sin(clampedYaw) * Math.cos(clampedPitch),
        Math.sin(clampedPitch),
        Math.cos(clampedYaw) * Math.cos(clampedPitch)
    ).multiplyScalar(-distance);

    offset.y += height;
    offset.z += -distance

    // Align offset with robot's current direction
    const robotDir = new THREE.Vector3();
    robot.getWorldDirection(robotDir);
    const quaternion = new THREE.Quaternion();
    quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), robotDir);
    offset.applyQuaternion(quaternion);

    // Final camera position
    const robotPos = robot.position.clone();
    const desiredCameraPos = robotPos.clone().add(offset);
    camera.position.lerp(desiredCameraPos, 0.05);

    robotPos.x += -0.7;
    robotPos.y += 2.6;

    camera.lookAt(robotPos);
}


function createRealisticGrass({
    scene, width = 100, instances = 40000, bladeWidth = 0.05, bladeHeight = 1, joints = 4, azimuth = 0.4, elevation = 0.0
}) {

    const textureLoader = new THREE.TextureLoader();

    const groundTexture = textureLoader.load("assets/ground_green.png"); // your texture file
    groundTexture.wrapS = THREE.RepeatWrapping;
    groundTexture.wrapT = THREE.RepeatWrapping;
    groundTexture.repeat.set(10, 10); // controls tiling

    // --- Ground plane (muddy soil) ---
    const groundGeometry = new THREE.PlaneGeometry(width * 2, width * 2, 1, 1);
    const groundMaterial = new THREE.MeshStandardMaterial({
        map: groundTexture,
        roughness: 1.0,   // rough, no reflections
        metalness: 0.0    // not metallic
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2; // make it flat
    ground.position.y = 7;            // base level
    ground.receiveShadow = true;
    scene.add(ground);


    // Adjust for mobile
    const mobile = (navigator.userAgent.match(/Android/i)
        || navigator.userAgent.match(/webOS/i)
        || navigator.userAgent.match(/iPhone/i)
        || navigator.userAgent.match(/BlackBerry/i)
        || navigator.userAgent.match(/Windows Phone/i)
    );
    if (mobile) {
        instances = 7000;
        width = 50;
    }

    const grassTexture = textureLoader.load('assets/blade_diffuse_red.jpg')
    const alphaMap = textureLoader.load('assets/blade_alpha.jpg');
    const noiseTexture = textureLoader.load('assets/perlinFbm.jpg');
    noiseTexture.wrapS = THREE.RepeatWrapping;
    noiseTexture.wrapT = THREE.RepeatWrapping;

    // Base geometry for a single blade
    const grassBaseGeometry = new THREE.PlaneGeometry(bladeWidth, bladeHeight, 1, joints);
    grassBaseGeometry.translate(0, bladeHeight / 2, 0);

    // Apply bend via quaternion (same as your original)
    let vertex = new THREE.Vector3();
    let quaternion0 = new THREE.Quaternion();
    let quaternion1 = new THREE.Quaternion();
    let quaternion2 = new THREE.Quaternion();

    function setQuat(axis, angle) {
        const q = new THREE.Quaternion();
        q.setFromAxisAngle(axis, angle);
        return q;
    }

    quaternion0.multiply(setQuat(new THREE.Vector3(0, 1, 0), 0.05));
    quaternion0.multiply(setQuat(new THREE.Vector3(1, 0, 0), 0.3));
    quaternion0.multiply(setQuat(new THREE.Vector3(0, 0, 1), 0.1));

    for (let v = 0; v < grassBaseGeometry.attributes.position.array.length; v += 3) {
        vertex.set(
            grassBaseGeometry.attributes.position.array[v],
            grassBaseGeometry.attributes.position.array[v + 1],
            grassBaseGeometry.attributes.position.array[v + 2]
        );
        const frac = vertex.y / bladeHeight;
        quaternion2.slerpQuaternions(new THREE.Quaternion(), quaternion0, frac);
        vertex.applyQuaternion(quaternion2);
        grassBaseGeometry.attributes.position.array[v] = vertex.x;
        grassBaseGeometry.attributes.position.array[v + 1] = vertex.y;
        grassBaseGeometry.attributes.position.array[v + 2] = vertex.z;
    }
    grassBaseGeometry.computeVertexNormals();

    // Instanced geometry
    const instancedGeometry = new THREE.InstancedBufferGeometry();
    instancedGeometry.index = grassBaseGeometry.index;
    instancedGeometry.attributes.position = grassBaseGeometry.attributes.position;
    instancedGeometry.attributes.uv = grassBaseGeometry.attributes.uv;
    instancedGeometry.attributes.normal = grassBaseGeometry.attributes.normal;

    const offsets = [], scales = [], halfRootAngles = [], indices = [];
    for (let i = 0; i < instances; i++) {
        indices.push(i / instances);
        offsets.push(Math.random() * width - width / 2, 0, Math.random() * width - width / 2);
        const angle = Math.PI - Math.random() * 2 * Math.PI;
        halfRootAngles.push(Math.sin(0.5 * angle), Math.cos(0.5 * angle));
        scales.push(i % 3 !== 0 ? 2.0 + Math.random() * 1.25 : 2.0 + Math.random());
    }

    instancedGeometry.setAttribute('offset', new THREE.InstancedBufferAttribute(new Float32Array(offsets), 3));
    instancedGeometry.setAttribute('scale', new THREE.InstancedBufferAttribute(new Float32Array(scales), 1));
    instancedGeometry.setAttribute('halfRootAngle', new THREE.InstancedBufferAttribute(new Float32Array(halfRootAngles), 2));
    instancedGeometry.setAttribute('index', new THREE.InstancedBufferAttribute(new Float32Array(indices), 1));

    // Vertex shader with noise texture for wind
    const grassVertexSource = `
      precision mediump float;
      attribute vec3 position;
      attribute vec3 normal;
      attribute vec3 offset;
      attribute vec2 halfRootAngle;
      attribute float scale;
      attribute float index;
      attribute vec2 uv;
      uniform float time;
      uniform float width;
      uniform sampler2D noiseTexture;
      uniform mat4 modelViewMatrix;
      uniform mat4 projectionMatrix;

      uniform vec2 windDirection; // e.g. (1.0, 0.0) = blowing along +X
      uniform float windStrength;
      uniform float stormFactor; // 0 = calm, 1 = storm


      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vPosition;
      varying float frc;
      varying float idx;
 
      vec3 rotateVectorByQuaternion(vec3 v, vec4 q){
        return 2.0 * cross(q.xyz, v * q.w + cross(q.xyz, v)) + v;
      }
 
      void main(){
        frc = position.y;
        vUv = uv;
        vNormal = normal;
 
        vec3 vPos = position * scale;
 
        // Random rotation around Y
        vec4 direction = vec4(0.0, halfRootAngle.x, 0.0, halfRootAngle.y);
        vPos = rotateVectorByQuaternion(vPos, direction);
        vNormal = rotateVectorByQuaternion(vNormal, direction);


 
            // === WIND LOGIC ===

        // Per-blade randomness
        float bladeRand = fract(sin(idx * 43758.5453) * 43758.5453);

        // Noise gusts
        vec2 fracPos = offset.xz / width;
        float gustNoise = texture2D(noiseTexture, fracPos + vec2(time * 0.15, time * 0.1)).r;
        float gust = (gustNoise - 0.5) * 2.0;

        // ---------- NORMAL WIND ----------
        float swayX = sin(time * 2.0 + bladeRand * 6.283) * 0.1;
        float swayZ = cos(time * 2.0 + bladeRand * 6.283) * 0.08;
        vec2 normalWind = vec2(swayX, swayZ);

        // ---------- STORM WIND ----------
        vec2 stormPush = normalize(windDirection) * windStrength * (0.5 + bladeRand);
        vec2 stormGust = windDirection * gust * windStrength * (0.5 + bladeRand * 1.5);

        float phase = time * (1.0 + bladeRand * 3.0);
        float oscillation = sin(phase) * 0.3;

        vec2 stormWind = stormPush + stormGust + vec2(oscillation * bladeRand, oscillation * (1.0 - bladeRand));

        // ---------- MIX BOTH ----------
        vec2 totalWind = mix(normalWind, stormWind, stormFactor);

        // Apply stronger at blade tips
        vec3 windPos = vPos;
        float bendFactor = pow(vPos.y, 2.0);
        windPos.x += totalWind.x * bendFactor;
        windPos.z += totalWind.y * bendFactor;

        // Small jitter upward in storm mode
        windPos.y += oscillation * bladeRand * 0.2 * stormFactor;

        vPosition = windPos + offset;

        idx = index;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(vPosition,1.0);
      }
    `;

    const grassFragmentSource = `
        precision mediump float;
        uniform sampler2D map;
        uniform sampler2D alphaMap;
        uniform vec3 cameraPosition;
        uniform vec3 sunDirection;
        uniform vec3 lightColor;
        uniform float ambientStrength;
        uniform float diffuseStrength;
        uniform float specularStrength;
        uniform float shininess;

        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vPosition;
        varying float frc;

        void main(){
            // Alpha discard
            float alpha = texture2D(alphaMap, vUv).r;
            if(alpha < 0.15) discard;

            // Base color
            vec3 texColor = texture2D(map, vUv).rgb;

            // Normalize normal
            vec3 N = normalize(vNormal);

            // Light direction
            vec3 L = normalize(sunDirection);

            // Ambient
            vec3 ambient = ambientStrength * vec3(0.1, 0.25, 0.05);

            // Diffuse
            float diff = max(dot(N, L), 0.0);
            vec3 diffuse = diffuseStrength * diff * lightColor;

            // Specular
            vec3 V = normalize(cameraPosition - vPosition);
            vec3 H = normalize(L + V);
            float spec = pow(max(dot(N, H), 0.0), shininess);
            vec3 specular = specularStrength * spec * vec3(1.0);

            // Root shadow (darken base)
            vec3 shadow = mix(vec3(0.05,0.1,0.02), texColor, frc);

            // Combine
            vec3 color = shadow + diffuse + specular + ambient;
            gl_FragColor = vec4(color, 1.0);
        }

    `;

    const grassMaterial = new THREE.RawShaderMaterial({
        uniforms: {
            time: { value: 0 },
            width: { value: width },
            noiseTexture: { value: noiseTexture },
            map: { value: grassTexture },
            alphaMap: { value: alphaMap },
            windDirection: { value: new THREE.Vector2(-1.0, 0.0) },
            windStrength: { value: 1.0 },
            stormFactor: { value: 0.5 },
            cameraPosition: { value: new THREE.Vector3() },  // update per frame
            sunDirection: { value: new THREE.Vector3(1, 1, 0).normalize() },
            lightColor: { value: new THREE.Color(1.0, 1.0, 0.95) },
            ambientStrength: { value: 0.3 },
            diffuseStrength: { value: 0.5 },
            specularStrength: { value: 0.2 },
            shininess: { value: 30.0 }
        },
        vertexShader: grassVertexSource,
        fragmentShader: grassFragmentSource,
        side: THREE.DoubleSide
    });


    const grass = new THREE.Mesh(instancedGeometry, grassMaterial);
    grass.frustumCulled = false;
    grass.position.y = 7;
    scene.add(grass);

    // Animate
    return {
        grassMesh: grass,
        update: (deltaTime) => {
            grassMaterial.uniforms.time.value += deltaTime;
        }
    };
}

const grassSystem = createRealisticGrass({
    scene: scene,
    width: 200,
    bladeWidth: 0.04,
    bladeHeight: 0.9,
    instances: 80000
});


function animate() {
    requestAnimationFrame(animate);
    // update shader time

    const delta = clock.getDelta();
    if (mixer) mixer.update(delta);

    const delta1 = 0.016; // approx 60fps
    grassSystem.update(delta1);
    grassSystem.grassMesh.material.uniforms.cameraPosition.value.copy(camera.position);

    if (robot) {
        // Check for initial key presses (key just pressed, not held)
        const justPressedD = keysPressed['d'] && !previousKeysPressed['d'];
        const justPressedA = keysPressed['a'] && !previousKeysPressed['a'];

        // Rotate 90 degrees on initial key press and update direction
        if (justPressedD) {
            targetRotationY -= Math.PI / 2; // 90 degrees right
            currentDirection = (currentDirection + 1) % 4; // 0->1->2->3->0
        }
        if (justPressedA) {
            targetRotationY += Math.PI / 2; // 90 degrees left
            currentDirection = (currentDirection + 3) % 4; // 0->3->2->1->0 (equivalent to -1 but positive)
        }

        // Smoothly rotate to target rotation
        const currentRotationY = robot.rotation.y;
        const rotationDiff = targetRotationY - currentRotationY;

        // Handle rotation wrap-around (shortest path)
        let adjustedDiff = rotationDiff;
        if (adjustedDiff > Math.PI) adjustedDiff -= 2 * Math.PI;
        if (adjustedDiff < -Math.PI) adjustedDiff += 2 * Math.PI;

        robot.rotation.y += adjustedDiff * 0.15; // 0.15 = rotation speed

        mouseMovement(robot);

    }

    renderer.render(scene, camera);
}



animate();

