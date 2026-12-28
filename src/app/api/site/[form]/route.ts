import { siteFormResponse } from "@/features/site-forms/server";

/** Formulaires du site public (`site/`) : voir docs/site.md. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/site/[form]">,
) {
  return siteFormResponse(request, (await params).form);
}
