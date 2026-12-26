import type { RegionId } from "@/domain";

/**
 * Élément d'une région sur la carte affichée : pour y rendre le focus, ou y
 * faire voler une carte (son `getBoundingClientRect` suit le zoom).
 */
export function regionElement(id: RegionId): SVGElement | null {
  return document.querySelector<SVGElement>(`[data-region="${id}"]`);
}
