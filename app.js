import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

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
const btnToggleVoice = document.getElementById('btn-toggle-voice');
const voiceStatusKbd = document.getElementById('voice-status-kbd');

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

cargarModeloVRM('./assets/avatar.vrm', 'avatar.vrm');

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
    // Ángulo clásico de VTuber enfocado en el busto
    camTargetPos.set(0.0, 1.48, 1.55);
    camLookAtTarget.set(0.0, 1.38, 0.0);
    document.getElementById('btn-cam-bust')?.classList.add('active');
  }
}

let emocionActiva = 'neutral';
let timerEmocionTemporal = null;
const listaEmociones = ['neutral', 'happy', 'angry', 'sad', 'surprised', 'relaxed'];

function setExpresionFacial(emocion, duracionSegundos = 0) {
  if (timerEmocionTemporal) {
    clearTimeout(timerEmocionTemporal);
    timerEmocionTemporal = null;
  }

  emocionActiva = emocion;
  listaEmociones.forEach((em) => {
    const btn = document.getElementById(`btn-expr-${em}`);
    if (btn) btn.classList.toggle('active', em === emocion);
  });

  if (emocion !== 'neutral' && duracionSegundos > 0) {
    timerEmocionTemporal = setTimeout(() => {
      emocionActiva = 'neutral';
      listaEmociones.forEach((em) => {
        const btn = document.getElementById(`btn-expr-${em}`);
        if (btn) btn.classList.toggle('active', em === 'neutral');
      });
    }, duracionSegundos * 1000);
  }
}

listaEmociones.forEach((em) => {
  const btn = document.getElementById(`btn-expr-${em}`);
  if (btn) btn.onclick = () => setExpresionFacial(em, 0);
});

let hudVisible = true;
function toggleHudVisibility() {
  hudVisible = !hudVisible;
  hudPanel.style.display = hudVisible ? 'block' : 'none';
  pipContainer.style.display = hudVisible ? 'block' : 'none';
  hudRestoreHint.style.display = hudVisible ? 'none' : 'block';
}

// --- COMANDOS DE VOZ  ---
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let reconocimientoVoz = null;
let vozActiva = false;

function procesarComandoDeVoz(textoCrudo) {
  const frase = textoCrudo.toLowerCase().trim();

  if (frase.includes('croma') || frase.includes('chroma') || frase.includes('verde')) {
    setEnvironmentMode('chroma');
    return;
  }
  if (frase.includes('oscuro') || frase.includes('noche') || frase.includes('negro')) {
    setEnvironmentMode('dark');
    return;
  }
  if (frase.includes('estudio') || frase.includes('normal') || frase.includes('ambiente')) {
    setEnvironmentMode('virtual');
    return;
  }

  if (frase.includes('acercar') || frase.includes('acerca') || frase.includes('zoom') || frase.includes('medio') || frase.includes('busto')) {
    setCameraFraming('bust');
    return;
  }
  if (frase.includes('alejar') || frase.includes('aleja') || frase.includes('completo') || frase.includes('lejos')) {
    setCameraFraming('full');
    return;
  }

  if (frase.includes('feliz') || frase.includes('alegre') || frase.includes('contento')) {
    setExpresionFacial('happy', 4.5);
    return;
  }
  if (frase.includes('enojado') || frase.includes('enojada') || frase.includes('furioso') || frase.includes('molesto')) {
    setExpresionFacial('angry', 4.5);
    return;
  }
  if (frase.includes('triste') || frase.includes('deprimido') || frase.includes('llorar')) {
    setExpresionFacial('sad', 4.5);
    return;
  }
  if (frase.includes('sorpresa') || frase.includes('sorprendido') || frase.includes('asombrado')) {
    setExpresionFacial('surprised', 4.5);
    return;
  }
  if (frase.includes('relajado') || frase.includes('tranquilo') || frase.includes('calma')) {
    setExpresionFacial('relaxed', 4.5);
    return;
  }
  if (frase.includes('neutral')) {
    setExpresionFacial('neutral', 0);
  }
}

