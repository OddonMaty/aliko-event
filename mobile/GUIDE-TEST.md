# Guide de test — app mobile Aliko Event

Tu n'as pas besoin de savoir coder. Tu récupères les fichiers une fois, puis, à chaque évolution, tu fais une seule commande et tu testes sur ton téléphone.

## 1. Installer les outils (une seule fois)
1. **Node.js (version LTS)** : https://nodejs.org → installer, tout valider par défaut.
2. **Git** : https://git-scm.com/downloads → installer. (Option plus simple : **GitHub Desktop**, https://desktop.github.com, connecté à ton compte GitHub.)
3. **VS Code** (facultatif, pour voir les fichiers) : https://code.visualstudio.com
4. Sur ton téléphone : installe **Expo Go** (Play Store ou App Store).

Le téléphone et l'ordinateur doivent être sur le **même Wi-Fi**.

## 2. Récupérer les fichiers (une seule fois)
Ouvre un terminal (Windows : « Invite de commandes » ou « PowerShell ») :

```bash
git clone https://github.com/OddonMaty/aliko-event.git
cd aliko-event/mobile
npm install
npx expo install --fix
```
Avec GitHub Desktop : « Clone a repository » → `OddonMaty/aliko-event`, puis ouvre le dossier `mobile` dans un terminal.
Sans Git : sur GitHub, bouton vert **Code → Download ZIP**, décompresse, ouvre un terminal dans le dossier `mobile`, puis lance `npm install` et `npx expo install --fix`.

## 3. Lancer l'app
```bash
npx expo start
```
Un QR code s'affiche dans le terminal. Scanne-le avec :
- **Android** : l'app Expo Go ;
- **iPhone** : l'appareil photo, puis ouvre dans Expo Go.

Si l'app ne se connecte pas (Wi-Fi d'entreprise, pare-feu) : `npx expo start --tunnel`.

Connecte-toi avec ton compte Aliko Event habituel.

## 4. À chaque nouvelle évolution
1. Je pousse mon code sur GitHub et je te le dis.
2. Dans le dossier du projet : `git pull` (ou « Fetch / Pull » dans GitHub Desktop, ou re-télécharger le ZIP).
3. Si `npx expo start` tourne encore, l'app se recharge toute seule. Sinon relance-le. Si besoin : secoue le téléphone → « Reload ».
4. Si je t'indique de nouvelles dépendances : relance `npm install` dans `mobile`.

Les changements du **site** (pas de l'app) se déploient seuls sur Hostinger : rien à faire.

## 5. Quoi tester
- Connexion, déconnexion, mauvais mot de passe.
- Liste des invitations, tirer pour rafraîchir.
- Ouvrir une invitation : chiffres, ajout d'invités, « Envoyer » et « Copier » le lien personnel.
- « Modifier / publier » et « + Nouvelle invitation » (le site s'ouvre dans l'app, déjà connecté).
- Réponses reçues après qu'un invité a répondu.

## 6. Me signaler un problème
Envoie-moi : ce que tu as fait, ce que tu attendais, ce qui s'est passé, une capture d'écran, et le texte rouge de l'écran d'erreur ou du terminal (copier-coller).

## 7. Installer sans ordinateur allumé (APK Android)
```bash
npm i -g eas-cli
eas login
eas build -p android --profile preview
```
Tu reçois un lien pour télécharger un fichier APK à installer sur ton téléphone.
