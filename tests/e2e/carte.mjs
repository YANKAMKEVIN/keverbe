/**
 * Un dialogue de fin de chapitre peut apparaître entre la lecture de l'écran et le clic.
 * Rend la main à la machine à états pour qu'elle le lise, sans cliquer à travers.
 * Les autres erreurs d'interaction restent des échecs du parcours.
 */
export async function ouvrirNiveauCourant(page) {
  const courant = page.locator('.niveau.courant');
  await courant.scrollIntoViewIfNeeded();
  try {
    await courant.click({ timeout: 1000 });
    return true;
  } catch (error) {
    if (await page.locator('.dialogue:not(.sort)').count()) return false;
    throw error;
  }
}
