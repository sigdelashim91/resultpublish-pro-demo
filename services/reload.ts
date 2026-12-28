// After an update, an open page may ask for a file that no longer exists. Load the new page once; a second failure within a minute is a real fault and is shown.
export function reloadOnce() {
  const last = Number(sessionStorage.getItem('rp_reloaded') || 0);
  if (Date.now() - last < 60000) return false;
  sessionStorage.setItem('rp_reloaded', String(Date.now()));
  window.location.reload();
  return true;
}
