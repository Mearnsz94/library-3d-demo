import { openDB } from "https://cdn.jsdelivr.net/npm/idb@8/+esm";

export async function getDB() {
  return openDB("library-3d-demo", 1, {
    upgrade(db) {
      db.createObjectStore("items", { keyPath: "id" });
      db.createObjectStore("images", { keyPath: "id" });
      db.createObjectStore("meta", { keyPath: "key" });
    },
  });
}

export async function addItem(type) {
  const db = await getDB();
  const item = {
    id: crypto.randomUUID(),
    type,
    title: `${type.toUpperCase()} — ${new Date().toLocaleString()}`,
    addedAt: Date.now(),
    // optional: link to an image id later
    imageId: null,
  };
  await db.put("items", item);
  return item;
}

export async function listItems() {
  const db = await getDB();
  return db.getAll("items");
}

export async function saveImageBlob(file) {
  const db = await getDB();
  const id = crypto.randomUUID();
  await db.put("images", {
    id,
    name: file.name,
    type: file.type,
    blob: file,
    addedAt: Date.now(),
  });
  return id;
}

export async function getImageBlob(id) {
  const db = await getDB();
  const row = await db.get("images", id);
  return row?.blob ?? null;
}