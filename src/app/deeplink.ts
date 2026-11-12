/**
 * True when the page was opened with `?new=1` (the dashboard's quick actions), so it can start with
 * its add form open. Clears the flag so a refresh does not reopen the form.
 */
export function openedForNew() {
  const p = new URLSearchParams(window.location.search);
  if (!p.has('new')) return false;
  p.delete('new');
  const rest = p.toString();
  window.history.replaceState(window.history.state, '', window.location.pathname + (rest ? `?${rest}` : ''));
  return true;
}
