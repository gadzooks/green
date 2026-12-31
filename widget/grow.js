// FitGrove: shows the tree on the iPhone Home Screen. Paste this whole file into Scriptable.
// Run it once in the app to enter the server address and read token.

const URL_KEY = "grow.url";
const TOKEN_KEY = "grow.readToken";
const REFRESH_MINUTES = 15;
const TIMEOUT_SECONDS = 10;

const files = FileManager.local();
const statePath = files.joinPath(files.documentsDirectory(), "grow-state-2.json");
const imagePath = files.joinPath(files.documentsDirectory(), "grow-tree-2.jpg");

const isSetUp = () => Keychain.contains(URL_KEY) && Keychain.contains(TOKEN_KEY);

/** @param {string} title @param {string} message */
async function tell(title, message) {
  const alert = new Alert();
  alert.title = title;
  alert.message = message;
  alert.addAction("OK");
  await alert.presentAlert();
}

/** Returns whether new details were saved. */
async function setUp() {
  const alert = new Alert();
  alert.title = "Connect to FitGrove";
  alert.message = "Enter the server address and the read token.";
  alert.addTextField("https://grow.example.workers.dev", Keychain.contains(URL_KEY) ? Keychain.get(URL_KEY) : "");
  alert.addSecureTextField("Read token", "");
  alert.addAction("Save");
  alert.addCancelAction("Cancel");
  if ((await alert.presentAlert()) === -1) return false;

  const url = alert.textFieldValue(0).trim().replace(/\/+$/, "");
  const token = alert.textFieldValue(1).trim();
  if (!/^https:\/\/[^/\s]+$/.test(url) || !token) {
    await tell("Not saved", "The address must look like https://grow.example.workers.dev, and the token can't be empty.");
    return false;
  }
  Keychain.set(URL_KEY, url);
  Keychain.set(TOKEN_KEY, token);
  return true;
}

/** Fetches the state and its picture, and caches them only once both have arrived. */
async function fetchTree() {
  const base = Keychain.get(URL_KEY);
  const request = new Request(`${base}/v1/tree`);
  request.headers = { Authorization: `Bearer ${Keychain.get(TOKEN_KEY)}` };
  request.timeoutInterval = TIMEOUT_SECONDS;
  const tree = await request.loadJSON();
  const status = request.response.statusCode;
  if (status === 401) throw new Error("Token rejected");
  if (status !== 200) throw new Error(`Server error ${status}`);

  const imageRequest = new Request(`${base}/art/${tree.tree}-${tree.season}-${tree.stage}-${tree.cond}.jpg`);
  imageRequest.timeoutInterval = TIMEOUT_SECONDS;
  const image = await imageRequest.loadImage();

  files.writeImage(imagePath, image);
  files.writeString(statePath, JSON.stringify({ tree, fetchedAt: Date.now() }));
  return { tree, image };
}

function readCache() {
  if (!files.fileExists(statePath) || !files.fileExists(imagePath)) return null;
  try {
    const { tree, fetchedAt } = JSON.parse(files.readString(statePath));
    return { tree, fetchedAt, image: files.readImage(imagePath) };
  } catch {
    return null;
  }
}

/** @param {number} fetchedAt */
function ageOf(fetchedAt) {
  const minutes = Math.max(0, Math.floor((Date.now() - fetchedAt) / 60000));
  if (minutes < 60) return `${minutes} min old`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} h old`;
  return `${Math.floor(minutes / 1440)} days old`;
}

/** @param {ListWidget} widget @param {string} text @param {number} size */
function addLine(widget, text, size) {
  const line = widget.addText(text);
  line.font = Font.semiboldRoundedSystemFont(size);
  line.textColor = new Color("#f5f2e0");
  line.shadowColor = new Color("#000000", 0.7);
  line.shadowRadius = 3;
  line.minimumScaleFactor = 0.7;
}

async function buildWidget() {
  const widget = new ListWidget();
  widget.backgroundColor = new Color("#0d1f17");
  widget.setPadding(12, 14, 12, 14);
  widget.refreshAfterDate = new Date(Date.now() + REFRESH_MINUTES * 60000);
  if (!isSetUp()) {
    addLine(widget, "Open Scriptable and run this script to connect", 13);
    return widget;
  }
  widget.url = Keychain.get(URL_KEY);

  let shown;
  let note = "";
  try {
    shown = await fetchTree();
  } catch (error) {
    const rejected = error instanceof Error && error.message === "Token rejected";
    const cached = readCache();
    if (!cached) {
      addLine(widget, rejected ? "Token rejected. Run the script in Scriptable to fix it." : "Can't reach FitGrove yet", 13);
      return widget;
    }
    shown = cached;
    note = `${rejected ? "Token rejected, " : ""}${ageOf(cached.fetchedAt)}`;
  }

  // The picture fills the widget, with the words along the bottom.
  widget.backgroundImage = shown.image;
  widget.addSpacer();
  const { growth, next } = shown.tree;
  addLine(widget, next === null ? `${growth} workouts` : `${growth} of ${next} workouts`, 14);
  if (note) addLine(widget, note, 11);
  return widget;
}

async function runInApp() {
  if (isSetUp()) {
    const menu = new Alert();
    menu.title = "FitGrove";
    menu.addAction("Preview widget");
    menu.addAction("Change address or token");
    menu.addCancelAction("Cancel");
    const choice = await menu.presentAlert();
    if (choice === -1) return;
    if (choice === 1 && !(await setUp())) return;
  } else if (!(await setUp())) {
    return;
  }
  await (await buildWidget()).presentSmall();
}

if (config.runsInWidget) Script.setWidget(await buildWidget());
else await runInApp();
Script.complete();
