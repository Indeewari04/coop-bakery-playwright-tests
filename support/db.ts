import { initializeApp, getApps, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { PROJECT_ID, AUTH_URL, FIRESTORE_HOST, FIRESTORE_PORT } from "./firebase-emulator";

// The Admin SDK talks to the emulators (never to a real project) and bypasses the security rules.
// Use it to prepare test data, then check what the website shows.
process.env.FIRESTORE_EMULATOR_HOST ||= `${FIRESTORE_HOST}:${FIRESTORE_PORT}`;
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= AUTH_URL.replace("http://", "");

const app: App = getApps()[0] || initializeApp({ projectId: PROJECT_ID });
export const adminAuth = getAuth(app);
export const adminDb = getFirestore(app);

/** Deletes every user and every document, so each test starts from an empty database. */
export async function resetEmulators() {
  const fsUrl = `http://${FIRESTORE_HOST}:${FIRESTORE_PORT}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
  const authUrl = `${AUTH_URL}/emulator/v1/projects/${PROJECT_ID}/accounts`;
  const [a, b] = await Promise.all([fetch(fsUrl, { method: "DELETE" }), fetch(authUrl, { method: "DELETE" })]);
  if (!a.ok || !b.ok) throw new Error("Could not reset the emulators. Are they running? Use `npm test`.");
}

export type TestUser = { uid: string; email: string; password: string };

export async function createUser(email: string, password = "Passw0rd!"): Promise<TestUser> {
  const u = await adminAuth.createUser({ email, password });
  return { uid: u.uid, email, password };
}

/** Creates a user and adds them to the bakery team (admins collection). */
export async function createTeamMember(role: "manager" | "staff", name = role === "manager" ? "Nimal Manager" : "Kamala Staff") {
  const user = await createUser(`${role}@bakery.test`);
  await adminDb.doc(`admins/${user.uid}`).set({ name, role });
  return user;
}

export type Product = { name: string; category: string; price: number; available?: boolean; description?: string; hero?: boolean; order?: number };

export const PRODUCTS: Product[] = [
  { name: "Sandwich Bread", category: "Bread", price: 180, order: 1 },
  { name: "Roast Paan", category: "Bread", price: 70, order: 2 },
  { name: "Fish Bun", category: "Buns", price: 90, order: 3 },
  { name: "Chicken Roll", category: "Short eats", price: 120, order: 4 },
  { name: "Butter Cake (500g)", category: "Cakes", price: 950, order: 5 },
];

export async function seedProducts(list: Product[] = PRODUCTS) {
  const ids: Record<string, string> = {};
  for (const p of list) {
    const ref = await adminDb.collection("products").add({ description: "", image: "", available: true, ...p });
    ids[p.name] = ref.id;
  }
  return ids;
}

export async function seedOrder(user: TestUser, overrides: Record<string, unknown> = {}) {
  const ref = await adminDb.collection("orders").add({
    userId: user.uid,
    email: user.email,
    customerName: "Sunil Perera",
    phone: "0771234567",
    type: "pickup",
    address: "",
    note: "",
    items: [{ id: "x", name: "Fish Bun", price: 90, qty: 2 }],
    total: 180,
    status: "pending",
    createdAt: FieldValue.serverTimestamp(),
    ...overrides,
  });
  return ref.id;
}

export async function getOrders() {
  const snap = await adminDb.collection("orders").get();
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, any>) }));
}
