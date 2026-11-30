import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

// --- 1. REFERENCIAS A ELEMENTOS DEL DOM ---
const canvas3D = document.getElementById('canvas-3d');
const hudPanel = document.getElementById('hud-panel');
const hudRestoreHint = document.getElementById('hud-restore-hint');
const statusFace = document.getElementById('status-face');
const statusPose = document.getElementById('status-pose');
const statusHands = document.getElementById('status-hands');
const modelNameTag = document.getElementById('model-name-tag');
const pipContainer = document.getElementById('pip-container');
const videoElem = document.getElementById('webcam-video');
const guideCanvas = document.getElementById('guide-canvas');
const guideCtx = guideCanvas.getContext('2d');
const inputVrmFile = document.getElementById('input-vrm-file');
const dropOverlay = document.getElementById('drop-overlay');

// --- 2. CONFIGURACIÓN DE ESCENA, CÁMARA Y RENDERIZADOR ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1e2230);
scene.fog = new THREE.FogExp2(0x1e2230, 0.08);

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 30.0);
const camTargetPos = new THREE.Vector3(0.0, 1.25, 4.2);
const camLookAtTarget = new THREE.Vector3(0.0, 1.05, 0.0);
const camCurrentLookAt = new THREE.Vector3(0.0, 1.05, 0.0);
camera.position.copy(camTargetPos);

const renderer = new THREE.WebGLRenderer({ canvas: canvas3D, antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const lightDir = new THREE.DirectionalLight(0xffffff, 1.45);
lightDir.position.set(1.5, 3.0, 2.5).normalize();
scene.add(lightDir);
scene.add(new THREE.AmbientLight(0xffffff, 0.65));

const gridHelper = new THREE.GridHelper(10, 20, 0x38bdf8, 0x334155);
scene.add(gridHelper);

const shadowRing = new THREE.Mesh(
  new THREE.RingGeometry(0.25, 0.32, 32),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
);
shadowRing.rotation.x = -Math.PI / 2;
shadowRing.position.y = 0.005;
scene.add(shadowRing);

// --- 3. CARGA DINÁMICA DE MODELOS .VRM ---
let currentVrm = null;
let currentObjectUrl = null;

const loader = new GLTFLoader();
loader.register((parser) => new VRMLoaderPlugin(parser));

function cargarModeloVRM(url, nombreArchivo = 'avatar.vrm') {
  modelNameTag.textContent = 'Cargando...';

  loader.load(
    url,
    (gltf) => {
      const vrm = gltf.userData.vrm;
      if (!vrm) return;

      if (currentVrm) {
        scene.remove(currentVrm.scene);
        VRMUtils.deepDispose(currentVrm.scene);
      }

      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.removeUnnecessaryJoints(gltf.scene);
      vrm.scene.rotation.y = Math.PI;
      if (vrm.lookAt) vrm.lookAt.target = camera;
      scene.add(vrm.scene);

      currentVrm = vrm;
      modelNameTag.textContent = nombreArchivo;
    },
    undefined,
    (error) => {
      console.error('Error cargando VRM:', error);
      modelNameTag.textContent = 'ERROR VRM';
    }
  );
}

cargarModeloVRM('./avatar.vrm', 'avatar.vrm');

document.getElementById('btn-load-vrm').onclick = () => inputVrmFile.click();

inputVrmFile.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  procesarArchivoVRM(file);
  inputVrmFile.value = '';
});

window.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropOverlay.classList.add('visible');
});

window.addEventListener('dragleave', (e) => {
  if (e.relatedTarget === null) dropOverlay.classList.remove('visible');
});

window.addEventListener('drop', (e) => {
  e.preventDefault();
  dropOverlay.classList.remove('visible');
  const file = e.dataTransfer.files[0];
  if (file && file.name.toLowerCase().endsWith('.vrm')) procesarArchivoVRM(file);
});

function procesarArchivoVRM(file) {
  if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
  currentObjectUrl = URL.createObjectURL(file);
  cargarModeloVRM(currentObjectUrl, file.name);
}

// --- 4. CALIBRACIÓN, ENCUADRES, EXPRESIONES Y CONTROLES ---
const calibracion = { caderaX: 0.5, caderaY: 0.65, escalaCuerpo: 0.30 };
const lecturaActual = { caderaX: 0.5, caderaY: 0.65, escalaCuerpo: 0.30 };

