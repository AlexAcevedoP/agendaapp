export function getWelcomeMessage({
  nombre,
  usuario,
  contrasena,
}: {
  nombre: string;
  usuario: string;
  contrasena: string;
}) {
  return `Hola, ${nombre} 👋
¡Bienvenido(a) a Clase Alpha! 🎓✨
A partir de ahora, tendrás tus datos de acceso para iniciar este proceso con nosotros.

Aquí tienes tus datos de acceso:

Para la pagina prestadores donde podrás poner: disponibilidad, subir informes y generar cuentas de cobro.

🌐 Plataforma: "https://prestadoresca.web.app"
🔑 Usuario: ${usuario}
🔒 Contraseña: ${contrasena}

Te recuerdo que para la pagina de prestadores primero debes subir solo la documentación obligatoria para que el sistema te deje poner disponibilidad. 

Para la pagina de SISTEVOT donde podrás apoyarnos con las asambleas 

🌐 Plataforma: "app.sistevot.com"
🔑 Usuario: ${usuario}
🔒 Contraseña: ${contrasena}

Te comparto: 

1. Manual de uso para la pagina de prestadores
https://firebasestorage.googleapis.com/v0/b/prestadores-449be.firebasestorage.app/o/Contratos%2FManual%20de%20usuario%20prestadores.pdf?alt=media&token=abb73cb9-a6c0-40aa-9c75-1e6bdd680cae

2. Contrato para que lo firmes y lo subas a la plataforma  https://docuseal.com/d/p4FZYPYa7vy3g7

Si tienes cualquier duda o necesitas ayuda, escríbenos y con gusto te apoyaremos.

¡Nos alegra mucho tenerte con nosotros! 🧡`;
}

export function getMensajeConductor({
  nombre,
  usuario,
  contrasena,
}: {
  nombre: string;
  usuario: string;
  contrasena: string | null;
}) {
  return `Hola, ${nombre} 👋
¡Bienvenido(a) a Clase Alpha! 🚚
Ya tienes acceso a la plataforma de prestadores. Ahí verás las rutas que te asigne logística y registrarás cada entrega y recogida.

🌐 Plataforma: "https://prestadoresca.web.app"
🔑 Usuario: ${usuario}
🔒 Contraseña: ${contrasena ?? "la misma que ya usas en la plataforma"}

Al entrar, abre el menú Rutas.

Si tienes cualquier duda, escríbenos y con gusto te ayudamos.

¡Nos alegra mucho tenerte con nosotros! 🧡`;
}

export function enviarWhatsApp({
  numero,
  nombre,
  usuario,
  contrasena,
}: {
  numero: string;
  nombre: string;
  usuario: string;
  contrasena: string;
}) {
  const mensaje = getWelcomeMessage({ nombre, usuario, contrasena });

  const url = `https://api.whatsapp.com/send?phone=57${numero}&text=${encodeURIComponent(mensaje)}`;

  if (typeof window !== "undefined") {
    window.open(url, "_blank");
  }
}
