import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  Firestore,
  getFirestore,
  collection,
  getDocs,
  doc,
  setDoc,
  deleteDoc,
  writeBatch
} from 'firebase/firestore';
import fs from 'fs';
import path from 'path';
import { db as memoryDb } from './dbStore.js';

let firestoreDb: Firestore | null = null;

export function initFirestore() {
  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) {
      console.log('No firebase-applet-config.json found, skipping Firestore initialization.');
      return null;
    }

    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const app = getApps().length === 0 ? initializeApp({
      apiKey: config.apiKey,
      authDomain: config.authDomain,
      projectId: config.projectId,
      storageBucket: config.storageBucket,
      messagingSenderId: config.messagingSenderId,
      appId: config.appId,
    }) : getApp();

    firestoreDb = config.firestoreDatabaseId
      ? getFirestore(app, config.firestoreDatabaseId)
      : getFirestore(app);

    console.log('🔥 Firebase Firestore connected successfully to database:', config.firestoreDatabaseId || '(default)');
    return firestoreDb;
  } catch (err) {
    console.error('Error initializing Firestore:', err);
    return null;
  }
}

export async function syncFirestoreWithMemory() {
  const fdb = initFirestore();
  if (!fdb) return;

  try {
    const fetchCollection = async (collName: string) => {
      const snap = await getDocs(collection(fdb, collName));
      return snap.docs.map(d => d.data());
    };

    const seedCollection = async (collName: string, items: any[], idKey: string = 'id') => {
      if (!items || items.length === 0) return;
      console.log(`Seeding Firestore collection '${collName}' with ${items.length} initial records...`);
      const batch = writeBatch(fdb);
      for (const item of items) {
        const itemRef = doc(fdb, collName, String(item[idKey]));
        batch.set(itemRef, item);
      }
      await batch.commit();
    };

    // 1. Branches
    const branches = await fetchCollection('branches');
    if (branches.length > 0) {
      memoryDb.branches = branches as any;
    } else {
      await seedCollection('branches', memoryDb.branches, 'id');
    }

    // 2. Categories
    const categories = await fetchCollection('categories');
    if (categories.length > 0) {
      memoryDb.categories = categories as any;
    } else {
      await seedCollection('categories', memoryDb.categories, 'id');
    }

    // 3. Assets
    const assets = await fetchCollection('assets');
    if (assets.length > 0) {
      memoryDb.assets = assets as any;
    } else {
      await seedCollection('assets', memoryDb.assets, 'id');
    }

    // 4. Transfer Requests
    const transferRequests = await fetchCollection('transferRequests');
    if (transferRequests.length > 0) {
      memoryDb.transfers = transferRequests as any;
    } else {
      await seedCollection('transferRequests', memoryDb.transfers, 'id');
    }

    // 5. Notifications
    const notifications = await fetchCollection('notifications');
    if (notifications.length > 0) {
      memoryDb.notifications = notifications as any;
    } else {
      await seedCollection('notifications', memoryDb.notifications, 'id');
    }

    // 6. Audit Logs
    const auditLogs = await fetchCollection('auditLogs');
    if (auditLogs.length > 0) {
      memoryDb.auditLogs = auditLogs as any;
    } else {
      await seedCollection('auditLogs', memoryDb.auditLogs, 'id');
    }

    // 7. Sessions
    const sessions = await fetchCollection('userSessions');
    if (sessions.length > 0) {
      memoryDb.activeSessions = sessions as any;
    }

    console.log('✅ Firestore database loaded and synchronized with FAMS store.');
  } catch (err) {
    console.error('Failed to sync Firestore with memory:', err);
  }
}

export async function saveDocToFirestore(collName: string, docId: string, data: any) {
  if (!firestoreDb) return;
  try {
    await setDoc(doc(firestoreDb, collName, docId), data);
  } catch (err) {
    console.error(`Failed to save doc ${docId} to Firestore ${collName}:`, err);
  }
}

export async function deleteDocFromFirestore(collName: string, docId: string) {
  if (!firestoreDb) return;
  try {
    await deleteDoc(doc(firestoreDb, collName, docId));
  } catch (err) {
    console.error(`Failed to delete doc ${docId} from Firestore ${collName}:`, err);
  }
}
