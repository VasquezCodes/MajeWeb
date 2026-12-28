// Temas del catálogo y sesiones de las mentorías. Las claves guardadas son estables aunque cambie el texto.
export const PRACTICA = {
  'builder-gel': [
    ['preparacion', 'Preparación de la uña', 'Repasa la anatomía de la uña y los preparadores que usaste en clase.'],
    ['cuticula', 'Trabajo de cutícula', 'Revisa la limpieza y el pulido en una foto de cerca. Anota dónde te costó mantener la precisión.'],
    ['nivelacion', 'Nivelación con builder gel', 'Compara el perfil y el acabado de las uñas desde dos ángulos.'],
    ['foto', 'Fotografía del resultado', 'Elige una foto del antes y otra del después con la misma luz.'],
  ],
  'dual-system': [
    ['base', 'Fundamentos y preparación', 'Identifica la forma de la uña natural y repasa el protocolo que viste con Maje.'],
    ['molde', 'Selección del molde', 'Anota qué cápsula elegiste y cómo se adaptó a la estructura.'],
    ['producto', 'Control del producto', 'Revisa el sellado y marca en tu foto dónde viste burbujas o exceso de producto.'],
    ['forma', 'Forma y acabado', 'Compara la simetría y la curvatura en una vista frontal y otra de perfil.'],
    ['foto', 'Fotografía de tu trabajo', 'Elige la imagen que mejor muestre la estructura y compártela para recibir comentarios.'],
  ],
  'pedicura-pro': [
    ['higiene', 'Preparación e higiene', 'Repasa con tus apuntes las etapas de higiene y la preparación del área de trabajo.'],
    ['tecnica', 'Corte y limpieza', 'Identifica qué parte de la demostración necesitas volver a ver con Maje.'],
    ['spa', 'Protocolo de spa', 'Ordena los pasos de la sesión y anota los productos que usaste.'],
    ['acabado', 'Esmaltado y presentación', 'Compara el acabado de tu práctica con el ejemplo de clase y elige una foto para revisar.'],
  ],
  'vip-presencial': [
    ['objetivo', 'Prepara tu primera sesión', 'Elige la técnica que trabajarás con Maje y guarda una foto de tu punto de partida.'],
    ['sesion-1', 'Primera sesión presencial', 'Apunta las correcciones de Maje y elige un detalle concreto para practicar.'],
    ['sesion-2', 'Segunda sesión presencial', 'Compara tu trabajo en modelo real con tu primera práctica.'],
    ['seguimiento-1', 'Primer seguimiento', 'Prepara una foto y una pregunta para tu llamada de una hora.'],
    ['seguimiento-2', 'Segundo seguimiento', 'Lleva un ejemplo de cómo aplicaste la última corrección.'],
    ['seguimiento-3', 'Tercer seguimiento', 'Revisa con Maje tus resultados y define qué vas a seguir practicando.'],
  ],
  'vip-online': [
    ['ruta', 'Define tu objetivo', 'Elige con Maje tu ruta de técnica o de negocio y marketing. Envíale tu objetivo por el espacio privado.'],
    ['sesion', 'Sesión en vivo', 'Ten a mano tus dudas y un ejemplo de tu trabajo para la llamada de dos horas.'],
    ['seguimiento-1', 'Primer seguimiento', 'Comparte tu primera práctica o el cambio que hiciste en tu negocio antes de la llamada.'],
    ['seguimiento-2', 'Segundo seguimiento', 'Lleva una duda concreta y un ejemplo del avance desde la última sesión.'],
    ['seguimiento-3', 'Tercer seguimiento', 'Compara tus resultados con el objetivo inicial y acuerda con Maje los próximos pasos.'],
  ],
};

export function avance(programa) {
  const pasos = Object.hasOwn(PRACTICA, programa.id) ? PRACTICA[programa.id] : [];
  const hechos = pasos.filter(([id]) => programa.completados?.includes(id)).length;
  return { pasos, hechos, porcentaje: pasos.length ? Math.round(100 * hechos / pasos.length) : 0 };
}