function calibrarPosicion() {
  calibracion.caderaX = lecturaActual.caderaX;
  calibracion.caderaY = lecturaActual.caderaY;
  calibracion.escalaCuerpo = lecturaActual.escalaCuerpo;
}

function setEnvironmentMode(mode) {
  ['btn-bg-virtual', 'btn-bg-chroma', 'btn-bg-dark'].forEach((id) => {
    document.getElementById(id)?.classList.remove('active');
  });

  if (mode === 'virtual') {
    scene.background = new THREE.Color(0x1e2230);
    scene.fog = new THREE.FogExp2(0x1e2230, 0.08);
    gridHelper.visible = true;
    shadowRing.visible = true;
    document.getElementById('btn-bg-virtual')?.classList.add('active');
  } else if (mode === 'chroma') {
    scene.background = new THREE.Color(0x00ff00);
    scene.fog = null;
    gridHelper.visible = false;
    shadowRing.visible = false;
    document.getElementById('btn-bg-chroma')?.classList.add('active');
  } else if (mode === 'dark') {
    scene.background = new THREE.Color(0x090a0f);
    scene.fog = new THREE.FogExp2(0x090a0f, 0.08);
    gridHelper.visible = false;
    shadowRing.visible = true;
    document.getElementById('btn-bg-dark')?.classList.add('active');
  }
}

function setCameraFraming(preset) {
  ['btn-cam-full', 'btn-cam-bust'].forEach((id) => {
    document.getElementById(id)?.classList.remove('active');
  });

  if (preset === 'full') {
    camTargetPos.set(0.0, 1.25, 4.2);
    camLookAtTarget.set(0.0, 1.05, 0.0);
    document.getElementById('btn-cam-full')?.classList.add('active');
  } else if (preset === 'bust') {
    camTargetPos.set(0.0, 1.42, 2.05);
    camLookAtTarget.set(0.0, 1.35, 0.0);
    document.getElementById('btn-cam-bust')?.classList.add('active');
  }
}

let emocionActiva = 'neutral';
const listaEmociones = ['neutral', 'happy', 'angry', 'sad', 'surprised', 'relaxed'];

function setExpresionFacial(emocion) {
  emocionActiva = emocion;
  listaEmociones.forEach((em) => {
    const btn = document.getElementById(`btn-expr-${em}`);
    if (btn) btn.classList.toggle('active', em === emocion);
  });
}

listaEmociones.forEach((em) => {
  const btn = document.getElementById(`btn-expr-${em}`);
  if (btn) btn.onclick = () => setExpresionFacial(em);
});

let hudVisible = true;
function toggleHudVisibility() {
  hudVisible = !hudVisible;
  hudPanel.style.display = hudVisible ? 'block' : 'none';
  pipContainer.style.display = hudVisible ? 'block' : 'none';
  hudRestoreHint.style.display = hudVisible ? 'none' : 'block';
}

document.getElementById('btn-bg-virtual').onclick = () => setEnvironmentMode('virtual');
document.getElementById('btn-bg-chroma').onclick = () => setEnvironmentMode('chroma');
document.getElementById('btn-bg-dark').onclick = () => setEnvironmentMode('dark');
document.getElementById('btn-cam-full').onclick = () => setCameraFraming('full');
document.getElementById('btn-cam-bust').onclick = () => setCameraFraming('bust');
document.getElementById('btn-calibrate').onclick = calibrarPosicion;
document.getElementById('btn-hide-hud').onclick = toggleHudVisibility;
document.getElementById('btn-toggle-cam').onclick = () => {
  pipContainer.style.display = pipContainer.style.display === 'none' ? 'block' : 'none';
};

