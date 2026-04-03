# Haule Admin Dashboard - Firebase Deployment

## Setup & Deploy

1. **Install dependencies:**
   ```
   cd functions
   npm install
   cd ..
   ```

2. **Login to Firebase (if not already):**
   ```
   firebase login
   ```

3. **Deploy to Firebase:**
   ```
   firebase deploy
   ```

4. **Your admin dashboard will be live at:**
   - `https://hangbuddy-4a1e9.web.app`
   - Or the custom URL Firebase provides

## Update & Redeploy

After making changes:
```
firebase deploy
```

## View Logs

```
firebase functions:log
```

## Local Testing (Optional)

```
firebase emulators:start
```

## Notes

- No service account key needed in production
- Firebase Admin SDK auto-initializes
- All routes work the same as local version
