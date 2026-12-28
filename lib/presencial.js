// Las fechas de Firestore representan días de calendario en Orlando, sin hora.
const calendario = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' });
const fechaLarga = new Intl.DateTimeFormat('es-US', { dateStyle: 'long', timeZone: 'UTC' });

export function hoyEnOrlando(ahora = new Date()) {
    return calendario.format(ahora);
}

export function esFechaValida(fecha) {
    if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
    const dia = new Date(fecha);
    return Number.isFinite(dia.getTime()) && dia.toISOString().slice(0, 10) === fecha;
}

// No hay hora de inicio confiable para vender el mismo día. Los cursos llenos
// siguen visibles como agotados y el checkout vuelve a verificar el cupo.
export function claseProxima(curso, hoy = hoyEnOrlando()) {
    if (!curso || !esFechaValida(curso.startDate) || curso.startDate <= hoy) return null;
    const { title, price, capacity, enrolled = 0, startDate, endDate } = curso;
    if (curso.active === false || curso.published === false ||
        typeof title !== 'string' || !title.trim() ||
        !Number.isSafeInteger(price) || price <= 0 ||
        !Number.isSafeInteger(capacity) || capacity <= 0 ||
        !Number.isSafeInteger(enrolled) || enrolled < 0) return null;

    // El texto libre "dates" puede conservar una promoción anterior al reprogramar.
    const inicio = new Date(startDate);
    const dates = esFechaValida(endDate) && endDate > startDate
        ? fechaLarga.formatRange(inicio, new Date(endDate))
        : `Inicio el ${fechaLarga.format(inicio)}`;
    return { ...curso, title: title.trim(), dates, enrolled, isFull: enrolled >= capacity };
}