window.addEventListener('keydown', (e) => {
  if (e.key === 'F1') { e.preventDefault(); setEnvironmentMode('virtual'); }
  if (e.key === 'F2') { e.preventDefault(); setEnvironmentMode('chroma'); }
  if (e.key === 'F3') { e.preventDefault(); setEnvironmentMode('dark'); }
  if (e.key === '1') setCameraFraming('full');
  if (e.key === '2') setCameraFraming('bust');
  if (e.key === '3') setExpresionFacial('neutral');
  if (e.key === '4') setExpresionFacial('happy');
  if (e.key === '5') setExpresionFacial('angry');
  if (e.key === '6') setExpresionFacial('sad');
  if (e.key === '7') setExpresionFacial('surprised');
  if (e.key === '8') setExpresionFacial('relaxed');
  if (e.key.toLowerCase() === 'c') calibrarPosicion();
  if (e.key.toLowerCase() === 'o') inputVrmFile.click();
  if (e.key.toLowerCase() === 'h') toggleHudVisibility();
  if (e.key.toLowerCase() === 'v') {
    pipContainer.style.display = pipContainer.style.display === 'none' ? 'block' : 'none';
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- 5. CAPTURA Y FILTRADO PREVIO DE LANDMARKS ---
let ultimosResultados = null;
const bufferPose2D = [];
const bufferPose3D = [];

// Suaviza coordenadas (x, y, z) crudas antes de que Kalidokit calcule ángulos
function filtrarLandmarks(actuales, buffer, factor = 0.55) {
  if (!actuales) return null;
  if (buffer.length !== actuales.length) {
    buffer.length = 0;
    actuales.forEach((pt) => buffer.push({ ...pt }));
    return buffer;
  }

  for (let i = 0; i < actuales.length; i++) {
    const p = actuales[i];
    const b = buffer[i];
    const dist = Math.hypot(p.x - b.x, p.y - b.y);
    // Si el punto se mueve rápido, responde rápido (0.75); si está quieto, filtra ruido (0.35)
    const alpha = dist > 0.03 ? 0.78 : factor;
    b.x = b.x + (p.x - b.x) * alpha;
    b.y = b.y + (p.y - b.y) * alpha;
    b.z = b.z + (p.z - b.z) * alpha;
    b.visibility = p.visibility;
  }
  return buffer;
}

const detector = new window.Holistic({
  locateFile: (archivo) => `https://cdn.jsdelivr.net/npm/@mediapipe/holistic@0.5.1675471629/${archivo}`
});

detector.setOptions({
  modelComplexity: 1,
  smoothLandmarks: true,
  refineFaceLandmarks: true,
  minDetectionConfidence: 0.60,
  minTrackingConfidence: 0.60
});

function actualizarBadge(elemento, activo) {
  elemento.textContent = activo ? 'ACTIVO' : 'INACTIVO';
  elemento.className = activo ? 'badge on' : 'badge off';
}

detector.onResults((res) => {
  ultimosResultados = res;

  actualizarBadge(statusFace, Boolean(res.faceLandmarks));
  actualizarBadge(statusPose, Boolean(res.poseLandmarks));
  actualizarBadge(statusHands, Boolean(res.leftHandLandmarks || res.rightHandLandmarks));

  if (pipContainer.style.display !== 'none') {
    guideCtx.save();
    guideCtx.clearRect(0, 0, guideCanvas.width, guideCanvas.height);
    guideCtx.drawImage(res.image, 0, 0, guideCanvas.width, guideCanvas.height);

    // Dibujar cuerpo
    if (res.poseLandmarks && window.drawConnectors) {
      window.drawConnectors(guideCtx, res.poseLandmarks, window.POSE_CONNECTIONS, { color: '#38bdf8', lineWidth: 2 });
      window.drawLandmarks(guideCtx, res.poseLandmarks, { color: '#f472b6', lineWidth: 1, radius: 2 });
    }
    // Dibujar puntos de manos para diagnóstico visual
    if (res.leftHandLandmarks && window.drawConnectors) {
      window.drawConnectors(guideCtx, res.leftHandLandmarks, window.HAND_CONNECTIONS, { color: '#4ade80', lineWidth: 2 });
    }
    if (res.rightHandLandmarks && window.drawConnectors) {
      window.drawConnectors(guideCtx, res.rightHandLandmarks, window.HAND_CONNECTIONS, { color: '#facc15', lineWidth: 2 });
    }
    guideCtx.restore();
  }
});

async function iniciarCamaraLocal() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }
    });
    videoElem.srcObject = stream;
    await videoElem.play();

    const procesarCuadro = async () => {
      if (videoElem.readyState >= 2) {
        await detector.send({ image: videoElem });
      }
      requestAnimationFrame(procesarCuadro);
    };
    procesarCuadro();
  } catch (err) {
    console.error('No se pudo acceder a la cámara:', err);
  }
}

// --- 6. ANIMACIÓN ADAPTATIVA + VIDA IDLE + EXPRESIONES ---
const tmpEuler = new THREE.Euler();
const tmpQuat = new THREE.Quaternion();

