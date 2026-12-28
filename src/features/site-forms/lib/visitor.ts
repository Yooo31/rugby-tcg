/** Groupes d'une adresse IPv6 qui désignent l'abonné (/64) ; le reste, il le choisit. */
const IPV6_NETWORK_GROUPS = 4;

/** Ce qui identifie la connexion d'un visiteur : son IPv4, ou son réseau IPv6. */
export function visitorNetwork(ip: string): string {
  // « ::ffff:203.0.113.7 » : une IPv4 écrite en IPv6.
  if (ip.includes(".")) return ip.slice(ip.lastIndexOf(":") + 1);
  if (!ip.includes(":")) return ip;
  const [start = ""] = ip.split("::");
  const groups = start.split(":").filter(Boolean);
  while (groups.length < IPV6_NETWORK_GROUPS) groups.push("0");
  return groups.slice(0, IPV6_NETWORK_GROUPS).join(":");
}
