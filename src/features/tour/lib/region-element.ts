import type { RegionId } from "@/domain";

/**
 * Élément d'une région sur la carte affichée : pour y rendre le focus, ou y
 * faire voler une carte (son `getBoundingClientRect` suit le zoom).
 */
export function regionElement(id: RegionId): SVGElement | null {
  return document.querySelector<SVGElement>(`[data-region="${id}"]`);
}

/** Attend la fin d'un zoom en cours : avant, une région n'est pas à sa place. */
export async function mapAtRest(id: RegionId): Promise<void> {
  const zooms = regionElement(id)?.ownerSVGElement?.getAnimations?.() ?? [];
  await Promise.allSettled(zooms.map(({ finished }) => finished));
}
