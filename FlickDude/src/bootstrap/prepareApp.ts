/**
 * Startup work that must finish before the splash screen is hidden:
 * restoring persisted state, fetching config, prefetching the first screen, etc.
 *
 * Placeholder: waits 2 seconds to stand in for real loading.
 */
export async function prepareApp(): Promise<void> {
  await new Promise<void>((resolve) => {
    console.debug('prepareApp', 'preparing app through bootstrap...');
    setTimeout(resolve, 2000);
  });
}
