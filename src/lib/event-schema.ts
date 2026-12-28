import { z } from "zod";

export const eventSchema = z.object({
  title: z.string().trim().min(3, "Titre trop court").max(120),
  description: z.string().trim().max(3000).default(""),
  kind: z.enum(["concert", "soiree", "festival", "conference", "formation", "humour", "sport", "autre"]),
  venue: z.string().trim().max(160).default(""),
  city: z.string().trim().max(80).default(""),
  startsAt: z.string().refine((s) => !Number.isNaN(Date.parse(s)), "Date invalide"),
  coverUrl: z.string().url({ message: "L'affiche de l'événement est obligatoire" }).max(500),
  nominative: z.boolean().default(false),
  details: z.record(z.string().max(40), z.union([z.string().max(600), z.number(), z.boolean()])).optional(),
  types: z.array(z.object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(1, "Nom du billet requis").max(60),
    priceUsdCents: z.number().int().min(0).max(1_000_000),
    quantity: z.number().int().min(1).max(100_000),
  })).min(1, "Ajoutez au moins un type de billet").max(8),
});
