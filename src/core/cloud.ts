// Remove undefined values (recursively) so a stray optional field never blocks a save.
// Firestore sentinels such as serverTimestamp() are class instances and pass through.
function defined<T>(value: T): T {
  if (Array.isArray(value)) return value.filter((x) => x !== undefined).map(defined) as T;
  const proto = value && typeof value === "object" ? Object.getPrototypeOf(value) : undefined;
  // Plain objects only (any realm): their prototype is Object.prototype, whose prototype is null.
  if (proto === null || (proto && Object.getPrototypeOf(proto) === null)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>))
      if (v !== undefined) out[k] = defined(v);
    return out as T;
  }
  return value;
}
const firebaseConfig = {
  apiKey: "AIzaSyBOBpwQLj6pGUHkBkD-aPk9W-jqdv-lsrs",
  authDomain: "hookline-composer.firebaseapp.com",
  projectId: "hookline-composer",
  storageBucket: "hookline-composer.firebasestorage.app",
  messagingSenderId: "261559687119",
  appId: "1:261559687119:web:ba2aa162e40747fd35e4ba",
};

let firebaseClient: ReturnType<typeof loadServices> | null;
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
  const [core, auth, db] = (await Promise.all(
    ["app", "auth", "firestore"].map(
      (name) => import(base + "firebase-" + name + ".js"),
    ),
  )) as [
    typeof import("@firebase/app"),
    typeof import("@firebase/auth"),
    typeof import("@firebase/firestore"),
  ];
  const local =
    ["localhost", "127.0.0.1"].includes(location.hostname) &&
    new URL(location.href).searchParams.has("emulators");
  const app = core.initializeApp(
    local
      ? { ...firebaseConfig, projectId: "demo-hookline", apiKey: "demo-key" }
      : firebaseConfig,
  );
  const session = auth.getAuth(app),
    store = db.getFirestore(app);
  if (local) {
    auth.connectAuthEmulator(session, "http://127.0.0.1:19099", {
      disableWarnings: true,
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
async function sendWorkspaceLink(email: string, remember: boolean) {
  const { auth, session } = await firebaseServices();
  await auth.sendSignInLinkToEmail(session, email, {
    url: emailReturnURL(),
    handleCodeInApp: true,
  });
  if (remember) {
    try {
      localStorage.setItem("hookline.link-email", email);
    } catch {}
  }
}
async function connectCloud(
  method: AuthMethod,
  email = "",
  password = "",
): Promise<CloudSession> {
  const { app, auth, db, session, store } = await firebaseServices();
  let user = session.currentUser;
  if (method === "link") {
    if (!auth.isSignInWithEmailLink(session, location.href))
      throw Error("Open the newest sign-in link from your email.");
    user = (await auth.signInWithEmailLink(session, email, location.href)).user;
    history.replaceState(null, "", emailReturnURL());
    try {
      localStorage.removeItem("hookline.link-email");
    } catch {}
  } else if (method === "password") {
    user = (await auth.signInWithEmailAndPassword(session, email, password))
      .user;
  } else if (method === "google") {
    user = (await auth.signInWithPopup(session, new auth.GoogleAuthProvider()))
      .user;
  }
  if (!user || !user.email)
    throw Error("Choose a sign-in method with an email address.");
  const member = user,
    memberEmail = user.email;
  const ref = (group: string, id: string) =>
    db.doc(store, "workspaces", "default", group, id);
  const memberRef = ref("members", member.uid);
  if (!(await db.getDocFromServer(memberRef)).exists()) {
    const inviteRef = ref("invites", memberEmail.toLowerCase());
    const invite = await db.getDocFromServer(inviteRef);
    if (!invite.exists())
      throw Error(
        "An invitation is needed for " +
          user.email +
          ". Ask a teammate to invite this address.",
      );
    const batch = db.writeBatch(store);
    batch.set(memberRef, {
      email: memberEmail.toLowerCase(),
      joinedAt: db.serverTimestamp(),
    });
    batch.delete(inviteRef);
    await batch.commit();
  }
  const records = db.collection(store, "workspaces/default/records");
  const unpack = (
    snapshot: import("@firebase/firestore").QuerySnapshot,
  ): WorkspaceRecords =>
    Object.fromEntries(snapshot.docs.map((doc) => [doc.id, doc.data()]));
  const initial = unpack(await db.getDocsFromServer(records));
  return {
    user,
    initial,
    listen: (next, fail) =>
      db.onSnapshot(
        records,
        { includeMetadataChanges: true },
        (snapshot) => {
          if (
            !snapshot.metadata.hasPendingWrites &&
            !snapshot.metadata.fromCache
          )
            next(unpack(snapshot));
        },
        fail,
      ),
    logout: () => auth.signOut(session),
    // Calls the `assist` Function (Claude). The controller falls back to the
    // built-in suggestions when this throws.
    async assist(kind, input) {
      type Functions = {
        getFunctions: (app: unknown) => unknown;
        httpsCallable: (
          fns: unknown,
          name: string,
          options?: { timeout?: number },
        ) => (data: unknown) => Promise<{ data: unknown }>;
      };
      const url = "https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js";
      const fns = (await import(url)) as Functions;
      const call = fns.httpsCallable(fns.getFunctions(app), "assist", {
        timeout: 70000,
      });
      return (await call({ kind, input })).data;
    },
    async invite(email) {
      await db.setDoc(ref("invites", email), {
        invitedBy: member.uid,
        createdAt: db.serverTimestamp(),
      });
      try {
        await sendWorkspaceLink(email, false);
        return { emailSent: true };
      } catch (error) {
        return { emailSent: false, error };
      }
    },
    async write(changes) {
      return db.runTransaction(store, async (tx) => {
        const docs = await Promise.all(
          changes.map((c) => tx.get(ref("records", c.id))),
        );
        const committed: WorkspaceRecords = {};
        changes.forEach(({ id, before, after }, i) => {
          const snap = docs[i],
            current = snap.data();
          if (before && id !== "focus" && (!snap.exists() || current?._removed))
            return;
          // Two teammates can develop the same idea simultaneously.
          if (!before && snap.exists() && !current?._removed) {
            committed[id] = current!;
            return;
          }
          const stamp = db.serverTimestamp(),
            prior = current?._audit as Audit | undefined;
          const audit = {
            createdBy: prior?.createdBy || member.uid,
            createdAt: prior?.createdAt || stamp,
            creator: prior?.creator || memberEmail,
            updatedBy: member.uid,
            updatedAt: stamp,
            editor: memberEmail,
          };
          const value = after
            ? WorkspaceSync.merge(before, after, current)
            : { _removed: true };
          // Firestore rejects undefined anywhere in a document; drop those keys.
          tx.set(snap.ref, defined({ ...value, _removed: !after, _audit: audit }));
          committed[id] = after
            ? {
                ...value,
                _audit: {
                  ...prior,
                  creator: audit.creator,
                  editor: memberEmail,
                },
              }
            : { _removed: true };
        });
        return committed;
      });
    },
  };
}
