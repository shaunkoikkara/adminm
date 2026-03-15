const express = require('express');
const admin = require('firebase-admin');
const path = require('path');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const flash = require('connect-flash');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PATH = '/adminaymk043';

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

app.use(session({
  secret: 'haule-admin-secret-key-2024',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 8 } // 8 hours
}));

app.use(flash());

// Auth middleware
const requireAuth = (req, res, next) => {
  if (req.session.adminUser) return next();
  res.redirect(`${ADMIN_PATH}/login`);
};

// Redirect root to marketing page or login
app.get('/', (req, res) => {
  res.redirect(`${ADMIN_PATH}/login`);
});

// Login page
app.get(`${ADMIN_PATH}/login`, (req, res) => {
  if (req.session.adminUser) return res.redirect(`${ADMIN_PATH}`);
  res.render('login', { error: req.flash('error') });
});

app.post(`${ADMIN_PATH}/login`, async (req, res) => {
  const { username, password } = req.body;
  try {
    const snapshot = await db.collection('admin_users')
      .where('username', '==', username).limit(1).get();

    if (snapshot.empty) {
      req.flash('error', 'Invalid username or password');
      return res.redirect(`${ADMIN_PATH}/login`);
    }

    const adminUser = snapshot.docs[0].data();
    const isMatch = await bcrypt.compare(password, adminUser.password);

    if (!isMatch) {
      req.flash('error', 'Invalid username or password');
      return res.redirect(`${ADMIN_PATH}/login`);
    }

    req.session.adminUser = { username: adminUser.username, id: snapshot.docs[0].id };
    res.redirect(`${ADMIN_PATH}`);
  } catch (error) {
    req.flash('error', 'Login failed. Try again.');
    res.redirect(`${ADMIN_PATH}/login`);
  }
});

app.get(`${ADMIN_PATH}/logout`, (req, res) => {
  req.session.destroy();
  res.redirect(`${ADMIN_PATH}/login`);
});

// Dashboard
app.get(`${ADMIN_PATH}`, requireAuth, async (req, res) => {
  try {
    const pendingVerifications = await db.collection('verification_requests')
      .where('status', '==', 'pending').get();

    const verifications = [];
    for (const doc of pendingVerifications.docs) {
      const verificationData = doc.data();
      const userDoc = await db.collection('users').doc(verificationData.userId).get();
      const userData = userDoc.exists ? userDoc.data() : {};
      verifications.push({ id: doc.id, ...verificationData, userProfile: userData });
    }

    res.render('dashboard', { verifications, adminPath: ADMIN_PATH, adminUser: req.session.adminUser });
  } catch (error) {
    res.status(500).send('Error loading dashboard');
  }
});

// Photo verification
app.post(`${ADMIN_PATH}/verify/:id`, requireAuth, async (req, res) => {
  const { action } = req.body;
  try {
    const userId = req.params.id;
    await db.collection('verification_requests').doc(userId).update({
      status: action === 'approve' ? 'approved' : 'rejected',
      reviewedAt: admin.firestore.FieldValue.serverTimestamp(),
      reviewedBy: req.session.adminUser.username
    });
    await db.collection('users').doc(userId).update({
      verificationStatus: action === 'approve' ? 'verified' : 'rejected'
    });
    res.redirect(`${ADMIN_PATH}`);
  } catch (error) {
    res.status(500).send('Error processing verification');
  }
});

// Users
app.get(`${ADMIN_PATH}/users`, requireAuth, async (req, res) => {
  try {
    const users = await db.collection('users').limit(50).get();
    const userList = users.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.render('users', { users: userList, adminPath: ADMIN_PATH, adminUser: req.session.adminUser });
  } catch (error) {
    res.status(500).send('Error loading users');
  }
});

app.post(`${ADMIN_PATH}/users/:id/delete`, requireAuth, async (req, res) => {
  try {
    await admin.auth().deleteUser(req.params.id);
    await db.collection('users').doc(req.params.id).delete();
    res.redirect(`${ADMIN_PATH}/users`);
  } catch (error) {
    res.status(500).send('Error deleting user');
  }
});

// Reports
app.get(`${ADMIN_PATH}/reports`, requireAuth, async (req, res) => {
  try {
    const reports = await db.collection('reports').orderBy('createdAt', 'desc').limit(100).get();
    const reportsList = [];
    for (const doc of reports.docs) {
      const reportData = doc.data();
      const reporterDoc = await db.collection('users').doc(reportData.reporterId).get();
      const reportedDoc = await db.collection('users').doc(reportData.reportedUserId).get();
      reportsList.push({
        id: doc.id, ...reportData,
        reporter: reporterDoc.exists ? reporterDoc.data() : null,
        reportedUser: reportedDoc.exists ? reportedDoc.data() : null
      });
    }
    res.render('reports', { reports: reportsList, adminPath: ADMIN_PATH, adminUser: req.session.adminUser });
  } catch (error) {
    res.status(500).send('Error loading reports');
  }
});

