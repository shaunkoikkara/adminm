const express = require('express');
const admin = require('firebase-admin');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize Firebase Admin SDK
// You'll need to add your service account key
const serviceAccount = require('./firebase-service-account.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static('public'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.get('/', async (req, res) => {
  try {
    const pendingVerifications = await db.collection('verification_requests')
      .where('status', '==', 'pending').get();
    
    const verifications = [];
    
    for (const doc of pendingVerifications.docs) {
      const verificationData = doc.data();
      
      // Fetch user profile data
      const userDoc = await db.collection('users').doc(verificationData.userId).get();
      const userData = userDoc.exists ? userDoc.data() : {};
      
      verifications.push({
        id: doc.id,
        ...verificationData,
        userProfile: userData
      });
    }

    res.render('dashboard', { verifications });
  } catch (error) {
    res.status(500).send('Error loading dashboard');
  }
});

// Photo verification routes
app.post('/verify/:id', async (req, res) => {
  const { action } = req.body; // 'approve' or 'reject'
  
  try {
    const userId = req.params.id;
    
    // Update verification request
    await db.collection('verification_requests').doc(userId).update({
      status: action === 'approve' ? 'approved' : 'rejected',
      reviewedAt: admin.firestore.FieldValue.serverTimestamp(),
      reviewedBy: 'admin'
    });
    
    // Update user verification status
    await db.collection('users').doc(userId).update({
      verificationStatus: action === 'approve' ? 'verified' : 'rejected'
    });
    
    res.redirect('/');
  } catch (error) {
    res.status(500).send('Error processing verification');
  }
});

// User management
app.get('/users', async (req, res) => {
  try {
    const users = await db.collection('users').limit(50).get();
    const userList = users.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    res.render('users', { users: userList });
  } catch (error) {
    res.status(500).send('Error loading users');
  }
});

app.post('/users/:id/delete', async (req, res) => {
  try {
    await admin.auth().deleteUser(req.params.id);
    await db.collection('users').doc(req.params.id).delete();
    
    res.redirect('/users');
  } catch (error) {
    res.status(500).send('Error deleting user');
  }
});

// Reports management
app.get('/reports', async (req, res) => {
  try {
    const reports = await db.collection('reports')
      .orderBy('createdAt', 'desc')
      .limit(100)
      .get();
    
    const reportsList = [];
    
    for (const doc of reports.docs) {
      const reportData = doc.data();
      
      // Fetch reporter and reported user details
      const reporterDoc = await db.collection('users').doc(reportData.reporterId).get();
      const reportedDoc = await db.collection('users').doc(reportData.reportedUserId).get();
      
      reportsList.push({
        id: doc.id,
        ...reportData,
        reporter: reporterDoc.exists ? reporterDoc.data() : null,
        reportedUser: reportedDoc.exists ? reportedDoc.data() : null
      });
    }
    
    res.render('reports', { reports: reportsList });
  } catch (error) {
    res.status(500).send('Error loading reports');
  }
});

app.post('/reports/:id/action', async (req, res) => {
  const { action } = req.body; // 'dismiss', 'warn', 'ban'
  
  try {
    const reportDoc = await db.collection('reports').doc(req.params.id).get();
    if (!reportDoc.exists) {
      return res.status(404).send('Report not found');
    }
    
    const reportData = reportDoc.data();
    
    // Update report status
    await db.collection('reports').doc(req.params.id).update({
      status: action,
      reviewedAt: admin.firestore.FieldValue.serverTimestamp(),
      reviewedBy: 'admin'
    });
    
    // Take action on reported user
    if (action === 'ban') {
      await db.collection('users').doc(reportData.reportedUserId).update({
        status: 'banned',
        bannedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    } else if (action === 'warn') {
      await db.collection('users').doc(reportData.reportedUserId).update({
        warningCount: admin.firestore.FieldValue.increment(1),
        lastWarningAt: admin.firestore.FieldValue.serverTimestamp()
      });
    }
    
    res.redirect('/reports');
  } catch (error) {
    res.status(500).send('Error processing report');
  }
});

// Hangout management
app.get('/hangouts', async (req, res) => {
  try {
    const hangouts = await db.collection('hangout_requests').limit(50).get();
    const hangoutList = hangouts.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    res.render('hangouts', { hangouts: hangoutList });
  } catch (error) {
    res.status(500).send('Error loading hangouts');
  }
});

app.post('/hangouts/:id/delete', async (req, res) => {
  try {
    await db.collection('hangout_requests').doc(req.params.id).delete();
    res.redirect('/hangouts');
  } catch (error) {
    res.status(500).send('Error deleting hangout');
  }
});

app.listen(PORT, () => {
  console.log(`Admin dashboard running on http://localhost:${PORT}`);
});