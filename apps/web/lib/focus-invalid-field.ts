/**
 * Scroll the first invalid / errored control into view and focus it.
 * Pass ordered field ids (first match wins).
 */
export function focusFirstInvalidField(fieldIds: Array<string | null | undefined>) {
  if (typeof document === 'undefined') return;

  for (const id of fieldIds) {
    if (!id) continue;
    const el = document.getElementById(id);
    if (!el) continue;

    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (typeof (el as HTMLElement).focus === 'function') {
      window.setTimeout(() => {
        (el as HTMLElement).focus({ preventScroll: true });
      }, 180);
    }
    return;
  }
}

/** Prefer native invalid control, else first matching id. */
export function focusFormValidationTarget(
  form: HTMLFormElement | null,
  fallbackFieldIds: Array<string | null | undefined> = [],
) {
  if (typeof document === 'undefined') return;

  const invalid = form?.querySelector<HTMLElement>(
    ':invalid, [aria-invalid="true"], [data-invalid="true"]',
  );
  if (invalid) {
    invalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => {
      invalid.focus({ preventScroll: true });
    }, 180);
    return;
  }

  focusFirstInvalidField(fallbackFieldIds);
}
