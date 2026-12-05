# Aliko Event — app mobile (Expo / React Native)

Application pour les organisateurs : connexion, liste des invitations, invités (liens personnels à envoyer), réponses reçues, et ouverture de l'éditeur / de l'achat du site dans l'app.

## Lancer en test
```bash
cd mobile
npm install
npx expo install --fix     # aligne les versions sur ton SDK Expo
npx expo start             # scanne le QR avec l'app Expo Go
```

## Générer l'APK de test (Android)
```bash
npm i -g eas-cli
eas login
eas build -p android --profile preview
```

## Publier
- Google Play : `eas build -p android --profile production` puis `eas submit -p android` (compte développeur ~25 USD, une fois).
- App Store : `eas build -p ios --profile production` (compte Apple ~99 USD/an).

L'adresse du serveur se règle dans `app.json` → `extra.apiUrl`.
