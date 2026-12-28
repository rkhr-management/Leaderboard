import { initializeApp } from 'firebase/app';
import { doc, type Firestore, getDocFromServer, getFirestore } from 'firebase/firestore';

interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain?: string;
  firestoreDatabaseId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
}

const hasImportMetaEnv: boolean =
  typeof import.meta !== 'undefined' && Boolean(import.meta.env);

const localConfigModules: Record<string, { default?: FirebaseAppletConfig }> =
  hasImportMetaEnv
    ? (import.meta.glob('../firebase-applet-config.json', {
        eager: true,
      }) as Record<string, { default?: FirebaseAppletConfig }>)
    : {};

function resolveFirebaseConfig(): FirebaseAppletConfig | null {
  // Read literal import.meta.env.VITE_* properties so Vite statically inlines them in prod builds.
  const rawJson = hasImportMetaEnv ? import.meta.env.VITE_FIREBASE_CONFIG : undefined;
  if (typeof rawJson === 'string' && rawJson.trim().length > 0) {
    try {
      const parsed = JSON.parse(rawJson) as Partial<FirebaseAppletConfig>;
      if (parsed.apiKey && parsed.projectId && parsed.appId && parsed.firestoreDatabaseId) {
        return parsed as FirebaseAppletConfig;
      }
      console.error(
        'VITE_FIREBASE_CONFIG is missing required fields (apiKey, projectId, appId, firestoreDatabaseId).'
      );
    } catch {
      console.error('Invalid VITE_FIREBASE_CONFIG JSON.');
    }
  }

  const apiKey = hasImportMetaEnv ? import.meta.env.VITE_FIREBASE_API_KEY : undefined;
  const projectId = hasImportMetaEnv ? import.meta.env.VITE_FIREBASE_PROJECT_ID : undefined;
  const appId = hasImportMetaEnv ? import.meta.env.VITE_FIREBASE_APP_ID : undefined;
  const firestoreDatabaseId = hasImportMetaEnv
    ? import.meta.env.VITE_FIREBASE_DATABASE_ID
    : undefined;

  if (apiKey && projectId && appId && firestoreDatabaseId) {
    return {
      apiKey,
      authDomain: hasImportMetaEnv ? import.meta.env.VITE_FIREBASE_AUTH_DOMAIN : undefined,
      projectId,
      storageBucket: hasImportMetaEnv ? import.meta.env.VITE_FIREBASE_STORAGE_BUCKET : undefined,
      messagingSenderId: hasImportMetaEnv
        ? import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID
        : undefined,
      appId,
      firestoreDatabaseId,
    };
  }

  const localConfig = localConfigModules['../firebase-applet-config.json']?.default;
  if (localConfig?.apiKey && localConfig?.projectId && localConfig?.firestoreDatabaseId) {
    return localConfig;
  }

  return null;
}

const firebaseConfig = resolveFirebaseConfig();
const demoModeFlag = hasImportMetaEnv ? import.meta.env.VITE_DEMO_MODE : undefined;

export const isFirebaseConfigured: boolean = Boolean(firebaseConfig);
export const isDemoMode: boolean = !isFirebaseConfigured || demoModeFlag === 'true';

let cachedDb: Firestore | null = null;

function initFirestore(): Firestore | null {
  if (!firebaseConfig || isDemoMode) return null;
  if (cachedDb) return cachedDb;
  const app = initializeApp(firebaseConfig);
  cachedDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  return cachedDb;
}

export const db: Firestore = (initFirestore() ?? (null as unknown as Firestore));

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (!isFirebaseConfigured || isDemoMode || !db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (isFirebaseConfigured && !isDemoMode) {
  testConnection();
}
