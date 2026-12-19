export const E = {
  pepeking: '<:4hvpepeking:1571027204350021775>',
  money: '<:catmoney:1571278516589297724>',
  cute: '<:02:1571278029609762826>',
  boost: '<:booster:1571278529239195730>',
  rage: '<:l7srage:1571278004016123944>',
  bored: '<:bbpfgomordredbor:1571279325729267725>',
  saitama: '<:SaitamaOk:1571026589121257633>',
  sad: '<:sadking:1571279319358120006>',
  boom: '<:whenyoucanthandl:1571277992678789233>',
  fire: '<a:fire:1571027222192595026>',
  alarm: '<a:Alarm:1571278014275387492>',
};

export const pick = arr => arr[Math.floor(Math.random() * arr.length)];

export const lines = {
  ban: [
    `${E.rage} Se acabó el paseo, {t} se fue a la sombra.`,
    `${E.boom} {t} explotó y no volvió. Adiós.`,
    `${E.pepeking} {t} despertó al rey equivocado.`,
  ],
  kick: [
    `${E.saitama} {t} salió por la puerta. Desinteresado total.`,
    `${E.bored} {t} ya aburría. Fuera.`,
  ],
  mute: [
    `${E.cute} {t} se queda calladito un rato. Qué tierno.`,
    `${E.sad} {t} no puede hablar. Aguante.`,
  ],
  purge: [
    `${E.fire} {n} mensajes convertidos en ceniza azul.`,
    `${E.boom} Limpieza: {n} mensajes borrados.`,
  ],
  lock: [`${E.alarm} Canal cerrado. Nadie entra.`, `${E.pepeking} Candado puesto, a dormir.`],
  unlock: [`${E.cute} Canal abierto, pasen.`, `${E.money} Todo abierto otra vez.`],
  ok: [`${E.pepeking} Listo, hecho.`, `${E.cute} Hecho con cariño.`],
  nope: [`${E.bored} No se pudo.`, `${E.sad} Algo falló, ni idea.`],
  hola: [
    `${E.cute} Holaaa, ¿qué se te ofrece?`,
    `${E.pepeking} Aquí ando, dime.`,
    `${E.money} Buenos días, tardes o noches. Lo que sea.`,
  ],
  ping: [`${E.boom} Vivo y coleando.`, `${E.fire} Aquí sigo, ardiendo.`],
  raid: [
    `**RAID DETECTADO** — {n} entradas en {s}s.`,
    `**OLEADA** — {n} cuentas en {s}s.`,
  ],
};