function inicializarReconocimientoVoz() {
  if (!SpeechRecognition) {
    if (btnToggleVoice) btnToggleVoice.disabled = true;
    if (voiceStatusKbd) voiceStatusKbd.textContent = 'N/A';
    return;
  }

  reconocimientoVoz = new SpeechRecognition();
  reconocimientoVoz.lang = 'es-MX';
  reconocimientoVoz.continuous = true;
  reconocimientoVoz.interimResults = false;

  reconocimientoVoz.onresult = (event) => {
    const ultimoIndice = event.results.length - 1;
    const transcripcion = event.results[ultimoIndice][0].transcript;
    procesarComandoDeVoz(transcripcion);
  };

  reconocimientoVoz.onend = () => {
    if (vozActiva) {
      try {
        reconocimientoVoz.start();
      } catch (_) {}
    }
  };

  reconocimientoVoz.onerror = (e) => {
    if (e.error === 'not-allowed') {
      vozActiva = false;
      actualizarEstadoBotonVoz();
    }
  };
}

function actualizarEstadoBotonVoz() {
  if (!btnToggleVoice || !voiceStatusKbd) return;
  btnToggleVoice.classList.toggle('active', vozActiva);
  voiceStatusKbd.textContent = vozActiva ? 'ON' : 'OFF';
}

function toggleVoz() {
  if (!SpeechRecognition) return;
  if (!reconocimientoVoz) inicializarReconocimientoVoz();

  vozActiva = !vozActiva;
  actualizarEstadoBotonVoz();

  if (vozActiva) {
    try {
      reconocimientoVoz.start();
    } catch (_) {}
  } else {
    try {
      reconocimientoVoz.stop();
    } catch (_) {}
  }
}

if (btnToggleVoice) btnToggleVoice.onclick = toggleVoz;
inicializarReconocimientoVoz();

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
  if (e.key === '3') setExpresionFacial('neutral', 0);
  if (e.key === '4') setExpresionFacial('happy', 0);
  if (e.key === '5') setExpresionFacial('angry', 0);
  if (e.key === '6') setExpresionFacial('sad', 0);
  if (e.key === '7') setExpresionFacial('surprised', 0);
  if (e.key === '8') setExpresionFacial('relaxed', 0);
  if (e.key.toLowerCase() === 'c') calibrarPosicion();
  if (e.key.toLowerCase() === 'o') inputVrmFile.click();
  if (e.key.toLowerCase() === 'h') toggleHudVisibility();
  if (e.key.toLowerCase() === 'm') toggleVoz();
  if (e.key.toLowerCase() === 'v') {
    pipContainer.style.display = pipContainer.style.display === 'none' ? 'block' : 'none';
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- 5. CAPTURA Y FILTRADO ESTABILIZADO DE LANDMARKS ---
let ultimosResultados = null;
const bufferPose2D = [];
const bufferPose3D = [];

function filtrarLandmarks(actuales, buffer, factor = 0.28) {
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
    if (dist > 0.16) {
      b.x = b.x + (p.x - b.x) * 0.12;
      b.y = b.y + (p.y - b.y) * 0.12;
      b.z = b.z + (p.z - b.z) * 0.08;
    } else {
      const alpha = dist > 0.025 ? Math.min(factor * 1.6, 0.45) : factor * 0.65;
      b.x = b.x + (p.x - b.x) * alpha;
      b.y = b.y + (p.y - b.y) * alpha;
      b.z = b.z + (p.z - b.z) * (alpha * 0.6);
    }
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
  minDetectionConfidence: 0.65,
  minTrackingConfidence: 0.65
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

    if (res.poseLandmarks && window.drawConnectors) {
      window.drawConnectors(guideCtx, res.poseLandmarks, window.POSE_CONNECTIONS, { color: '#38bdf8', lineWidth: 2 });
      window.drawLandmarks(guideCtx, res.poseLandmarks, { color: '#f472b6', lineWidth: 1, radius: 2 });
    }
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

    let procesandoCuadro = false;
    const procesarCuadro = async () => {
      if (videoElem.readyState >= 2 && !procesandoCuadro) {
        procesandoCuadro = true;
        try {
          await detector.send({ image: videoElem });
        } finally {
          procesandoCuadro = false;
        }
      }
      requestAnimationFrame(procesarCuadro);
    };
    procesarCuadro();
  } catch (err) {
    console.error('No se pudo acceder a la cámara:', err);
  }
}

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
let faseCaminata = 0;
let intensidadCaminata = 0;
let prevRodillaIzqY = null;
let prevRodillaDerY = null;
let prevTobilloIzqY = null;
let prevTobilloDerY = null;
let prevCaderaX = null;

function aplicarZonaMuerta(valor, umbral = 0.015) {
  return Math.abs(valor) < umbral ? 0 : valor;
}

