const express = require('express');
const cors = require('cors');
const admin = require('firebase-admin');

// 1. นำเข้ากุญแจ Firebase ที่เราโหลดมา
const serviceAccount = require('./serviceAccountKey.json');

// 2. เชื่อมต่อฐานข้อมูลด้วยสิทธิ์ Admin
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});
const db = admin.firestore();

// 3. ตั้งค่า Express Server
const app = express();
app.use(cors()); // อนุญาตให้แอปมือถือ/เว็บ ยิง Request เข้ามาได้
app.use(express.json()); // ให้ Server อ่านข้อมูลแบบ JSON ได้

// ตัวดักจับ Request และปริ้นข้อความลง Terminal
app.use((req, res, next) => {
  console.log(`[${new Date().toLocaleTimeString()}] 📬 มีการเรียก API: ${req.method} ${req.url}`);
  next();
});

// ==========================================
// 🌟 ส่วนสร้าง API (Routes) ของเรา 🌟
// ==========================================

// ทดสอบว่า Server ทำงานไหม (เข้า http://localhost:3000 จะเจอข้อความนี้)
app.get('/', (req, res) => {
  res.send('SpendSense API is running! 🚀');
});

// [API 1] ดึงข้อมูลผู้ใช้งานทุกคน (สำหรับหน้า Admin)
app.get('/api/users', async (req, res) => {
  try {
    const snapshot = await db.collection('users').get();
    let users = [];
    snapshot.forEach(doc => {
      users.push({ id: doc.id, ...doc.data() });
    });
    res.status(200).json({ success: true, data: users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// [API 2] ดึงรายการรายจ่ายของ User คนที่ล็อกอินอยู่
app.get('/api/expenses/:uid', async (req, res) => {
  try {
    const { uid } = req.params;
    const snapshot = await db.collection('users').doc(uid).collection('expenses').get();
    let expenses = [];
    snapshot.forEach(doc => {
      expenses.push({ id: doc.id, ...doc.data() });
    });
    res.status(200).json({ success: true, data: expenses });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// [API 3] ดึงประวัติรายจ่ายของ "ทุกคน" (สำหรับ Admin)
app.get('/api/admin/expenses', async (req, res) => {
  try {
    const snapshot = await db.collectionGroup('expenses').get();
    let expenses = [];
    snapshot.forEach(doc => {
      // ดึง uid ของเจ้าของรายจ่ายออกมาด้วย
      expenses.push({ id: doc.id, uid: doc.ref.parent.parent.id, ...doc.data() });
    });
    res.status(200).json({ success: true, data: expenses });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// [API 4] ดึงประวัติงบประมาณของ "ทุกคน" (สำหรับ Admin)
app.get('/api/admin/budgets', async (req, res) => {
  try {
    const snapshot = await db.collectionGroup('budgets').get();
    let budgets = [];
    snapshot.forEach(doc => {
      budgets.push({ id: doc.id, uid: doc.ref.parent.parent.id, ...doc.data() });
    });
    res.status(200).json({ success: true, data: budgets });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ========================================================
// 🌟 API สำหรับ ADMIN (ทำเพื่อเก็บคะแนน CRUD ครบทุกเงื่อนไข)
// ========================================================

// 🔵 [Retrieve] 3 แหล่ง: ดึงข้อเสนอแนะ, ดึงภารกิจ, ดึงประกาศ
app.get('/api/admin/feedbacks', async (req, res) => {
  try {
    const snap = await db.collection('feedbacks').get();
    res.json({ success: true, data: snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

app.get('/api/admin/challenges', async (req, res) => {
  try {
    const snap = await db.collection('challenges').get();
    res.json({ success: true, data: snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

app.get('/api/admin/announcement', async (req, res) => {
  try {
    const docSnap = await db.collection('settings').doc('announcement').get();
    res.json({ success: true, data: docSnap.exists ? docSnap.data() : {} });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

// 🟢 [Create] 3 แหล่ง: เพิ่มผู้ใช้ลงฐานข้อมูล, สร้างภารกิจ, สร้างประกาศ
app.post('/api/admin/users', async (req, res) => {
  try {
    await db.collection('users').doc(req.body.uid).set(req.body.data);
    res.json({ success: true });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

app.post('/api/admin/challenges', async (req, res) => {
  try {
    const docRef = await db.collection('challenges').add(req.body);
    res.json({ success: true, id: docRef.id });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

app.post('/api/admin/announcement', async (req, res) => {
  try {
    await db.collection('settings').doc('announcement').set(req.body);
    res.json({ success: true });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

// 🟡 [Update] 3 แหล่ง: แก้ไขชื่อผู้ใช้, ระงับบัญชี, ส่งข้อความแชท
app.put('/api/admin/users/:id/edit', async (req, res) => {
  try {
    await db.collection('users').doc(req.params.id).update({ username: req.body.username });
    res.json({ success: true });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

app.put('/api/admin/users/:id/suspend', async (req, res) => {
  try {
    await db.collection('users').doc(req.params.id).update({ isSuspended: req.body.isSuspended });
    res.json({ success: true });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

app.put('/api/admin/users/:id/message', async (req, res) => {
  try {
    await db.collection('users').doc(req.params.id).update({
      directMessage: req.body.message,
      hasNewMessage: true,
      messageTimestamp: req.body.timestamp
    });
    res.json({ success: true });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

// 🔴 [Delete] 3 แหล่ง: ลบผู้ใช้(พร้อมข้อมูล), ลบภารกิจ, ลบข้อเสนอแนะ
app.delete('/api/admin/users/:id', async (req, res) => {
  try {
    const userId = req.params.id;
    const batch = db.batch();
    
    // ลบกระเป๋า, เป้าหมาย, และรายจ่ายที่เชื่อมโยงอยู่ด้วย
    batch.delete(db.collection('users').doc(userId));
    const exps = await db.collection('users').doc(userId).collection('expenses').get();
    exps.forEach(doc => batch.delete(doc.ref));
    const buds = await db.collection('users').doc(userId).collection('budgets').get();
    buds.forEach(doc => batch.delete(doc.ref));
    
    await batch.commit();
    res.json({ success: true });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

app.delete('/api/admin/challenges/:id', async (req, res) => {
  try {
    await db.collection('challenges').doc(req.params.id).delete();
    res.json({ success: true });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

app.delete('/api/admin/feedbacks/:id', async (req, res) => {
  try {
    await db.collection('feedbacks').doc(req.params.id).delete();
    res.json({ success: true });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
});

// ==========================================
// 4. สั่งให้ Server เริ่มทำงาน
// ==========================================
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});