let tiempoTotal = 0;
let proximoParpadeoAuto = 3.0;
let tiempoSinRostro = 0;
let tiempoSinBrazoIzq = 0;
let tiempoSinBrazoDer = 0;
let tiempoSinManoIzq = 0;
let tiempoSinManoDer = 0;
let brazoIzqActivo = false;
let brazoDerActivo = false;

function aplicarZonaMuerta(valor, umbral = 0.015) {
  return Math.abs(valor) < umbral ? 0 : valor;
}

function rotarHuesoAdaptativo(nombreHueso, rotacion, minAlpha = 0.22, maxAlpha = 0.65, orden = 'XYZ') {
  if (!currentVrm || !rotacion) return;
  const hueso = currentVrm.humanoid.getNormalizedBoneNode(nombreHueso);
  if (!hueso) return;

  tmpEuler.set(rotacion.x, rotacion.y, rotacion.z, orden);
  tmpQuat.setFromEuler(tmpEuler);

  const deltaAngular = hueso.quaternion.angleTo(tmpQuat);
  if (deltaAngular < 0.004) return;

  const factorVelocidad = THREE.MathUtils.clamp((deltaAngular - 0.01) / 0.25, 0, 1);
  const alphaDinamico = THREE.MathUtils.lerp(minAlpha, maxAlpha, factorVelocidad);
  hueso.quaternion.slerp(tmpQuat, alphaDinamico);
}

function evaluarBrazoActivo(poseLandmarks, idxHombro, idxCodo, idxMuneca, hayManoDetectada, estadoPrevio) {
  // Si MediaPipe ya detectó los 21 puntos de la mano, el brazo está activo sin duda
  if (hayManoDetectada) return true;
  if (!poseLandmarks) return false;

  const codo = poseLandmarks[idxCodo];
  const muneca = poseLandmarks[idxMuneca];
  if (!codo || !muneca) return false;

  const visOk = (codo.visibility || 0) > 0.45 && (muneca.visibility || 0) > 0.45;
  const limiteInferior = estadoPrevio ? 0.92 : 0.86;
  const dentroY = muneca.y > -0.35 && muneca.y < limiteInferior;
  const dentroX = muneca.x > -0.10 && muneca.x < 1.10;

  return visOk && dentroY && dentroX;
}

