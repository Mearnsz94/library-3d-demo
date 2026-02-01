import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js";
import { addItem, listItems, saveImageBlob, getDB } from "./db.js";

const logEl = document.getElementById("log");
function log(...args) {
  const line = args.join(" ");
  logEl.textContent = (logEl.textContent ? logEl.textContent + "\n" : "") + line;
  logEl.scrollTop = logEl.scrollHeight;
}

// --- Register Service Worker (offline + install) ---
(async function registerSW() {
  if (!("serviceWorker" in navigator)) {
    log("Service worker not supported.");
    return;
  }
  try {
    const reg = await navigator.serviceWorker.register("./sw.js");
    log("Service worker registered:", reg.scope);
  } catch (e) {
    log("Service worker registration failed:", e?.message || e);
  }
})();

// --- Three.js minimal scene ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 1.2, 3.5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// Lighting
scene.add(new THREE.AmbientLight(0xffffff, 0.7));
const dir = new THREE.DirectionalLight(0xffffff, 1);
dir.position.set(3, 5, 2);
scene.add(dir);

// Shelf
const shelf = new THREE.Mesh(
  new THREE.BoxGeometry(2.8, 0.08, 0.7),
  new THREE.MeshStandardMaterial({ color: 0x8b5a2b })
);
shelf.position.set(0, 0.4, 0);
scene.add(shelf);

// Books group
const booksGroup = new THREE.Group();
scene.add(booksGroup);

function makeBookMesh(i, color = 0x44aa88) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.6, 0.45),
    new THREE.MeshStandardMaterial({ color })
  );
  mesh.position.set(-1.25 + i * 0.22, 0.75, 0);
  return mesh;
}

function rebuildShelf(items) {
  while (booksGroup.children.length) booksGroup.remove(booksGroup.children[0]);

  // Place up to 12 items for demo
  const shown = items.slice(0, 12);
  shown.forEach((item, i) => {
    let color = 0x4aa3ff;        // book
    if (item.type === "manga") color = 0xffffff;
    if (item.type === "game")  color = 0xff4a4a;

    const mesh = makeBookMesh(i, color);
    mesh.userData.item = item;
    booksGroup.add(mesh);
  });
}

// Initial load from DB
(async function initFromDB() {
  const items = await listItems();
  log(`Loaded ${items.length} items from IndexedDB.`);
  rebuildShelf(items);
})();

window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// Simple animation
function animate() {
  requestAnimationFrame(animate);
  shelf.rotation.y += 0.002;
  renderer.render(scene, camera);
}
animate();

// --- UI handlers ---
document.getElementById("addBook").addEventListener("click", async () => {
  const item = await addItem("book");
  log("Added:", JSON.stringify(item));
  rebuildShelf(await listItems());
});
document.getElementById("addManga").addEventListener("click", async () => {
  const item = await addItem("manga");
  log("Added:", JSON.stringify(item));
  rebuildShelf(await listItems());
});
document.getElementById("addGame").addEventListener("click", async () => {
  const item = await addItem("game");
  log("Added:", JSON.stringify(item));
  rebuildShelf(await listItems());
});

document.getElementById("list").addEventListener("click", async () => {
  const items = await listItems();
  log("Items:\n" + JSON.stringify(items, null, 2));
});

// Upload image -> save blob into IndexedDB
document.getElementById("file").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const id = await saveImageBlob(file);
  log(`Saved image blob: ${file.name} (id=${id})`);
});

// Export -> items only + image metadata (not blobs, demo-only)
document.getElementById("export").addEventListener("click", async () => {
  const db = await getDB();
  const items = await db.getAll("items");
  const images = await db.getAll("images");

  const backup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    items,
    images: images.map(({ id, name, type, addedAt }) => ({ id, name, type, addedAt })),
  };

  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "library-3d-demo-backup.json";
  a.click();

  URL.revokeObjectURL(url);
  log("Exported backup JSON (items + image metadata).");
});

// Import -> items only (demo)
document.getElementById("import").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const text = await file.text();
  const backup = JSON.parse(text);

  const db = await getDB();
  for (const item of backup.items || []) {
    await db.put("items", item);
  }
  log("Imported items from backup.");
  rebuildShelf(await listItems());
});