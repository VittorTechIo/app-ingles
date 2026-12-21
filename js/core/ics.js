// Lembretes de estudo como arquivo de calendário (.ics), sem servidor.
// O iPhone abre o arquivo e oferece "Adicionar tudo" ao Calendário, com alarme.

const DAY_CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

function pad(n) { return String(n).padStart(2, '0'); }

function esc(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

// Dobra linhas longas como o padrão manda (75 caracteres).
function fold(line) {
  const out = [];
  let s = line;
  while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); }
  out.push(s);
  return out.join('\r\n');
}

// days: lista de 0 a 6 (0 = segunda ... 6 = domingo). time: 'HH:MM'. startDate: 'AAAA-MM-DD'.
export function makeIcs({ days, time, durationMin = 60, startDate, alarmMinBefore = 0, appUrl = '', backupReminder = true, uidSeed = 'app-ingles' }) {
  if (!days || !days.length) throw new Error('Escolha pelo menos um dia.');
  if (!/^\d{2}:\d{2}$/.test(time)) throw new Error('Horário inválido.');
  const [hh, mm] = time.split(':').map(Number);
  const [y, m, d] = startDate.split('-').map(Number);
  const start = new Date(y, m - 1, d, hh, mm);
  // Primeiro dia escolhido a partir da data de início.
  for (let i = 0; i < 7; i++) {
    const dow = (start.getDay() + 6) % 7;
    if (days.includes(dow)) break;
    start.setDate(start.getDate() + 1);
  }
  const end = new Date(start.getTime() + durationMin * 60000);
  const fmt = (dt) => `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(dt.getMinutes())}00`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const byday = [...days].sort().map((i) => DAY_CODES[i]).join(',');
  const desc = 'Sua sessão de hoje já está montada no app. Sem pressa: se não der hoje, o app só continua de onde parou.' + (appUrl ? `\n${appUrl}` : '');

  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//app-ingles//lembretes//PT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uidSeed}-estudo-${stamp}@app-ingles`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${byday}`,
    `SUMMARY:${esc('Inglês: vamos estudar hoje? 📘')}`,
    `DESCRIPTION:${esc(desc)}`,
    ...(appUrl ? [`URL:${appUrl}`] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc('Hora do inglês')}`, `TRIGGER:-PT${Math.max(0, alarmMinBefore)}M`, 'END:VALARM',
    'END:VEVENT',
  ];
  if (backupReminder) {
    // Domingo às 20h: lembrete do backup semanal.
    const sun = new Date(y, m - 1, d, 20, 0);
    while ((sun.getDay() + 6) % 7 !== 6) sun.setDate(sun.getDate() + 1);
    const sunEnd = new Date(sun.getTime() + 10 * 60000);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uidSeed}-backup-${stamp}@app-ingles`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${fmt(sun)}`,
      `DTEND:${fmt(sunEnd)}`,
      'RRULE:FREQ=WEEKLY;BYDAY=SU',
      `SUMMARY:${esc('App de inglês: exportar backup 💾')}`,
      `DESCRIPTION:${esc('Abra o app > Mais > Backup > Exportar backup. Leva 1 minuto.')}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc('Backup do app de inglês')}`, 'TRIGGER:-PT0M', 'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
