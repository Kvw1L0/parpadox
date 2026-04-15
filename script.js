import { FaceLandmarker, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0";

const video = document.getElementById('webcam');
const timerDisplay = document.getElementById('timer');
const messageDisplay = document.getElementById('message');
const overlay = document.getElementById('status-overlay');

let faceLandmarker;
let isTracking = false;
let startTime = null;
let elapsedTime = 0;
const TARGET_TIME = 60; // 60 segundos
let lastVideoTime = -1;
let animationId;

// 1. Inicializar MediaPipe
async function initMediaPipe() {
    const filesetResolver = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
    );
    faceLandmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
            delegate: "GPU"
        },
        outputFaceBlendshapes: true,
        runningMode: "VIDEO",
        numFaces: 1
    });
    
    startCamera();
}

// 2. Encender la cámara
function startCamera() {
    navigator.mediaDevices.getUserMedia({ video: true }).then((stream) => {
        video.srcObject = stream;
        video.addEventListener("loadeddata", predictWebcam);
        overlay.style.display = "none";
    }).catch((err) => {
        console.error("Error accediendo a la cámara", err);
        overlay.innerText = "ERROR DE CÁMARA";
    });
}

// 3. Bucle de predicción (Se ejecuta en cada frame)
async function predictWebcam() {
    let nowInMs = Date.now();
    
    if (video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        const results = faceLandmarker.detectForVideo(video, nowInMs);
        
        checkGaze(results);
    }
    
    // Solo continuar si no hemos llegado a 60 segundos
    if (elapsedTime < TARGET_TIME) {
        animationId = window.requestAnimationFrame(predictWebcam);
    }
}

// 4. Lógica de validación de la mirada
function checkGaze(results) {
    if (results.faceLandmarks.length > 0 && results.faceBlendshapes.length > 0) {
        const blendshapes = results.faceBlendshapes[0].categories;
        
        // Buscamos si los ojos están mirando muy a los lados o cerrados
        // Puedes ajustar estos umbrales (0.0 a 1.0) para hacerlo más o menos estricto
        const lookingAway = blendshapes.some(shape => {
            const isEyeMovement = shape.categoryName.includes('eyeLook');
            return isEyeMovement && shape.score > 0.65; // Sensibilidad del desvío
        });

        if (!lookingAway) {
            // Está mirando a la pantalla
            if (!isTracking) {
                isTracking = true;
                startTime = Date.now() - (elapsedTime * 1000);
                messageDisplay.innerText = "¡MANTÉN LA MIRADA!";
                messageDisplay.className = "message status-tracking";
            }
            updateTimer();
        } else {
            // Apartó la mirada
            penalize();
        }
    } else {
        // No se detecta rostro (se fue de la pantalla)
        penalize();
    }
}

// 5. Manejo del tiempo y penalizaciones
function penalize() {
    if (isTracking) {
        isTracking = false;
        messageDisplay.innerText = "¡MIRADA DESVIADA! TIEMPO PAUSADO";
        messageDisplay.className = "message status-lost";
        // Si quieres que el BTL sea extremo y se reinicie a cero, descomenta la siguiente línea:
        // elapsedTime = 0; timerDisplay.innerText = "00.00"; 
    }
}

function updateTimer() {
    if (isTracking) {
        elapsedTime = (Date.now() - startTime) / 1000;
        
        if (elapsedTime >= TARGET_TIME) {
            elapsedTime = TARGET_TIME;
            timerDisplay.innerText = elapsedTime.toFixed(2);
            triggerWin();
        } else {
            timerDisplay.innerText = elapsedTime.toFixed(2).padStart(5, '0');
        }
    }
}

function triggerWin() {
    isTracking = false;
    messageDisplay.innerText = "¡RETO COMPLETADO! ERES UN ANIMAL.";
    messageDisplay.className = "message status-win";
    // Aquí puedes disparar la lógica para guardar el lead, imprimir el ticket, o lanzar la API
}

// Iniciar todo
initMediaPipe();
