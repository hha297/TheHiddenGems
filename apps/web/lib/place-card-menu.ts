const EVENT = 'hiddengems:place-card-menu';

type PlaceCardMenuDetail = { id: string };

/** Announce that this card's overflow menu opened — others should close. */
export function announcePlaceCardMenuOpen(placeId: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<PlaceCardMenuDetail>(EVENT, { detail: { id: placeId } }),
  );
}

/** Close local menu when another PlaceCard opens its menu. */
export function subscribePlaceCardMenuOpen(
  placeId: string,
  onOtherOpen: () => void,
): () => void {
  if (typeof window === 'undefined') return () => undefined;

  const handler = (event: Event) => {
    const detail = (event as CustomEvent<PlaceCardMenuDetail>).detail;
    if (detail?.id && detail.id !== placeId) onOtherOpen();
  };

  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
