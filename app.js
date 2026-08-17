/* ==================================================================
   APP.JS - Motor local (sin API de pago, sin claves que proteger)
=================================================================== */

const chat = document.getElementById("chat");
const inputTexto = document.getElementById("input-texto");
const btnEnviar = document.getElementById("btn-enviar");
const btnMic = document.getElementById("btn-mic");
const modoActualTexto = document.getElementById("modo-actual");
const botonesModo = document.querySelectorAll(".modo-btn");

// Guardamos aqui las funciones de llm.js una vez que las importemos
let llm = null;

const agente = {
  modo: "ingles",
  historial: [],
  ultimaFraseObjetivo: "",
  iaLista: false,
  historialLLM: [], // conversacion en formato {role, content} para el modelo
};

// --------------------------------------------------------------
// UI: mensajes, carga, audio (igual que antes, sin cambios)
// --------------------------------------------------------------
function agregarMensaje(texto, autor, opciones = {}) {
  const burbuja = document.createElement("div");
  burbuja.classList.add("burbuja", autor);

  if (opciones.fraseDestacada) {
    const introTexto = document.createElement("span");
    introTexto.textContent = texto;
    burbuja.appendChild(introTexto);

    const destacada = document.createElement("span");
    destacada.classList.add("frase-destacada");
    destacada.textContent = `"${opciones.fraseDestacada}"`;
    burbuja.appendChild(destacada);
  } else {
    burbuja.textContent = texto;
  }

  if (autor === "agente" && opciones.textoIngles) {
    const contenedorBotones = document.createElement("div");
    contenedorBotones.style.display = "flex";
    contenedorBotones.style.gap = "8px";
    contenedorBotones.style.marginTop = "10px";

    const btnAudio = document.createElement("button");
    btnAudio.classList.add("btn-escuchar");
    btnAudio.textContent = "🔊 Escuchar";
    btnAudio.addEventListener("click", () => hablar(opciones.textoIngles));
    contenedorBotones.appendChild(btnAudio);

    burbuja.appendChild(contenedorBotones);
  }

  chat.appendChild(burbuja);
  agente.historial.push({ autor, texto });
  chat.scrollTop = chat.scrollHeight;
  return burbuja;
}

function mostrarCargando() {
  const burbuja = document.createElement("div");
  burbuja.classList.add("burbuja", "agente", "cargando");
  burbuja.innerHTML = "<span></span><span></span><span></span>";
  chat.appendChild(burbuja);
  chat.scrollTop = chat.scrollHeight;
  return burbuja;
}

function hablar(texto) {
  const utterance = new SpeechSynthesisUtterance(texto);
  utterance.lang = "en-US";
  utterance.rate = 0.9;
  window.speechSynthesis.speak(utterance);
}

