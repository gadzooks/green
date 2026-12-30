/**
 * Installs the service worker and moves an open app onto a new version by itself. Without
 * this, the saved old version keeps showing until the second reload after a deploy.
 */
export function keepUpdated() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  const { serviceWorker } = navigator;
  // On a first visit the worker also takes control, but the page is already current.
  const wasControlled = serviceWorker.controller !== null;
  let outdated = false;

  // Never reload over something being typed. It happens on a later return to the app.
  const reloadIfIdle = () => {
    if (outdated && !document.querySelector("form")) location.reload();
  };
  serviceWorker.addEventListener("controllerchange", () => {
    outdated = wasControlled;
    reloadIfIdle();
  });

  serviceWorker.register("/sw.js").then((registration) => {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;
      reloadIfIdle();
      // Home Screen apps can stay open for days, so look for a new version on each return.
      registration.update().catch(() => {});
    });
  }).catch(() => {});
}