app.post(`${ADMIN_PATH}/reports/:id/action`, requireAuth, async (req, res) => {
  const { action } = req.body;
  try {
    const reportDoc = await db.collection('reports').doc(req.params.id).get();
    if (!reportDoc.exists) return res.status(404).send('Report not found');
    const reportData = reportDoc.data();
    await db.collection('reports').doc(req.params.id).update({
      status: action,
      reviewedAt: admin.firestore.FieldValue.serverTimestamp(),
      reviewedBy: req.session.adminUser.username
    });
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
    res.redirect(`${ADMIN_PATH}/reports`);
  } catch (error) {
    res.status(500).send('Error processing report');
  }
});

// Broadcast
app.get(`${ADMIN_PATH}/broadcast`, requireAuth, (req, res) => {
  res.render('broadcast', { success: null, error: null, adminPath: ADMIN_PATH, adminUser: req.session.adminUser });
});

app.post(`${ADMIN_PATH}/broadcast`, requireAuth, async (req, res) => {
  const { message } = req.body;
  if (!message || message.trim() === '') {
    return res.render('broadcast', { success: null, error: 'Message cannot be empty', adminPath: ADMIN_PATH, adminUser: req.session.adminUser });
  }
  try {
    const usersSnapshot = await db.collection('users').get();
    let sentCount = 0;
    const batch = db.batch();
    for (const userDoc of usersSnapshot.docs) {
      const userId = userDoc.id;
      const chatId = ['haule_official', userId].sort().join('_');
      const messageRef = db.collection('chats').doc(chatId).collection('messages').doc();
      batch.set(messageRef, {
        senderId: 'haule_official', receiverId: userId,
        message: message.trim(), timestamp: admin.firestore.FieldValue.serverTimestamp(),
        status: 'sent', reactions: {}, messageType: 'text'
      });
      const chatRef = db.collection('chats').doc(chatId);
      batch.set(chatRef, {
        participants: ['haule_official', userId],
        lastMessage: message.trim(), lastMessageTime: Date.now(),
        [`unreadCount_${userId}`]: admin.firestore.FieldValue.increment(1),
        isSystemChat: true
      }, { merge: true });
      sentCount++;
    }
    await batch.commit();
    res.render('broadcast', { success: `Message sent to ${sentCount} users!`, error: null, adminPath: ADMIN_PATH, adminUser: req.session.adminUser });
  } catch (error) {
    res.render('broadcast', { success: null, error: `Error: ${error.message}`, adminPath: ADMIN_PATH, adminUser: req.session.adminUser });
  }
});

// Hangouts
app.get(`${ADMIN_PATH}/hangouts`, requireAuth, async (req, res) => {
  try {
    const hangouts = await db.collection('hangout_requests').limit(50).get();
    const hangoutList = hangouts.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.render('hangouts', { hangouts: hangoutList, adminPath: ADMIN_PATH, adminUser: req.session.adminUser });
  } catch (error) {
    res.status(500).send('Error loading hangouts');
  }
});

app.post(`${ADMIN_PATH}/hangouts/:id/delete`, requireAuth, async (req, res) => {
  try {
    await db.collection('hangout_requests').doc(req.params.id).delete();
    res.redirect(`${ADMIN_PATH}/hangouts`);
  } catch (error) {
    res.status(500).send('Error deleting hangout');
  }
});

// Admin user management
app.get(`${ADMIN_PATH}/admins`, requireAuth, async (req, res) => {
  try {
    const admins = await db.collection('admin_users').get();
    const adminList = admins.docs.map(doc => ({ id: doc.id, username: doc.data().username, createdAt: doc.data().createdAt }));
    res.render('admins', { admins: adminList, success: req.flash('success'), error: req.flash('error'), adminPath: ADMIN_PATH, adminUser: req.session.adminUser });
  } catch (error) {
    res.status(500).send('Error loading admins');
  }
});

app.post(`${ADMIN_PATH}/admins/create`, requireAuth, async (req, res) => {
  const { username, password } = req.body;
  try {
    const existing = await db.collection('admin_users').where('username', '==', username).limit(1).get();
    if (!existing.empty) {
      req.flash('error', 'Username already exists');
      return res.redirect(`${ADMIN_PATH}/admins`);
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    await db.collection('admin_users').add({
      username, password: hashedPassword,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      createdBy: req.session.adminUser.username
    });
    req.flash('success', `Admin user "${username}" created successfully`);
    res.redirect(`${ADMIN_PATH}/admins`);
  } catch (error) {
    req.flash('error', 'Error creating admin user');
    res.redirect(`${ADMIN_PATH}/admins`);
  }
});

app.post(`${ADMIN_PATH}/admins/:id/delete`, requireAuth, async (req, res) => {
  try {
    await db.collection('admin_users').doc(req.params.id).delete();
    req.flash('success', 'Admin user deleted');
    res.redirect(`${ADMIN_PATH}/admins`);
  } catch (error) {
    req.flash('error', 'Error deleting admin user');
    res.redirect(`${ADMIN_PATH}/admins`);
  }
});

app.listen(PORT, () => {
  console.log(`Admin dashboard running on http://localhost:${PORT}${ADMIN_PATH}`);
});