// --------------------------------------------------------------
// TRADUCCION RAPIDA (gratis, sin registro) - la usamos como
// respaldo confiable cuando el modelo local no esta disponible
// o todavia se esta descargando.
// --------------------------------------------------------------
async function traducir(texto, de = "es", hacia = "en") {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(texto)}&langpair=${de}|${hacia}`;
  try {
    const respuesta = await fetch(url);
    const datos = await respuesta.json();
    return datos.responseData.translatedText;
  } catch (error) {
    console.error("Error traduciendo:", error);
    return null;
  }
}

// --------------------------------------------------------------
// CEREBRO LOCAL: cargamos llm.js solo cuando hace falta
// --------------------------------------------------------------
async function prepararIA() {
  if (!llm) {
    llm = await import("./llm.js");
  }

  if (!llm.estaLLMDisponible()) {
    agente.iaLista = false;
    return false;
  }

  if (agente.iaLista) return true; // ya estaba cargada

  const burbujaProgreso = agregarMensaje(
    "Activando el cerebro de IA local (descarga unica, puede tardar unos minutos la primera vez)...",
    "agente"
  );

  try {
    await llm.inicializarLLM((porcentaje) => {
      burbujaProgreso.textContent = `Descargando modelo de IA: ${porcentaje}%`;
    });
    burbujaProgreso.textContent = "¡Listo! Ya puedes hablarme con libertad.";
    agente.iaLista = true;
    return true;
  } catch (error) {
    console.error("No se pudo cargar el modelo local:", error);
    burbujaProgreso.textContent =
      "No pude activar la IA local en este dispositivo. Seguire ayudandote en modo simple.";
    agente.iaLista = false;
    return false;
  }
}

// --------------------------------------------------------------
// RECONOCIMIENTO DE VOZ Y EVALUACION DE PRONUNCIACION
// (tu logica original, sin cambios: funciona bien)
// --------------------------------------------------------------
function iniciarReconocimientoVoz() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    alert("Tu navegador no soporta reconocimiento de voz nativo. Usa el microfono del teclado como alternativa.");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "en-US";
  recognition.interimResults = false;

  btnMic.classList.add("escuchando");
  agregarMensaje("Escuchando tu pronunciacion en ingles...", "agente");
  recognition.start();

  recognition.onresult = (event) => {
    const textoCapturado = event.results[0][0].transcript;
    btnMic.classList.remove("escuchando");
    agregarMensaje(`Dijiste: "${textoCapturado}"`, "usuario");

    if (agente.ultimaFraseObjetivo) {
      const similitud = calcularSimilitud(
        textoCapturado.toLowerCase(),
        agente.ultimaFraseObjetivo.toLowerCase()
      );
      const porcentaje = Math.round(similitud * 100);
      agregarMensaje(
        `Precision: ${porcentaje}%. ${porcentaje > 80 ? "¡Excelente! 🌟" : "Buen intento, sigue practicando."}`,
        "agente"
      );
    } else {
      agregarMensaje(
        "Aun no tengo una frase objetivo para comparar. Pideme una frase para practicar primero.",
        "agente"
      );
    }
  };

  recognition.onerror = () => {
    btnMic.classList.remove("escuchando");
    agregarMensaje("No pude capturar bien el audio.", "agente");
  };

  recognition.onspeechend = () => {
    recognition.stop();
    btnMic.classList.remove("escuchando");
  };
}

function calcularSimilitud(str1, str2) {
  let longer = str1, shorter = str2;
  if (str1.length < str2.length) { longer = str2; shorter = str1; }
  const longerLength = longer.length;
  if (longerLength === 0) return 1.0;
  return (longerLength - editarDistancia(longer, shorter)) / parseFloat(longerLength);
}

function editarDistancia(s1, s2) {
  s1 = s1.toLowerCase(); s2 = s2.toLowerCase();
  const costs = [];
  for (let i = 0; i <= s1.length; i++) {
    let lastValue = i;
    for (let j = 0; j <= s2.length; j++) {
      if (i === 0) { costs[j] = j; }
      else {
        if (j > 0) {
          let newValue = costs[j - 1];
          if (s1.charAt(i - 1) !== s2.charAt(j - 1)) {
            newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
          }
          costs[j - 1] = lastValue;
          lastValue = newValue;
        }
      }
    }
    if (i > 0) costs[s2.length] = lastValue;
  }
  return costs[s2.length];
}

// --------------------------------------------------------------
// RESPUESTA DEL AGENTE: IA local si esta lista, si no, modo simple
// --------------------------------------------------------------
async function responder(mensajeUsuario) {
  const iaDisponible = await prepararIA();

  // --- Camino A: la IA local esta lista -> conversacion real ---
  if (iaDisponible && agente.iaLista) {
    const burbujaRespuesta = mostrarCargando();

    agente.historialLLM.push({ role: "user", content: mensajeUsuario });
    const promptSistema = llm.PROMPTS_SISTEMA[agente.modo];
    const mensajesParaModelo = [
      { role: "system", content: promptSistema },
      ...agente.historialLLM.slice(-6), // solo los ultimos turnos, para que sea rapido
    ];

    let textoFinal = "";
    try {
      textoFinal = await llm.preguntarLLM(mensajesParaModelo, (parcial) => {
        burbujaRespuesta.classList.remove("cargando");
        burbujaRespuesta.innerHTML = "";
        burbujaRespuesta.textContent = parcial;
        chat.scrollTop = chat.scrollHeight;
      });
    } catch (error) {
      console.error(error);
      burbujaRespuesta.textContent = "Tuve un problema pensando la respuesta, intenta de nuevo.";
      return;
    }

    agente.historialLLM.push({ role: "assistant", content: textoFinal });
    agente.historial.push({ autor: "agente", texto: textoFinal });

    // Si la respuesta trae una frase en ingles entre comillas, la
    // guardamos como "frase objetivo" para el boton de microfono
    const coincidencia = textoFinal.match(/"([^"]+)"/);
    if (coincidencia) {
      agente.ultimaFraseObjetivo = coincidencia[1];

      const btnAudio = document.createElement("button");
      btnAudio.classList.add("btn-escuchar");
      btnAudio.textContent = "🔊 Escuchar";
      btnAudio.style.marginTop = "10px";
      btnAudio.addEventListener("click", () => hablar(coincidencia[1]));
      burbujaRespuesta.appendChild(btnAudio);
    }

    return;
  }

  // --- Camino B: sin IA local (dispositivo no compatible) ---
  // Usamos traduccion simple como respaldo confiable, sin costo.
  if (agente.modo === "ingles") {
    const burbujaCargando = mostrarCargando();
    const traduccion = await traducir(mensajeUsuario, "es", "en");
    chat.removeChild(burbujaCargando);

    if (traduccion) {
      agente.ultimaFraseObjetivo = traduccion;
      agregarMensaje("Se dice:", "agente", {
        fraseDestacada: traduccion,
        textoIngles: traduccion,
      });
    } else {
      agregarMensaje("No pude traducir eso, revisa tu conexion a internet.", "agente");
    }
  } else {
    agregarMensaje(
      "Tu dispositivo no soporta el modo de IA local para ayuda de codigo (necesita WebGPU / iOS 18+). Puedo seguir ayudandote con el modo ingles mientras tanto.",
      "agente"
    );
  }
}

// --------------------------------------------------------------
// EVENTOS
// --------------------------------------------------------------
function manejarEnvio() {
  const texto = inputTexto.value.trim();
  if (texto === "") return;

  agregarMensaje(texto, "usuario");
  inputTexto.value = "";
  responder(texto);
}

btnEnviar.addEventListener("click", manejarEnvio);
inputTexto.addEventListener("keydown", (evento) => {
  if (evento.key === "Enter") manejarEnvio();
});

btnMic.addEventListener("click", iniciarReconocimientoVoz);

botonesModo.forEach((boton) => {
  boton.addEventListener("click", () => {
    botonesModo.forEach((b) => {
      b.classList.remove("activo");
      b.setAttribute("aria-selected", "false");
    });
    boton.classList.add("activo");
    boton.setAttribute("aria-selected", "true");

    agente.modo = boton.dataset.modo;
    document.body.classList.toggle("modo-codigo", agente.modo === "codigo");

    modoActualTexto.innerHTML =
      '<span class="punto-activo"></span>Modo ' +
      (agente.modo === "ingles" ? "ingles" : "codigo");
  });
});

agregarMensaje(
  "¡Hola! Soy Mentor. Escribeme lo que quieras (por ejemplo: 'dame una frase para practicar' o 'como se dice buenos dias'). Todo corre localmente, sin costo.",
  "agente"
);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js");
  });
}