function actualizarAvatar(delta) {
  if (!currentVrm) return;
  tiempoTotal += delta;

  const ondaRespiracion = Math.sin(tiempoTotal * 2.1) * 0.022;
  const exp = currentVrm.expressionManager;

  if (exp) {
    ['happy', 'angry', 'sad', 'surprised', 'relaxed'].forEach((em) => {
      const objetivo = emocionActiva === em ? 1.0 : 0.0;
      const actual = exp.getValue(em) || 0;
      exp.setValue(em, THREE.MathUtils.lerp(actual, objetivo, 0.18));
    });
  }

  if (!ultimosResultados) return;
  const { faceLandmarks, poseLandmarks, za: pose3D, leftHandLandmarks, rightHandLandmarks } = ultimosResultados;

  // 1. Rostro y lip-sync
  if (faceLandmarks) {
    tiempoSinRostro = 0;
    const cara = Kalidokit.Face.solve(faceLandmarks, { runtime: 'mediapipe', video: videoElem });
    if (cara) {
      rotarHuesoAdaptativo('neck', { x: cara.head.x * 0.65, y: cara.head.y * 0.65, z: cara.head.z * 0.65 }, 0.18, 0.48, 'YXZ');
      rotarHuesoAdaptativo('head', { x: cara.head.x * 0.35, y: cara.head.y * 0.35, z: cara.head.z * 0.35 }, 0.20, 0.50, 'YXZ');

      if (exp) {
        exp.setValue('blinkLeft', THREE.MathUtils.lerp(exp.getValue('blinkLeft') || 0, 1 - cara.eye.l, 0.38));
        exp.setValue('blinkRight', THREE.MathUtils.lerp(exp.getValue('blinkRight') || 0, 1 - cara.eye.r, 0.38));
        exp.setValue('aa', THREE.MathUtils.lerp(exp.getValue('aa') || 0, cara.mouth.shape.A, 0.45));
        exp.setValue('ee', THREE.MathUtils.lerp(exp.getValue('ee') || 0, cara.mouth.shape.E, 0.45));
        exp.setValue('ih', THREE.MathUtils.lerp(exp.getValue('ih') || 0, cara.mouth.shape.I, 0.45));
        exp.setValue('oh', THREE.MathUtils.lerp(exp.getValue('oh') || 0, cara.mouth.shape.O, 0.45));
        exp.setValue('ou', THREE.MathUtils.lerp(exp.getValue('ou') || 0, cara.mouth.shape.U, 0.45));
      }
    }
  } else {
    tiempoSinRostro += delta;
    if (tiempoSinRostro > 0.4 && exp) {
      let parpadeo = 0;
      if (tiempoTotal > proximoParpadeoAuto) {
        const fase = tiempoTotal - proximoParpadeoAuto;
        if (fase < 0.16) {
          parpadeo = Math.sin((fase / 0.16) * Math.PI);
        } else {
          proximoParpadeoAuto = tiempoTotal + 2.8 + Math.random() * 2.5;
        }
      }
      exp.setValue('blinkLeft', parpadeo);
      exp.setValue('blinkRight', parpadeo);
      exp.setValue('aa', THREE.MathUtils.lerp(exp.getValue('aa') || 0, 0, 0.15));
    }
  }

  // 2. Cuerpo completo con landmarks pre-filtrados
  const pose2DFiltrada = filtrarLandmarks(poseLandmarks, bufferPose2D, 0.45);
  const pose3DFiltrada = filtrarLandmarks(pose3D, bufferPose3D, 0.45);

  if (pose2DFiltrada && pose3DFiltrada) {
    // Anclar muñeca de Pose a la muñeca real de Hand si la mano está detectada (evita que el brazo se quede corto)
    if (leftHandLandmarks && leftHandLandmarks[0] && pose2DFiltrada[15]) {
      pose2DFiltrada[15].x = leftHandLandmarks[0].x;
      pose2DFiltrada[15].y = leftHandLandmarks[0].y;
    }
    if (rightHandLandmarks && rightHandLandmarks[0] && pose2DFiltrada[16]) {
      pose2DFiltrada[16].x = rightHandLandmarks[0].x;
      pose2DFiltrada[16].y = rightHandLandmarks[0].y;
    }

    const cuerpo = Kalidokit.Pose.solve(pose3DFiltrada, pose2DFiltrada, { runtime: 'mediapipe', video: videoElem });
    if (cuerpo) {
      rotarHuesoAdaptativo('hips', {
        x: cuerpo.Hips.rotation.x * 0.85,
        y: cuerpo.Hips.rotation.y * 0.85,
        z: cuerpo.Hips.rotation.z * 0.85
      }, 0.16, 0.38, 'YXZ');

      rotarHuesoAdaptativo('spine', {
        x: cuerpo.Spine.x * 0.70 + ondaRespiracion * 0.5,
        y: cuerpo.Spine.y * 0.70,
        z: cuerpo.Spine.z * 0.70
      }, 0.18, 0.40, 'YXZ');

      rotarHuesoAdaptativo('chest', {
        x: cuerpo.Spine.x * 0.50 + ondaRespiracion,
        y: cuerpo.Spine.y * 0.50,
        z: cuerpo.Spine.z * 0.50
      }, 0.18, 0.40, 'YXZ');

      brazoIzqActivo = evaluarBrazoActivo(pose2DFiltrada, 11, 13, 15, Boolean(leftHandLandmarks), brazoIzqActivo);
      brazoDerActivo = evaluarBrazoActivo(pose2DFiltrada, 12, 14, 16, Boolean(rightHandLandmarks), brazoDerActivo);

      // Brazo Izquierdo
      if (brazoIzqActivo) {
        tiempoSinBrazoIzq = 0;
        rotarHuesoAdaptativo('leftUpperArm', cuerpo.LeftUpperArm, 0.35, 0.75, 'XYZ');
        rotarHuesoAdaptativo('leftLowerArm', cuerpo.LeftLowerArm, 0.38, 0.78, 'XYZ');
      } else {
        tiempoSinBrazoIzq += delta;
        if (tiempoSinBrazoIzq > 0.2) {
          rotarHuesoAdaptativo('leftUpperArm', { x: 0.05, y: 0.05, z: 1.22 }, 0.14, 0.25, 'ZXY');
          rotarHuesoAdaptativo('leftLowerArm', { x: 0.0, y: 0.15, z: 0.12 }, 0.14, 0.25, 'ZXY');
        }
      }

      // Brazo Derecho
      if (brazoDerActivo) {
        tiempoSinBrazoDer = 0;
        rotarHuesoAdaptativo('rightUpperArm', cuerpo.RightUpperArm, 0.35, 0.75, 'XYZ');
        rotarHuesoAdaptativo('rightLowerArm', cuerpo.RightLowerArm, 0.38, 0.78, 'XYZ');
      } else {
        tiempoSinBrazoDer += delta;
        if (tiempoSinBrazoDer > 0.2) {
          rotarHuesoAdaptativo('rightUpperArm', { x: 0.05, y: -0.05, z: -1.22 }, 0.14, 0.25, 'ZXY');
          rotarHuesoAdaptativo('rightLowerArm', { x: 0.0, y: -0.15, z: -0.12 }, 0.14, 0.25, 'ZXY');
        }
      }

      // Piernas solo si tienen visibilidad real
      const piernasVisibles = (pose2DFiltrada[25]?.visibility || 0) > 0.58 && (pose2DFiltrada[26]?.visibility || 0) > 0.58;
      if (piernasVisibles) {
        rotarHuesoAdaptativo('rightUpperLeg', cuerpo.RightUpperLeg, 0.16, 0.38, 'XYZ');
        rotarHuesoAdaptativo('rightLowerLeg', cuerpo.RightLowerLeg, 0.16, 0.38, 'XYZ');
        rotarHuesoAdaptativo('leftUpperLeg', cuerpo.LeftUpperLeg, 0.16, 0.38, 'XYZ');
        rotarHuesoAdaptativo('leftLowerLeg', cuerpo.LeftLowerLeg, 0.16, 0.38, 'XYZ');
      } else {
        rotarHuesoAdaptativo('rightUpperLeg', { x: 0, y: 0, z: -0.02 }, 0.10, 0.18, 'XYZ');
        rotarHuesoAdaptativo('rightLowerLeg', { x: 0, y: 0, z: 0 }, 0.10, 0.18, 'XYZ');
        rotarHuesoAdaptativo('leftUpperLeg', { x: 0, y: 0, z: 0.02 }, 0.10, 0.18, 'XYZ');
        rotarHuesoAdaptativo('leftLowerLeg', { x: 0, y: 0, z: 0 }, 0.10, 0.18, 'XYZ');
      }

      // Posición espacial X, Y, Z estabilizada
      const hombroIzq = pose2DFiltrada[11];
      const hombroDer = pose2DFiltrada[12];
      const caderaIzq = pose2DFiltrada[23];
      const caderaDer = pose2DFiltrada[24];

      if (hombroIzq && hombroDer && caderaIzq && caderaDer) {
        const centroHombrosX = (hombroIzq.x + hombroDer.x) * 0.5;
        const centroHombrosY = (hombroIzq.y + hombroDer.y) * 0.5;
        const centroCaderaX = (caderaIzq.x + caderaDer.x) * 0.5;
        const centroCaderaY = (caderaIzq.y + caderaDer.y) * 0.5;

        const anchoHombros = Math.hypot(hombroIzq.x - hombroDer.x, hombroIzq.y - hombroDer.y);
        const largoTorso = Math.hypot(centroHombrosX - centroCaderaX, centroHombrosY - centroCaderaY);
        const escalaCombinada = largoTorso * 0.65 + anchoHombros * 0.35;

        lecturaActual.caderaX = centroCaderaX;
        lecturaActual.caderaY = centroCaderaY;
        lecturaActual.escalaCuerpo = escalaCombinada;

        const deltaX = aplicarZonaMuerta(lecturaActual.caderaX - calibracion.caderaX, 0.012);
        const deltaY = aplicarZonaMuerta(lecturaActual.caderaY - calibracion.caderaY, 0.012);
        const ratioZ = aplicarZonaMuerta(
          (lecturaActual.escalaCuerpo - calibracion.escalaCuerpo) / (calibracion.escalaCuerpo || 0.30),
          0.035
        );

        const targetX = THREE.MathUtils.clamp(-deltaX * 4.2, -2.4, 2.4);
        const targetY = THREE.MathUtils.clamp(-deltaY * 1.7, -0.45, 0.65);
        const targetZ = THREE.MathUtils.clamp(ratioZ * 3.8, -2.0, 2.0);

        currentVrm.scene.position.x = THREE.MathUtils.lerp(currentVrm.scene.position.x, targetX, 0.16);
        currentVrm.scene.position.y = THREE.MathUtils.lerp(currentVrm.scene.position.y, targetY, 0.18);
        currentVrm.scene.position.z = THREE.MathUtils.lerp(currentVrm.scene.position.z, targetZ, 0.14);

        const velocidadLateral = targetX - currentVrm.scene.position.x;
        const giroCuerpo = Math.PI + THREE.MathUtils.clamp(velocidadLateral * 0.35 + (cuerpo.Hips.rotation.y * 0.55), -0.85, 0.85);
        currentVrm.scene.rotation.y = THREE.MathUtils.lerp(currentVrm.scene.rotation.y, giroCuerpo, 0.16);

        shadowRing.position.x = currentVrm.scene.position.x;
        shadowRing.position.z = currentVrm.scene.position.z;
        const escalaSombra = THREE.MathUtils.clamp(1 - currentVrm.scene.position.y * 0.6, 0.5, 1.1);
        shadowRing.scale.set(escalaSombra, escalaSombra, 1);
      }
    }
  }

  // 3. Manos y dedos
  if (leftHandLandmarks) {
    tiempoSinManoIzq = 0;
    const manoIzq = Kalidokit.Hand.solve(leftHandLandmarks, 'Left');
    if (manoIzq) {
      rotarHuesoAdaptativo('leftHand', manoIzq.LeftWrist, 0.28, 0.68, 'ZXY');
      ['Thumb', 'Index', 'Middle', 'Ring', 'Little'].forEach((dedo) => {
        ['Proximal', 'Intermediate', 'Distal'].forEach((falange) => {
          const clave = `Left${dedo}${falange}`;
          rotarHuesoAdaptativo(`left${dedo}${falange}`, manoIzq[clave], 0.30, 0.70, 'ZXY');
        });
      });
    }
  } else {
    tiempoSinManoIzq += delta;
    if (tiempoSinManoIzq > 0.35) {
      rotarHuesoAdaptativo('leftHand', { x: 0, y: 0, z: 0 }, 0.12, 0.22, 'ZXY');
      ['Thumb', 'Index', 'Middle', 'Ring', 'Little'].forEach((dedo) => {
        ['Proximal', 'Intermediate', 'Distal'].forEach((falange) => {
          rotarHuesoAdaptativo(`left${dedo}${falange}`, { x: 0, y: 0, z: 0.12 }, 0.12, 0.22, 'ZXY');
        });
      });
    }
  }

  if (rightHandLandmarks) {
    tiempoSinManoDer = 0;
    const manoDer = Kalidokit.Hand.solve(rightHandLandmarks, 'Right');
    if (manoDer) {
      rotarHuesoAdaptativo('rightHand', manoDer.RightWrist, 0.28, 0.68, 'ZXY');
      ['Thumb', 'Index', 'Middle', 'Ring', 'Little'].forEach((dedo) => {
        ['Proximal', 'Intermediate', 'Distal'].forEach((falange) => {
          const clave = `Right${dedo}${falange}`;
          rotarHuesoAdaptativo(`right${dedo}${falange}`, manoDer[clave], 0.30, 0.70, 'ZXY');
        });
      });
    }
  } else {
    tiempoSinManoDer += delta;
    if (tiempoSinManoDer > 0.35) {
      rotarHuesoAdaptativo('rightHand', { x: 0, y: 0, z: 0 }, 0.12, 0.22, 'ZXY');
      ['Thumb', 'Index', 'Middle', 'Ring', 'Little'].forEach((dedo) => {
        ['Proximal', 'Intermediate', 'Distal'].forEach((falange) => {
          rotarHuesoAdaptativo(`right${dedo}${falange}`, { x: 0, y: 0, z: -0.12 }, 0.12, 0.22, 'ZXY');
        });
      });
    }
  }
}

// --- 7. BUCLE PRINCIPAL ---
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();

  camera.position.lerp(camTargetPos, 0.1);
  camCurrentLookAt.lerp(camLookAtTarget, 0.1);
  camera.lookAt(camCurrentLookAt);

  if (currentVrm) {
    actualizarAvatar(delta);
    currentVrm.update(delta);
  }
  renderer.render(scene, camera);
}

iniciarCamaraLocal();
animate();