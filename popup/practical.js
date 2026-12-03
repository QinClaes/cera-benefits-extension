const LABELS = {
  dates_summary: 'Datum · korte bronvermelding', dates_description: 'Datum en gebruiksperiode · brontekst',
  delivery_summary: 'Levering · korte bronvermelding', delivery_description: 'Levering en gebruik · brontekst',
  location_summary: 'Locatie · korte bronvermelding', location_description: 'Locatie · brontekst',
};

export function practicalDetails(offer) {
  const list = document.createElement('dl');
  list.className = 'practical';
  for (const entry of offer.practical ?? []) {
    const label = document.createElement('dt');
    label.textContent = LABELS[entry.field];
    const wording = document.createElement('dd');
    // Date text can describe pickup, visits, exclusions or multiple variants.
    // Keep it as source wording, never HTML or a positive availability claim.
    wording.textContent = entry.text;
    list.append(label, wording);
  }
  return list;
}
