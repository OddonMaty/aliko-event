// Événements d'exemple pour l'app mobile (billetterie à venir). Fictifs : à remplacer par de vrais événements plus tard.
export interface SampleEvent {
  id: string;
  kind: string;
  title: string;
  subtitle: string;
  date: string; // AAAA-MM-JJ
  place: string;
  priceCents: number; // à partir de, en cents USD
  colors: [string, string];
  accent: string;
}

export const EVENT_KINDS: { id: string; label: string }[] = [
  { id: "concert", label: "Concerts" },
  { id: "soiree", label: "Soirées" },
  { id: "festival", label: "Festivals" },
  { id: "conference", label: "Conférences" },
  { id: "formation", label: "Formations et ateliers" },
  { id: "humour", label: "Humour et théâtre" },
  { id: "sport", label: "Sport" },
];

export const SAMPLE_EVENTS: SampleEvent[] = [
  { id: "nuit-rumba", kind: "concert", title: "Nuit Rumba Live", subtitle: "Orchestre Les Étoiles", date: "2027-01-23", place: "Kinshasa", priceCents: 1500, colors: ["#3b0a0a", "#a3201b"], accent: "#ffd27a" },
  { id: "gospel-lumiere", kind: "concert", title: "Soirée Gospel", subtitle: "Chorale Lumière", date: "2027-02-06", place: "Goma", priceCents: 500, colors: ["#0b1d3a", "#2457a6"], accent: "#f5e6a8" },
  { id: "afro-fusion", kind: "concert", title: "Afro Fusion", subtitle: "Concert en plein air", date: "2027-03-13", place: "Lubumbashi", priceCents: 1000, colors: ["#1b1030", "#6a2fb0"], accent: "#ffb86b" },
  { id: "gala-or", kind: "soiree", title: "Gala Or & Noir", subtitle: "Dîner dansant", date: "2027-01-30", place: "Goma", priceCents: 3000, colors: ["#0c0b09", "#3a3014"], accent: "#d4af37" },
  { id: "afterwork", kind: "soiree", title: "Afterwork Sunset", subtitle: "DJ set au bord du lac", date: "2027-02-12", place: "Goma", priceCents: 800, colors: ["#2a0f2e", "#d6542f"], accent: "#ffe0a3" },
  { id: "reveillon", kind: "soiree", title: "Grand Réveillon", subtitle: "Dernière nuit de l'année", date: "2027-12-31", place: "Kinshasa", priceCents: 2500, colors: ["#07142b", "#0e5a74"], accent: "#e8f4ff" },
  { id: "festival-lac", kind: "festival", title: "Festival du Lac", subtitle: "3 jours de musique", date: "2027-07-16", place: "Goma", priceCents: 2000, colors: ["#04332c", "#1f9a7a"], accent: "#fff3b0" },
  { id: "culture-vive", kind: "festival", title: "Culture Vive", subtitle: "Danse, art et gastronomie", date: "2027-08-21", place: "Bukavu", priceCents: 1200, colors: ["#3a1f00", "#d98a1c"], accent: "#fff7e0" },
  { id: "forum-entrepreneurs", kind: "conference", title: "Forum des Entrepreneurs", subtitle: "Conférences et réseautage", date: "2027-03-04", place: "Goma", priceCents: 2000, colors: ["#0a0a0a", "#243447"], accent: "#d4af37" },
  { id: "tech-summit", kind: "conference", title: "Tech Summit", subtitle: "Innovation et numérique", date: "2027-04-17", place: "Kinshasa", priceCents: 2500, colors: ["#06121f", "#0a4a7a"], accent: "#7ee0ff" },
  { id: "formation-compta", kind: "formation", title: "Formation Comptabilité", subtitle: "Centre de formation — 3 jours", date: "2027-03-10", place: "Goma", priceCents: 4000, colors: ["#0b1d2a", "#1d6f8c"], accent: "#ffe08a" },
  { id: "atelier-couture", kind: "formation", title: "Atelier Couture", subtitle: "Initiation pour débutants", date: "2027-04-03", place: "Kinshasa", priceCents: 1500, colors: ["#2a0f1e", "#a8325e"], accent: "#ffd9e6" },
  { id: "rire-en-scene", kind: "humour", title: "Rire en Scène", subtitle: "Soirée d'humour", date: "2027-02-20", place: "Kinshasa", priceCents: 1000, colors: ["#2d0a2f", "#b5338a"], accent: "#ffe08a" },
  { id: "theatre-memoire", kind: "humour", title: "Pièce « Mémoire »", subtitle: "Théâtre", date: "2027-03-27", place: "Goma", priceCents: 700, colors: ["#1c0f0a", "#6e3b24"], accent: "#f3d9b1" },
  { id: "derby", kind: "sport", title: "Grand Derby", subtitle: "Match de football", date: "2027-02-28", place: "Kinshasa", priceCents: 300, colors: ["#052e12", "#1f8f3f"], accent: "#ffffff" },
  { id: "tournoi-basket", kind: "sport", title: "Tournoi de Basket", subtitle: "Finale régionale", date: "2027-05-08", place: "Goma", priceCents: 400, colors: ["#2b1200", "#c4540a"], accent: "#ffe4c4" },
];
