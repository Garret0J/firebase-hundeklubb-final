# Hundeklubben

Et lite digitalt fellesskap for hunder og menneskene deres. Medlemmer kan opprette konto, logge inn og ut, registrere hunder, redigere og slette dem. Hundelisten oppdateres i sanntid.

## Funksjoner

- Registrering og innlogging med e-post og passord via Firebase Authentication.
- Et privat profildokument opprettes i Firestore ved registrering.
- Hvert medlem ser bare sine egne hunder.
- Legg til, rediger og slett hunder med navn, alder og rase.
- `onSnapshot` oppdaterer hundelisten når data endres.
- Responsive sider for forsiden, innlogging og medlemsoversikt.

## Kom i gang

1. Åpne Firebase-prosjektet `hundeklubben-4799f` i Firebase Console.
2. **Email/Password** er aktivert under Authentication. Firestore-databasen ligger i EU (`eur3`), og reglene fra `firestore.rules` er publisert.
3. Installer avhengighetene og start utviklingsserveren:

   ```sh
   npm install
   npm run dev
   ```

Firebase Web-konfigurasjonen i `src/main.ts` er klientkonfigurasjon, ikke en Admin-nøkkel. Den gir ikke i seg selv tilgang til data; publiserte Firestore-regler håndhever eierskapet. Ikke legg en Firebase Admin SDK-nøkkel i nettleserkoden.

`firebase.json` og `.firebaserc` peker Firebase CLI til riktig prosjekt og regelsett. Etter `npx firebase-tools login` kan reglene publiseres på nytt med `npx firebase-tools deploy --only firestore:rules`.

## Datamodell

```text
users/{uid}
  displayName: string
  email: string
  createdAt: timestamp
  updatedAt: timestamp

users/{uid}/dogs/{dogId}
  name: string
  age: number
  breed: string
  createdAt: timestamp
  updatedAt: timestamp
```

Firebase Authentication gir hver konto en unik UID. Profilen lagres med denne UID-en som dokument-ID. Hundene lagres i en underkolleksjon under samme profil. Klienten spør bare etter `users/{innlogget uid}/dogs`, og sikkerhetsreglene verifiserer UID-en på serversiden. Å endre en bane i nettleseren gir derfor ikke tilgang til en annen medlems data.

## Sikkerhet

`firestore.rules` krever innlogging, håndhever eierskap med `request.auth.uid`, validerer feltene og verdiene, og avviser tilgang til alle andre dokumentbaner. Profil kan ikke slettes fra klienten. En hundeeier kan slette bare hunder under sin egen UID. Ikke bruk åpne testregler som `allow read, write: if true`.

## Forklaring til framføring

- **Firebase Authentication** registrerer og bekrefter hvem som er logget inn, og gir brukeren en UID.
- **Firestore** lagrer profilen og hundene. UID-en binder dataene til riktig konto.
- **Security Rules** kjører på Firebase-serveren. De kontrollerer hver forespørsel, også om noen prøver å omgå nettsidens knapper og kalle databasen direkte.
- **Sanntidslytting** med `onSnapshot` gjør at listen oppdateres etter lagring og sletting uten at siden lastes på nytt.

## GitHub-innlevering

Commit endringer i små, forklarende steg mens du arbeider, og kontroller at `.env`, passord og Admin-nøkler ikke blir lagt til i repoet. Hvis repoet er privat, gi læreren tilgang før innlevering.
