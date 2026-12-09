// Generated from src/core/cloud.ts. Run npm run build; do not edit.
function defined(value) {
  if (Array.isArray(value)) return value.filter((x) => x !== void 0).map(defined);
  const proto = value && typeof value === "object" ? Object.getPrototypeOf(value) : void 0;
  if (proto === null || proto && Object.getPrototypeOf(proto) === null) {
    const out = {};
    for (const [k, v] of Object.entries(value))
      if (v !== void 0) out[k] = defined(v);
    return out;
  }
  return value;
}
const firebaseConfig = {
  apiKey: "AIzaSyBOBpwQLj6pGUHkBkD-aPk9W-jqdv-lsrs",
  authDomain: "hookline-composer.firebaseapp.com",
  projectId: "hookline-composer",
  storageBucket: "hookline-composer.firebasestorage.app",
  messagingSenderId: "261559687119",
  appId: "1:261559687119:web:ba2aa162e40747fd35e4ba"
};
let firebaseClient;
async function firebaseServices() {
  if (!firebaseClient)
    firebaseClient = loadServices().catch((error) => {
      firebaseClient = null;
      throw error;
    });
  return firebaseClient;
}
async function loadServices() {
  const base = "https://www.gstatic.com/firebasejs/11.10.0/";
  const [core, auth, db] = await Promise.all(
    ["app", "auth", "firestore"].map(
      (name) => import(base + "firebase-" + name + ".js")
    )
  );
  const local = ["localhost", "127.0.0.1"].includes(location.hostname) && new URL(location.href).searchParams.has("emulators");
  const app = core.initializeApp(
    local ? { ...firebaseConfig, projectId: "demo-hookline", apiKey: "demo-key" } : firebaseConfig
  );
  const session = auth.getAuth(app), store = db.getFirestore(app);
  if (local) {
    auth.connectAuthEmulator(session, "http://127.0.0.1:19099", {
      disableWarnings: true
    });
    db.connectFirestoreEmulator(store, "127.0.0.1", 18080);
  }
  await session.authStateReady();
  return { app, auth, db, session, store, local };
}
function emailReturnURL() {
  const url = new URL(location.pathname, location.origin);
  if (new URL(location.href).searchParams.has("emulators"))
    url.searchParams.set("emulators", "1");
  return url.href;
}
async function sendWorkspaceLink(email, remember) {
  const { auth, session } = await firebaseServices();
  await auth.sendSignInLinkToEmail(session, email, {
    url: emailReturnURL(),
    handleCodeInApp: true
  });
  if (remember) {
    try {
      localStorage.setItem("hookline.link-email", email);
    } catch {
    }
  }
}
async function connectCloud(method, email = "", password = "") {
  const { app, auth, db, session, store } = await firebaseServices();
  let user = session.currentUser;
  if (method === "link") {
    if (!auth.isSignInWithEmailLink(session, location.href))
      throw Error("Open the newest sign-in link from your email.");
    user = (await auth.signInWithEmailLink(session, email, location.href)).user;
    history.replaceState(null, "", emailReturnURL());
    try {
      localStorage.removeItem("hookline.link-email");
    } catch {
    }
  } else if (method === "password") {
    user = (await auth.signInWithEmailAndPassword(session, email, password)).user;
  } else if (method === "google") {
    user = (await auth.signInWithPopup(session, new auth.GoogleAuthProvider())).user;
  }
  if (!user || !user.email)
    throw Error("Choose a sign-in method with an email address.");
  const member = user, memberEmail = user.email;
  const ref = (group, id) => db.doc(store, "workspaces", "default", group, id);
  const memberRef = ref("members", member.uid);
  if (!(await db.getDocFromServer(memberRef)).exists()) {
    const inviteRef = ref("invites", memberEmail.toLowerCase());
    const invite = await db.getDocFromServer(inviteRef);
    if (!invite.exists())
      throw Error(
        "An invitation is needed for " + user.email + ". Ask a teammate to invite this address."
      );
    const batch = db.writeBatch(store);
    batch.set(memberRef, {
      email: memberEmail.toLowerCase(),
      joinedAt: db.serverTimestamp()
    });
    batch.delete(inviteRef);
    await batch.commit();
  }
  const records = db.collection(store, "workspaces/default/records");
  const unpack = (snapshot) => Object.fromEntries(snapshot.docs.map((doc) => [doc.id, doc.data()]));
  const initial = unpack(await db.getDocsFromServer(records));
  return {
    user,
    initial,
    listen: (next, fail) => db.onSnapshot(
      records,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (!snapshot.metadata.hasPendingWrites && !snapshot.metadata.fromCache)
          next(unpack(snapshot));
      },
      fail
    ),
    logout: () => auth.signOut(session),
    // Calls the `assist` Function (Claude). The controller falls back to the
    // built-in suggestions when this throws.
    async assist(kind, input) {
      const url = "https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js";
      const fns = await import(url);
      const call = fns.httpsCallable(fns.getFunctions(app), "assist", {
        timeout: 7e4
      });
      return (await call({ kind, input })).data;
    },
    async invite(email2) {
      await db.setDoc(ref("invites", email2), {
        invitedBy: member.uid,
        createdAt: db.serverTimestamp()
      });
      try {
        await sendWorkspaceLink(email2, false);
        return { emailSent: true };
      } catch (error) {
        return { emailSent: false, error };
      }
    },
    async write(changes) {
      return db.runTransaction(store, async (tx) => {
        const docs = await Promise.all(
          changes.map((c) => tx.get(ref("records", c.id)))
        );
        const committed = {};
        changes.forEach(({ id, before, after }, i) => {
          const snap = docs[i], current = snap.data();
          if (before && id !== "focus" && (!snap.exists() || current?._removed))
            return;
          if (!before && snap.exists() && !current?._removed) {
            committed[id] = current;
            return;
          }
          const stamp = db.serverTimestamp(), prior = current?._audit;
          const audit = {
            createdBy: prior?.createdBy || member.uid,
            createdAt: prior?.createdAt || stamp,
            creator: prior?.creator || memberEmail,
            updatedBy: member.uid,
            updatedAt: stamp,
            editor: memberEmail
          };
          const value = after ? WorkspaceSync.merge(before, after, current) : { _removed: true };
          tx.set(snap.ref, defined({ ...value, _removed: !after, _audit: audit }));
          committed[id] = after ? {
            ...value,
            _audit: {
              ...prior,
              creator: audit.creator,
              editor: memberEmail
            }
          } : { _removed: true };
        });
        return committed;
      });
    }
  };
}
