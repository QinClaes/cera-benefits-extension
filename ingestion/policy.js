import { Temporal } from 'temporal-polyfill';

export const REFRESH_TIME_ZONE = 'Europe/Brussels';
export const SOURCE_POLICY_VERSION = 2;
export const MAGAZINES = Object.freeze(['CeraSelect', 'Enjoy']);

export function magazineFamily(candidate) {
  try {
    const url = new URL(candidate);
    if (url.origin !== 'https://magazines.cera.coop' || url.username || url.password || url.port) return null;
    return MAGAZINES.find((family) => url.pathname.startsWith(`/${family}/NL/`)) ?? null;
  } catch { return null; }
}

export function allowedSource(source) {
  try {
    const url = new URL(source.url);
    return source.type === 'magazine' || url.hostname === 'magazines.cera.coop'
      ? magazineFamily(source.url) !== null
      : true;
  } catch { return false; }
}

function latestMagazineDate(family, date) {
  const months = family === 'CeraSelect' ? [3, 9] : family === 'Enjoy' ? [5] : null;
  if (!months) throw new Error('Excluded magazine family');
  const dates = [date.year - 1, date.year].flatMap((year) => months.map((month) => {
    const first = Temporal.PlainDate.from({ year, month, day: 1 });
    return first.with({ day: first.daysInMonth });
  }));
  return dates.filter((d) => Temporal.PlainDate.compare(d, date) <= 0).at(-1);
}

export function refreshPlan({ now = new Date().toISOString(), lastSuccess = {} } = {}) {
  const current = Temporal.Instant.from(now);
  const local = current.toZonedDateTimeISO(REFRESH_TIME_ZONE);
  const date = local.toPlainDate();
  const webshopLast = lastSuccess.webshop && Temporal.Instant.from(lastSuccess.webshop);
  const webshopNext = webshopLast?.toZonedDateTimeISO(REFRESH_TIME_ZONE).add({ days: 7 }).toInstant();
  const webshop = { due: !webshopNext || Temporal.Instant.compare(current, webshopNext) >= 0, lastSuccessAt: lastSuccess.webshop ?? null, nextDueAt: webshopNext?.toString() ?? current.toString() };
  const magazines = Object.fromEntries(MAGAZINES.map((family) => {
    const slot = latestMagazineDate(family, date);
    const slotInstant = slot.toZonedDateTime(REFRESH_TIME_ZONE).toInstant();
    const last = lastSuccess[family] && Temporal.Instant.from(lastSuccess[family]);
    const due = !last || Temporal.Instant.compare(last, slotInstant) < 0;
    const futureDates = [date.year, date.year + 1].flatMap((year) => (family === 'CeraSelect' ? [3, 9] : [5]).map((month) => {
      const first = Temporal.PlainDate.from({ year, month, day: 1 });
      return first.with({ day: first.daysInMonth });
    }));
    const next = futureDates.find((d) => Temporal.PlainDate.compare(d, date) > 0);
    return [family, { due, lastSuccessAt: lastSuccess[family] ?? null, latestScheduledDate: slot.toString(), nextScheduledDate: next.toString() }];
  }));
  return { timeZone: REFRESH_TIME_ZONE, webshop, magazines };
}
