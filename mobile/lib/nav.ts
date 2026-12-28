import { router } from "expo-router";

/**
 * Ouvre une invitation après sa création / son paiement / sa publication en repartant d'une pile propre :
 * le retour mène alors à la liste des invitations (barre du bas visible), et non aux étapes de création déjà faites.
 */
export function openInvitationFresh(id: string) {
  if (router.canDismiss()) router.dismissAll();
  router.navigate("/mes-invitations");
  setTimeout(() => router.push(`/invitation/${id}`), 0);
}

/** Retour à la liste des invitations en effaçant les écrans de création de la pile. */
export function backToInvitationList() {
  if (router.canDismiss()) router.dismissAll();
  router.navigate("/mes-invitations");
}

/** Va sur un onglet en vidant la pile (après un achat de billets, par exemple). */
export function goTab(name: "mes-pass" | "explorer" | "index") {
  if (router.canDismiss()) router.dismissAll();
  router.navigate(name === "index" ? "/(tabs)" : `/(tabs)/${name}`);
}
