# Haule App Deployment Guide

## Step 1: Deploy to Firebase Hosting

Open Command Prompt and run:

```bash
cd C:\Users\Admin\grpm\Ywe

# Install Firebase CLI (only needed once)
npm install -g firebase-tools

# Login to Firebase
firebase login

# Deploy your website
firebase deploy --only hosting
```

After deployment, you'll see a URL like: https://hangbuddy-4a1e9.web.app

## Step 2: Add Custom Domain in Firebase Console

1. Go to: https://console.firebase.google.com/project/hangbuddy-4a1e9/hosting
2. Click "Add custom domain"
3. Enter: hauleapp.com
4. Click "Continue"
5. Firebase will show DNS records - COPY THESE!

You'll see something like:
- Type: A, Name: @, Value: 151.101.1.195
- Type: A, Name: @, Value: 151.101.65.195

## Step 3: Configure GoDaddy DNS

1. Go to: https://dcc.godaddy.com/manage/dns
2. Find "hauleapp.com" and click "DNS"
3. Delete any existing A records for @ (root domain)
4. Add the A records Firebase gave you:
   - Click "Add" → Select "A"
   - Name: @ 
   - Value: (paste first IP from Firebase)
   - TTL: 600 seconds
   - Click "Save"
   - Repeat for second A record
5. Click "Save All Changes"

## Step 4: Wait for DNS Propagation

- Takes 10 minutes to 48 hours
- Check status at: https://dnschecker.org/#A/hauleapp.com
- Firebase will auto-setup SSL certificate
- Your site will be live at https://hauleapp.com

## Troubleshooting

If you get errors:
- Make sure you're logged into the correct Google account
- Verify firebase project ID is: hangbuddy-4a1e9
- Check that all files (index.html, styles.css, script.js) are in C:\Users\Admin\grpm\Ywe

## Files Ready for Deployment

✅ index.html - Landing page
✅ styles.css - Styling with your brand colors
✅ script.js - Interactive features
✅ firebase.json - Firebase configuration
✅ .firebaserc - Project settings
✅ Images: haule_logo_button.png, image1.png, image2.png

Everything is ready! Just run the commands above.