function rotarHuesoAdaptativo(nombreHueso, rotacion, minAlpha = 0.16, maxAlpha = 0.48, orden = 'XYZ') {
  if (!currentVrm || !rotacion) return;
  const hueso = currentVrm.humanoid.getNormalizedBoneNode(nombreHueso);
  if (!hueso) return;

  tmpEuler.set(rotacion.x, rotacion.y, rotacion.z, orden);
  tmpQuat.setFromEuler(tmpEuler);

  const deltaAngular = hueso.quaternion.angleTo(tmpQuat);
  if (deltaAngular < 0.012) return;

  const factorVelocidad = THREE.MathUtils.clamp((deltaAngular - 0.015) / 0.32, 0, 1);
  const alphaDinamico = THREE.MathUtils.lerp(minAlpha, maxAlpha, factorVelocidad);
  hueso.quaternion.slerp(tmpQuat, alphaDinamico);
}

function evaluarBrazoActivo(poseLandmarks, idxCodo, idxMuneca, hayManoDetectada, estadoPrevio) {
  if (hayManoDetectada) return true;
  if (!poseLandmarks) return false;

  const codo = poseLandmarks[idxCodo];
  const muneca = poseLandmarks[idxMuneca];
  if (!codo || !muneca) return false;

  const visOk = (codo.visibility || 0) > 0.58 && (muneca.visibility || 0) > 0.58;
  const limiteInferior = estadoPrevio ? 0.90 : 0.84;
  const dentroY = muneca.y > -0.35 && muneca.y < limiteInferior;
  const dentroX = muneca.x > -0.08 && muneca.x < 1.08;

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

  if (faceLandmarks) {
    tiempoSinRostro = 0;
    const cara = Kalidokit.Face.solve(faceLandmarks, { runtime: 'mediapipe', video: videoElem });
    if (cara) {
      rotarHuesoAdaptativo('neck', { x: cara.head.x * 0.65, y: cara.head.y * 0.65, z: cara.head.z * 0.65 }, 0.16, 0.42, 'YXZ');
      rotarHuesoAdaptativo('head', { x: cara.head.x * 0.35, y: cara.head.y * 0.35, z: cara.head.z * 0.35 }, 0.18, 0.44, 'YXZ');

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

  const pose2DFiltrada = filtrarLandmarks(poseLandmarks, bufferPose2D, 0.28);
  const pose3DFiltrada = filtrarLandmarks(pose3D, bufferPose3D, 0.18);

  if (pose2DFiltrada && pose3DFiltrada) {
    const cuerpo = Kalidokit.Pose.solve(pose3DFiltrada, pose2DFiltrada, { runtime: 'mediapipe', video: videoElem });
    if (cuerpo) {
      const caderaIzqP = pose2DFiltrada[23];
      const caderaDerP = pose2DFiltrada[24];
      const rodillaIzq = pose2DFiltrada[25];
      const rodillaDer = pose2DFiltrada[26];
      const tobilloIzq = pose2DFiltrada[27];
      const tobilloDer = pose2DFiltrada[28];

      const piernasVisibles = (rodillaIzq?.visibility || 0) > 0.45 && (rodillaDer?.visibility || 0) > 0.45;
      const centroCaderaXActual = caderaIzqP && caderaDerP ? (caderaIzqP.x + caderaDerP.x) * 0.5 : null;

      let movPiernas = 0;
      if (piernasVisibles && prevRodillaIzqY !== null && prevRodillaDerY !== null) {
        const dRodIzq = Math.abs((rodillaIzq?.y || 0) - prevRodillaIzqY);
        const dRodDer = Math.abs((rodillaDer?.y || 0) - prevRodillaDerY);
        const dTobIzq =
          (tobilloIzq?.visibility || 0) > 0.30 && prevTobilloIzqY !== null
            ? Math.abs((tobilloIzq?.y || 0) - prevTobilloIzqY)
            : dRodIzq;
        const dTobDer =
          (tobilloDer?.visibility || 0) > 0.30 && prevTobilloDerY !== null
            ? Math.abs((tobilloDer?.y || 0) - prevTobilloDerY)
            : dRodDer;

        movPiernas = (dRodIzq + dRodDer + dTobIzq + dTobDer) * 0.25;
      }

      const dCaderaX =
        centroCaderaXActual !== null && prevCaderaX !== null
          ? Math.abs(centroCaderaXActual - prevCaderaX)
          : 0;

      prevRodillaIzqY = rodillaIzq?.y ?? prevRodillaIzqY;
      prevRodillaDerY = rodillaDer?.y ?? prevRodillaDerY;
      prevTobilloIzqY = tobilloIzq?.y ?? prevTobilloIzqY;
      prevTobilloDerY = tobilloDer?.y ?? prevTobilloDerY;
      prevCaderaX = centroCaderaXActual ?? prevCaderaX;

      const senalCaminata = Math.max(movPiernas * 26, dCaderaX * 18);
      const objetivoCaminata =
        piernasVisibles && senalCaminata > 0.05
          ? THREE.MathUtils.clamp(senalCaminata, 0.45, 1.0)
          : 0.0;

      intensidadCaminata = THREE.MathUtils.lerp(intensidadCaminata, objetivoCaminata, 0.16);
      if (intensidadCaminata > 0.03) {
        faseCaminata += delta * 6.5;
      }

      const sinFase = Math.sin(faseCaminata);
      const cosFase = Math.cos(faseCaminata);
      const rebotePaso = Math.abs(sinFase) * 0.035 * intensidadCaminata;

      rotarHuesoAdaptativo('hips', {
        x: cuerpo.Hips.rotation.x * 0.45,
        y: 0,
        z: 0
      }, 0.12, 0.26, 'YXZ');

      rotarHuesoAdaptativo('spine', {
        x: cuerpo.Spine.x * 0.55 + ondaRespiracion * 0.5 + rebotePaso,
        y: cuerpo.Spine.y * 0.35,
        z: cuerpo.Spine.z * 0.45
      }, 0.14, 0.32, 'YXZ');

      rotarHuesoAdaptativo('chest', {
        x: cuerpo.Spine.x * 0.40 + ondaRespiracion + rebotePaso * 0.7,
        y: cuerpo.Spine.y * 0.30,
        z: cuerpo.Spine.z * 0.35
      }, 0.14, 0.32, 'YXZ');

      brazoIzqActivo = evaluarBrazoActivo(pose2DFiltrada, 13, 15, Boolean(leftHandLandmarks), brazoIzqActivo);
      brazoDerActivo = evaluarBrazoActivo(pose2DFiltrada, 14, 16, Boolean(rightHandLandmarks), brazoDerActivo);

      if (brazoIzqActivo && cuerpo.LeftUpperArm && cuerpo.LeftLowerArm) {
        tiempoSinBrazoIzq = 0;
        rotarHuesoAdaptativo('leftUpperArm', cuerpo.LeftUpperArm, 0.26, 0.58, 'XYZ');
        rotarHuesoAdaptativo('leftLowerArm', cuerpo.LeftLowerArm, 0.28, 0.60, 'XYZ');
      } else {
        tiempoSinBrazoIzq += delta;
        if (tiempoSinBrazoIzq > 0.28) {
          rotarHuesoAdaptativo('leftUpperArm', { x: 0.05, y: 0.05, z: 1.22 }, 0.16, 0.28, 'ZXY');
          rotarHuesoAdaptativo('leftLowerArm', { x: 0.0, y: 0.15, z: 0.12 }, 0.16, 0.28, 'ZXY');
        }
      }

      if (brazoDerActivo && cuerpo.RightUpperArm && cuerpo.RightLowerArm) {
        tiempoSinBrazoDer = 0;
        rotarHuesoAdaptativo('rightUpperArm', cuerpo.RightUpperArm, 0.26, 0.58, 'XYZ');
        rotarHuesoAdaptativo('rightLowerArm', cuerpo.RightLowerArm, 0.28, 0.60, 'XYZ');
      } else {
        tiempoSinBrazoDer += delta;
        if (tiempoSinBrazoDer > 0.28) {
          rotarHuesoAdaptativo('rightUpperArm', { x: 0.05, y: -0.05, z: -1.22 }, 0.16, 0.28, 'ZXY');
          rotarHuesoAdaptativo('rightLowerArm', { x: 0.0, y: -0.15, z: -0.12 }, 0.16, 0.28, 'ZXY');
        }
      }

      const pasoMusloIzq = sinFase * 0.58 * intensidadCaminata;
      const pasoMusloDer = -sinFase * 0.58 * intensidadCaminata;
      const pasoRodillaIzq = -Math.max(0, -cosFase) * 0.72 * intensidadCaminata;
      const pasoRodillaDer = -Math.max(0, cosFase) * 0.72 * intensidadCaminata;

      if (piernasVisibles && cuerpo.LeftUpperLeg && cuerpo.RightUpperLeg) {
        rotarHuesoAdaptativo(
          'leftUpperLeg',
          {
            x: THREE.MathUtils.clamp(pasoMusloIzq, -0.85, 0.85),
            y: 0,
            z: 0.04
          },
          0.18,
          0.42,
          'XYZ'
        );
        rotarHuesoAdaptativo(
          'leftLowerLeg',
          {
            x: THREE.MathUtils.clamp(pasoRodillaIzq, -1.15, 0.0),
            y: 0,
            z: 0
          },
          0.18,
          0.42,
          'XYZ'
        );

        rotarHuesoAdaptativo(
          'rightUpperLeg',
          {
            x: THREE.MathUtils.clamp(pasoMusloDer, -0.85, 0.85),
            y: 0,
            z: -0.04
          },
          0.18,
          0.42,
          'XYZ'
        );
        rotarHuesoAdaptativo(
          'rightLowerLeg',
          {
            x: THREE.MathUtils.clamp(pasoRodillaDer, -1.15, 0.0),
            y: 0,
            z: 0
          },
          0.18,
          0.42,
          'XYZ'
        );
      } else {
        rotarHuesoAdaptativo('leftUpperLeg', { x: 0, y: 0, z: 0.04 }, 0.12, 0.22, 'XYZ');
        rotarHuesoAdaptativo('leftLowerLeg', { x: 0, y: 0, z: 0 }, 0.12, 0.22, 'XYZ');
        rotarHuesoAdaptativo('rightUpperLeg', { x: 0, y: 0, z: -0.04 }, 0.12, 0.22, 'XYZ');
        rotarHuesoAdaptativo('rightLowerLeg', { x: 0, y: 0, z: 0 }, 0.12, 0.22, 'XYZ');
      }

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
        const targetY = THREE.MathUtils.clamp(-deltaY * 1.7 + rebotePaso * 0.5, -0.45, 0.65);
        const targetZ = THREE.MathUtils.clamp(ratioZ * 3.8, -2.0, 2.0);

        currentVrm.scene.position.x = THREE.MathUtils.lerp(currentVrm.scene.position.x, targetX, 0.14);
        currentVrm.scene.position.y = THREE.MathUtils.lerp(currentVrm.scene.position.y, targetY, 0.15);
        currentVrm.scene.position.z = THREE.MathUtils.lerp(currentVrm.scene.position.z, targetZ, 0.12);

        const velocidadLateral = targetX - currentVrm.scene.position.x;
        const giroCuerpo = Math.PI + THREE.MathUtils.clamp(velocidadLateral * 0.35 + (cuerpo.Hips.rotation.y * 0.50), -0.85, 0.85);
        currentVrm.scene.rotation.y = THREE.MathUtils.lerp(currentVrm.scene.rotation.y, giroCuerpo, 0.14);

        shadowRing.position.x = currentVrm.scene.position.x;
        shadowRing.position.z = currentVrm.scene.position.z;
        const escalaSombra = THREE.MathUtils.clamp(1 - currentVrm.scene.position.y * 0.6, 0.5, 1.1);
        shadowRing.scale.set(escalaSombra, escalaSombra, 1);
      }
    }
  }

  if (leftHandLandmarks) {
    tiempoSinManoIzq = 0;
    const manoIzq = Kalidokit.Hand.solve(leftHandLandmarks, 'Left');
    if (manoIzq) {
      rotarHuesoAdaptativo('leftHand', manoIzq.LeftWrist, 0.22, 0.52, 'ZXY');
      ['Thumb', 'Index', 'Middle', 'Ring', 'Little'].forEach((dedo) => {
        ['Proximal', 'Intermediate', 'Distal'].forEach((falange) => {
          const clave = `Left${dedo}${falange}`;
          rotarHuesoAdaptativo(`left${dedo}${falange}`, manoIzq[clave], 0.24, 0.55, 'ZXY');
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
      rotarHuesoAdaptativo('rightHand', manoDer.RightWrist, 0.22, 0.52, 'ZXY');
      ['Thumb', 'Index', 'Middle', 'Ring', 'Little'].forEach((dedo) => {
        ['Proximal', 'Intermediate', 'Distal'].forEach((falange) => {
          const clave = `Right${dedo}${falange}`;
          rotarHuesoAdaptativo(`right${dedo}${falange}`, manoDer[clave], 0.24, 0.55, 'ZXY');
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