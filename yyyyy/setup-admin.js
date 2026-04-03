const admin = require('firebase-admin');
const bcrypt = require('bcryptjs');
const serviceAccount = require('./firebase-service-account.json');

admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
const db = admin.firestore();

async function createFirstAdmin() {
  const username = 'admin';
  const password = 'Haule@2024';

  const hashedPassword = await bcrypt.hash(password, 10);
  await db.collection('admin_users').add({
    username,
    password: hashedPassword,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    createdBy: 'system'
  });

  console.log('✅ First admin created!');
  console.log('Username: admin');
  console.log('Password: Haule@2024');
  console.log('Change this password after first login!');
  process.exit(0);
}

createFirstAdmin().catch(console.error);
