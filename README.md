# Hangout App Admin Dashboard

## Setup Instructions

1. **Install dependencies:**
   ```
   npm install
   ```

2. **Firebase Setup:**
   - Go to Firebase Console > Project Settings > Service Accounts
   - Generate new private key
   - Save the JSON file as `firebase-service-account.json` in this directory

3. **Run the server:**
   ```
   npm run dev
   ```

4. **Access dashboard:**
   Open http://localhost:3000

## Features

- **Photo Verification**: Approve/reject user verification photos
- **User Management**: View and delete users
- **Hangout Management**: View and delete hangouts
- **Emergency Actions**: Quick access to critical admin functions

## Security Notes

- This dashboard has full admin privileges
- Keep the service account key secure
- Consider adding authentication for production use
- Add IP restrictions if needed

## Firestore Collections Expected

- `verification_requests`: Photo verification requests with pose1PhotoUrl and pose2PhotoUrl
- `users`: User profiles with firstName, lastName, email, verificationStatus
- `hangout_requests`: Hangout events with title, creatorId, interestedUsers array