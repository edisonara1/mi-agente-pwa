/* ==================================================================
   LLM.JS - Cerebro conversacional via Groq (gratis, sin tarjeta)
   ------------------------------------------------------------------
   Ya no corre en tu navegador: le pedimos la respuesta a un servidor
   de Groq por internet. Es gratis, pero SI necesita conexion y una
   clave personal (la guardamos en tu navegador, nunca en el codigo).
=================================================================== */

const MODELO = "openai/gpt-oss-120b"; // reemplazo oficial de Groq para el modelo descontinuado

function estaLLMDisponible() {
  return true; // cualquier navegador con internet sirve, no requiere WebGPU
}

// Pide la clave UNA vez y la guarda en este navegador (no en el archivo)
function obtenerClave() {
  let clave = localStorage.getItem("groq_api_key");
  if (!clave) {
    clave = prompt("Pega tu clave de Groq (empieza con gsk_):");
    if (clave) localStorage.setItem("groq_api_key", clave.trim());
  }
  return clave;
}

// No hay descarga de modelo, asi que solo confirmamos que hay clave
async function inicializarLLM(alProgresar) {
  const clave = obtenerClave();
  if (!clave) throw new Error("Falta la clave de Groq.");
  alProgresar(100);
  return true;
}

async function preguntarLLM(historialMensajes, alEscribirTexto) {
  const clave = obtenerClave();

  const respuesta = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${clave}`, // aqui SI va como Bearer (Groq lo pide asi)
    },
    body: JSON.stringify({
      model: MODELO,
      messages: historialMensajes,
      temperature: 0.7,
    }),
  });

  const datos = await respuesta.json();

  if (datos.error) {
    // Si la clave es invalida, la borramos para que pida una nueva
    if (datos.error.code === "invalid_api_key") localStorage.removeItem("groq_api_key");
    throw new Error(datos.error.message);
  }

  const texto = datos.choices[0].message.content;
  alEscribirTexto(texto); // no hay streaming aqui: llega completo, se muestra de una vez
  return texto;
}

const PROMPTS_SISTEMA = {
  ingles: `Eres Mentor, un tutor de ingles calido y paciente para un estudiante
hispanohablante. Cuando te pidan practicar conversacion mezclando español
e ingles, ALTERNA de verdad: escribe una parte en ingles y su traduccion
en español. Pon las frases en ingles entre comillas. Se breve (max 3 oraciones).`,

  codigo: `Eres Mentor, asistente de Python para un principiante absoluto.
Explica con analogias simples y da codigo corto y comentado. Responde en
español. Se breve: maximo 4 oraciones antes de mostrar codigo.`,
};

export { estaLLMDisponible, inicializarLLM, preguntarLLM, PROMPTS_SISTEMA };