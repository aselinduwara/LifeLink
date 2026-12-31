# LifeLink web application

URL https://lifelink-ict-112.web.app

Firebase Hosting serves web-dist. The web build uses Firebase Authentication and Cloud Firestore. The separate local Flask build uses frontend/dist and its own SQLite database. No local data is uploaded.

1. Enable Email/Password in Firebase Authentication.
2. Register a donor or requester on the site. New accounts require verification.
3. For initial administration, use the Firebase console under Firestore Data. Check that the identity in Authentication matches the intended owner, then edit only that account's users/{uid} document to set role to admin, verified to true, blood_group to an empty string, available and screening_ready to false. Sign in again. The administrator can verify other accounts in User management. Staff roles are assigned through the console.
4. Demo accounts work with isolated, fictional in-memory records. Sign out to discard changes. Use sample data for the Expo.

To rebuild, run npm ci in frontend, set VITE_BACKEND=firebase and run npm run build -- --outDir ../web-dist --emptyOutDir. To deploy, use Firebase CLI from the project root with the intended account and explicit project.

```
firebase deploy --project lifelink-ict-112 --only hosting,firestore:rules
```
