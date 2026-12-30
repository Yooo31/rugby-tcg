import "server-only";
import { adminData } from "@/data/server";
import { emailText } from "@/features/emails";
import {
  CAMPAIGNS,
  canLaunch,
  CLUB_TOPICS,
  type Campaign,
  type ClubTopic,
} from "@/features/site-forms";
import { campaignPreview } from "@/features/site-forms/server";
import { LAUNCH_AT } from "@/lib/launch";
import { CampaignForms } from "../components/CampaignForms";
import { WaitlistRemovalForm } from "../components/WaitlistRemovalForm";
import { formatDateTime } from "../lib/format";
import { waitlistCsv } from "../lib/waitlist-csv";
import { deleteSiteRequestAction, handleSiteRequestAction } from "./actions";
import { requireAdmin } from "./guard";
import { Section, Stat } from "./ui";

type Overview = Awaited<ReturnType<typeof adminData.siteOverview>>;
type Campaigns = Awaited<ReturnType<typeof adminData.campaignOverview>>;

const BUTTON =
  "border-line-strong rounded-control min-h-11 border px-4 text-sm font-medium";

/** Ce que le site public a reçu : pré-inscrits, partenaires et clubs. */
export async function AdminSitePage() {
  await requireAdmin();
  const { waitlist, latest, pending, requests, sources } =
    await adminData.siteOverview();
  const { confirmed, launched } = await adminData.campaignOverview();
  const shown = requests.filter(({ handledAt }) => handledAt === null).length;

  return (
    <div className="flex flex-col gap-6">
      <Section title="Reçu depuis le site">
        <dl className="grid grid-cols-2 gap-3">
          <Stat label="Pré-inscrits confirmés" value={confirmed} />
          <Stat label="À confirmer" value={waitlist - confirmed} />
          <Stat label="Demandes à traiter" value={pending} />
        </dl>
      </Section>

      <Section title="Provenance">
        <p className="text-chalk-muted text-sm">
          Ajoutez <code>?utm_source=tiktok</code> à un lien partagé pour compter
          ceux qu&apos;il amène. Lettres sans accent, chiffres et tirets.
        </p>
        <table className="text-sm tabular-nums">
          <thead className="text-chalk-muted">
            <tr>
              <th className="py-1 text-left font-medium">Source</th>
              <th className="py-1 text-right font-medium">Pré-inscrits</th>
              <th className="py-1 text-right font-medium">Joueurs</th>
            </tr>
          </thead>
          <tbody>
            {sources.map(({ source, entries, players }) => (
              <tr key={source} className="border-line border-t">
                <th scope="row" className="py-1.5 text-left font-medium">
                  {source ?? "Inconnue"}
                </th>
                <td className="py-1.5 text-right">{entries}</td>
                <td className="py-1.5 text-right">{players}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Demandes">
        {shown < pending ? (
          <p className="text-chalk-muted text-sm">
            Les {shown} plus anciennes, sur {pending}. Les suivantes
            s&apos;affichent à mesure que vous les traitez.
          </p>
        ) : null}
        {requests.length === 0 ? (
          <p className="text-chalk-muted text-sm">Aucune demande.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {requests.map((request) => (
              <RequestRow key={request.id} request={request} />
            ))}
          </ul>
        )}
      </Section>

      <Section title="E-mails aux pré-inscrits">
        <p className="text-chalk-muted text-sm">
          Seules les adresses confirmées les reçoivent, une fois chacune. 150
          par jour au plus : au-delà, la suite part le lendemain.
        </p>
        {(Object.keys(CAMPAIGNS) as Campaign[]).map((campaign) => (
          <CampaignRow
            key={campaign}
            campaign={campaign}
            confirmed={confirmed}
            launch={launched.find(({ kind }) => kind === campaign)}
          />
        ))}
      </Section>

      <Section title="Pré-inscrits">
        {latest.length === 0 ? (
          <p className="text-chalk-muted text-sm">
            Personne pour l&apos;instant.
          </p>
        ) : (
          <>
            <p className="text-chalk-muted text-sm">
              Les dernières adresses. Le fichier les donne toutes.
            </p>
            <ul className="flex flex-col gap-1 text-sm">
              {latest.map(({ email, createdAt, confirmedAt }) => (
                <li key={email} className="flex flex-wrap gap-x-3">
                  <span className="break-all">{email}</span>
                  <span className="text-chalk-muted">
                    {formatDateTime(createdAt)}
                    {confirmedAt ? "" : " · à confirmer"}
                  </span>
                </li>
              ))}
            </ul>
            {/* Un fichier, pas une page : pas de préchargement par <Link>. */}
            <a
              href="/admin/site/pre-inscrits"
              download
              className={`${BUTTON} inline-flex items-center self-start`}
            >
              Télécharger la liste (CSV)
            </a>
          </>
        )}
        <WaitlistRemovalForm />
      </Section>
    </div>
  );
}

/** Un e-mail promis aux pré-inscrits : à relire et lancer, ou son avancement. */
function CampaignRow({
  campaign,
  confirmed,
  launch,
}: {
  readonly campaign: Campaign;
  readonly confirmed: number;
  readonly launch: Campaigns["launched"][number] | undefined;
}) {
  const content = campaignPreview(campaign);
  const isOver = !canLaunch(campaign, new Date(), new Date(LAUNCH_AT));
  return (
    <article className="border-line flex flex-col gap-3 border-t pt-3">
      <h3 className="font-medium">{CAMPAIGNS[campaign].label}</h3>
      {launch ? (
        <p className="text-sm">
          Lancé le {formatDateTime(launch.launchedAt)}. {launch.sent} envoyés,{" "}
          {launch.remaining}{" "}
          {isOver ? "abandonnés, le jeu étant sorti" : "à venir"},{" "}
          {launch.refused} refusés, {launch.unanswered} sans réponse du service.
        </p>
      ) : null}
      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer py-3">
          Objet : {content.subject}
        </summary>
        <p className="text-chalk-muted break-words whitespace-pre-line">
          {emailText(content)}
        </p>
      </details>
      <CampaignForms
        campaign={campaign}
        recipients={confirmed}
        canLaunch={!launch && !isOver}
      />
    </article>
  );
}

function RequestRow({
  request,
}: {
  readonly request: Overview["requests"][number];
}) {
  const isHandled = request.handledAt !== null;
  const topic = request.topic ? CLUB_TOPICS[request.topic as ClubTopic] : null;
  return (
    <li className="border-line flex flex-col gap-2 border-t pt-3">
      <p className="font-medium break-words">
        {request.organisation}{" "}
        <span
          className={
            isHandled ? "text-chalk-muted text-sm" : "text-pitch text-sm"
          }
        >
          · {request.kind === "club" ? "Club" : "Partenaire"}
          {topic ? `, ${topic.toLowerCase()}` : ""}
          {isHandled ? " · Traitée" : ""}
        </span>
      </p>
      <p className="text-chalk-muted text-sm break-words">
        {request.name}
        {request.role ? `, ${request.role}` : ""} ·{" "}
        <a href={`mailto:${request.email}`} className="underline">
          {request.email}
        </a>{" "}
        · {formatDateTime(request.createdAt)}
      </p>
      {request.message ? (
        <p className="text-sm break-words whitespace-pre-line">
          {request.message}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <form action={handleSiteRequestAction}>
          <input type="hidden" name="requestId" value={request.id} />
          <input
            type="hidden"
            name="handled"
            value={isHandled ? "no" : "yes"}
          />
          <button type="submit" className={BUTTON}>
            {isHandled ? "Rouvrir" : "Marquer comme traitée"}
          </button>
        </form>
        {/* Seulement une fois traitée : pas d'effacement par mégarde. */}
        {isHandled ? (
          <form action={deleteSiteRequestAction}>
            <input type="hidden" name="requestId" value={request.id} />
            <button type="submit" className={BUTTON}>
              Supprimer
            </button>
          </form>
        ) : null}
      </div>
    </li>
  );
}

/** Toutes les adresses en CSV. */
export async function waitlistExportResponse(): Promise<Response> {
  await requireAdmin();
  return new Response(waitlistCsv(await adminData.listWaitlist()), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="pre-inscrits.csv"',
      "Cache-Control": "no-store",
    },
  });
}
