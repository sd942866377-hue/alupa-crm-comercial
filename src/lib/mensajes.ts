import type { Cliente } from "@/components/crm/data";
import { soles, TZ } from "@/lib/crm";

export function saludo(d = new Date()) {
  const h = Number(d.toLocaleString("en-US", { timeZone: TZ, hour: "numeric", hour12: false })) % 24;
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

const TITULOS = /^(señora|señor|señorita|sra\.?|sr\.?|srta\.?|don|doña|miss)$/i;

export function primerNombre(nombre: string) {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  const p = partes.find((x) => !TITULOS.test(x)) ?? "";
  return p ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : "";
}

/** Si el nombre empieza con señor/señora/señorita, se le habla de usted. */
export function tratoSugerido(nombre: string): Trato {
  const p = nombre.trim().split(/\s+/)[0] ?? "";
  return TITULOS.test(p) ? "usted" : "tu";
}

export type Trato = "tu" | "usted";
export type Plantilla = { id: string; titulo: string; texto: string };

/** Fecha corta con el día: "jueves 19". */
function diaVisita(d: string | null) {
  if (!d) return null;
  const f = new Date(d.length === 10 ? `${d}T12:00:00-05:00` : d);
  return f.toLocaleDateString("es-PE", { timeZone: TZ, weekday: "long", day: "numeric" });
}

/**
 * Mensajes listos para WhatsApp, con el estilo de Henry: saludo según la hora,
 * negritas, emoticones, "hogar o negocio" y dos opciones de horario.
 * Tú los revisas, los cambias si quieres y los envías desde WhatsApp.
 */
export function plantillas(c: Cliente, trato: Trato = tratoSugerido(c.nombre_apellido)): Plantilla[] {
  const u = trato === "usted";
  const nombre = (() => {
    const n = primerNombre(c.nombre_apellido);
    if (!n) return "";
    const t = (c.nombre_apellido.trim().split(/\s+/)[0] ?? "").toLowerCase();
    const titulo = /^(señora|sra\.?|doña)$/.test(t) ? "señora " : /^(señorita|srta\.?|miss)$/.test(t) ? "señorita " : /^(señor|sr\.?|don)$/.test(t) ? "señor " : "";
    return ` *${titulo}${n}*`;
  })();
  const s = saludo();
  const dia = diaVisita(c.proxima_accion);
  const monto = c.monto_cotizacion ? ` de *${soles(c.monto_cotizacion)}*` : "";

  // Palabras que cambian con tú / usted
  const w = u
    ? { sabias: "¿Sabía", tu: "Su", estes: "esté", tienes: "Tiene", te: "le", encontraras: "encontrará", saludarte: "saludarla", ti: "usted", revisaste: "revisó", pudiste: "pudo", avisas: "Me avisa", quieres: "desea", tuyo: "suyo" }
    : { sabias: "¿Sabías", tu: "Tu", estes: "estés", tienes: "Tienes", te: "te", encontraras: "encontrarás", saludarte: "saludarte", ti: "ti", revisaste: "revisaste", pudiste: "pudiste", avisas: "Me avisas", quieres: "quieres", tuyo: "tuyo" };

  const beneficios = [
    "✅ *Monitoreo profesional 24/7*",
    "✅ Cámaras y alarmas inteligentes",
    `✅ App para verlo desde donde ${w.estes} 📲`,
    "✅ Cobertura *MAPFRE*: S/ 7,000 ante robo y S/ 10,000 ante incendio 🔥",
    "✅ Más de *50 años* respaldando a bancos y grandes cadenas",
  ].join("\n");
  const paginas = `🌐 www.henrycurto.es\n🌐 camaras.henrycurto.es\nAhí ${w.encontraras} más información 📲`;

  return [
    {
      id: "primer",
      titulo: "1er impacto",
      texto: [
        `${s}${nombre} 👋 un gusto ${w.saludarte}, soy Henry de *Prosegur* 🛡️`,
        `*${w.sabias} que un negocio es asaltado cada pocas horas en Lima Norte?* 😨`,
        "Muchos se enteran cuando ya es tarde.",
        `${w.tu} *hogar o negocio* puede estar *protegido las 24 horas*, incluso sin estar ahí.`,
        "Cada vez más negocios de la zona confían en Prosegur:",
        beneficios,
        paginas,
        `¿${w.tienes} oportunidad *hoy* o *mañana* para coordinar una visita? 🗓️`,
        "Quedo a la espera 😊",
      ].join("\n"),
    },
    {
      id: "segundo",
      titulo: "2do impacto: visita",
      texto: [
        `${s}${nombre} 👋 soy Henry de *Prosegur* 🛡️`,
        `${u ? "Le escribo" : "Te escribo"} para coordinar la *visita gratuita e informativa* sobre la propuesta de seguridad para ${u ? "su" : "tu"} *hogar o negocio* 📋`,
        `¿${w.tienes} oportunidad de que ${w.te} visite *hoy por la tarde* o *mañana por la mañana*? 🗓️`,
        `${w.avisas} cuál ${u ? "le" : "te"} acomoda más, quedo a la espera 😊`,
      ].join("\n"),
    },
    {
      id: "insistir",
      titulo: "No respondió",
      texto: [
        `${s}${nombre} 👋 soy Henry de *Prosegur*, otra vez por acá 😊`,
        "Sé que a veces el día se complica y los mensajes se pasan por alto, no hay problema 🙌",
        `Quería insistir un poco porque de verdad creo que la propuesta ${u ? "le" : "te"} puede interesar: proteger ${u ? "su" : "tu"} *hogar o negocio* las 24 horas, con el respaldo de la empresa de seguridad más importante del Perú 🛡️`,
        `¿${w.tienes} un ratito *hoy* o *mañana* para que ${u ? "se lo" : "te lo"} cuente en persona? 🗓️`,
        `Quedo atento, con gusto espero ${u ? "su" : "tu"} respuesta 😊`,
      ].join("\n"),
    },
    {
      id: "confirmar",
      titulo: "Confirmar visita",
      texto: [
        `${s}${nombre} 👋 ${u ? "le saluda" : "te saluda"} Henry de *Prosegur* 🛡️`,
        dia
          ? `${u ? "Le confirmo" : "Te confirmo"} nuestra visita del *${dia}* sobre la propuesta de seguridad para ${u ? "su" : "tu"} *hogar o negocio* 🗓️`
          : `${u ? "Le escribo" : "Te escribo"} para confirmar nuestra visita sobre la propuesta de seguridad para ${u ? "su" : "tu"} *hogar o negocio* 🗓️`,
        `¿${u ? "Le" : "Te"} acomoda más en la *mañana* o en la *tarde*?`,
        `La visita dura *10 a 15 minutos*, es *gratuita* y sin compromiso, y con ello ${u ? "le" : "te"} preparo una *propuesta a ${u ? "su" : "tu"} medida* 😊`,
        `Por favor ${u ? "envíeme su" : "envíame tu"} *ubicación* 📍 para llegar sin problema.`,
        "Quedo a la espera 🙌",
      ].join("\n"),
    },
    {
      id: "cotizacion",
      titulo: "Cotización enviada",
      texto: [
        `${s}${nombre} 👋 ${u ? "le saluda" : "te saluda"} Henry de *Prosegur* 🛡️`,
        `${u ? "Le escribo" : "Te escribo"} porque, como quedamos, ya ${u ? "le" : "te"} envié la cotización${monto} 📋`,
        `Quería saber si ${w.pudiste} revisarla: si ${w.quieres} afinar algún detalle, o ${u ? "prefiere" : "prefieres"} que lo conversemos en persona 🙌`,
        "Aquí está el catálogo con todos los equipos:",
        "🛒 catalogo.henrycurto.es",
        `¿${w.tienes} un momento *hoy* o *mañana*? 🗓️`,
        `Quedo a la espera de ${u ? "sus" : "tus"} comentarios 😊`,
      ].join("\n"),
    },
    {
      id: "cotizacion-insistir",
      titulo: "Cotización sin respuesta",
      texto: [
        `${s}${nombre} 👋 soy Henry de *Prosegur*, otra vez por acá 😊`,
        "Sé que a veces el día se complica y los mensajes se pasan por alto, no hay problema 🙌",
        `Como ya ${w.revisaste} la cotización${monto}, me encantaría resolver cualquier duda o ver cómo la ajustamos a ${u ? "su" : "tu"} *hogar o negocio* 📋`,
        "🛒 catalogo.henrycurto.es",
        `¿${w.tienes} un ratito *hoy* o *mañana* para conversarlo? 🗓️`,
        "Quedo atento 😊",
      ].join("\n"),
    },
    {
      id: "no-contesta",
      titulo: "No contestó la llamada",
      texto: [
        `${s}${nombre} 👋 ${u ? "le saluda" : "te saluda"} Henry de *Prosegur* 🛡️`,
        `${u ? "Le estuve llamando" : "Te estuve llamando"} para conversar sobre la seguridad de ${u ? "su" : "tu"} *hogar o negocio* 📞`,
        `¿${u ? "Le" : "Te"} parece si ${u ? "le" : "te"} llamo *hoy por la tarde* o *mañana por la mañana*? 🗓️`,
        `${w.avisas} cuál ${u ? "le" : "te"} acomoda más 😊`,
      ].join("\n"),
    },
    {
      id: "respuesta-corta",
      titulo: "Respuesta corta",
      texto: `Perfecto${nombre.replace(/\*/g, "")}, quedo a la espera de ${u ? "sus" : "tus"} comentarios 😊`,
    },
  ];
}
