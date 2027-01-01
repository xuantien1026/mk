# Fabric color compensation: shared colour profile plan

Today each machine keeps its own colour sets in a local file
(`%APPDATA%\Bu mau vai\bo-mau.json`, see `src/sets/store.js`). This is the "later iteration"
flagged in [`fabric-color-compensation-plan.md`](fabric-color-compensation-plan.md): let
several people build one common colour profile instead of each keeping their own.

## Current state

- `sets/store.js` + `sets/library.js` + `sets/color_set.js`: a library of named colour sets,
  one file, one machine. `color_set.js`'s entries are already keyed by design colour
  (`{ color, time, locked, history }`), with a locked entry protected from being overwritten.
- Manual sharing already exists, informally: `sets.js`'s `saveBackup`/`openBackup` write/read
  a `BUMAU1` `.txt` file. Importing one already does field-level merge (`addPairs`), not a
  whole-file overwrite — a locked entry on the receiving machine wins. This is the shape any
  real sync should keep.
- v3.5 had real sharing: each named set was a folder in a shared Google Drive. The rewrite
  removed it and, since nothing used it anymore, also dropped owner/"who locked it first"
  attribution. Both choices were right for a single-user rewrite; reviving multi-person
  contribution reopens both.

## Goals

- One shared colour profile per fabric/printer/temperature that several people add to.
- A print-tested, locked colour never gets silently clobbered by someone else's guess.
- Keeps working offline — shop-floor PCs aren't always online — local file stays the fallback.
- Minimal new infrastructure to run and own.

## Decisions (confirmed 2027-01-01)

### 1. Where the shared profile lives

**Option A — shared folder (Drive/OneDrive), syncing the raw JSON file.** No backend code,
fastest to ship — but it's exactly what v3.5 did and was removed for: two people editing at
once clobber each other at the whole-file level, no real auth, no audit trail. At best a
stopgap, not recommended as the answer.

**Decided: a small API inside `printop`.** Printop is already the Rails app deployed on
`mk-infra`'s droplets, and it already has `Employee`/`Session` auth, departments/roles, and
— tellingly — `FabricType`, `ColorConfirmationFile`, `ColorRetestRequest` models. This
feature's domain already half-exists there. New work is a controller + a couple of tables +
an auth token (below) + a sync layer behind `sets/store.js`. No new mk-infra module: it rides
printop's existing droplet, deploy pipeline and Spaces bucket. (A standalone service was
considered and dropped — it would duplicate employee/auth data printop already owns, for
what's fundamentally one Rails resource.)

### 2. Auth from the panel

Printop only has cookie-based employee login; there's no API-token pattern anywhere in the
app today (confirmed — grepped for one). A CEP panel doing a browser login flow from inside
its embedded webview, and keeping that session alive, is awkward and not what printop's
sessions are built for.

Decided: a `PersonalAccessToken` (`belongs_to :employee`), created from the employee's
printop profile page ("Lấy mã cho Bù màu vải"), pasted once into the panel's preferences and
sent as `Authorization: Bearer <token>`. Scoped to just this feature's endpoints and
revocable, so a token sitting on a shop-floor PC isn't a printop-wide credential.

**Correction found while implementing**: this isn't an optional extra layer to add later —
printop's *entire* domain is already behind Cloudflare Access (`mk-infra`'s
`printop_staff_on_warp` policy on `op.xuongmaymk.vn`/`op-staging.xuongmaymk.vn`, not just
`/admin` the way mkb2b is), so `/api/*` inherits it automatically; there's no bypass to add.
That policy's `decision = "non_identity"` means no interactive login, only a WARP
device-posture check — its own comment in `printop/staging.tf` notes this is "what gets the
iOS app straight through once WARP is connected," i.e. it's already built for non-browser
clients. `op.xuongmaymk.vn` is also already in the WARP split-tunnel list
(`split_tunnel.tf`). Any PC running printop's browser UI today is already WARP-enrolled, so
the panel's plain `fetch()` calls pass through the same way the iOS app's do — no `mk-infra`
change needed for this at all.

### 3. What "merge" means

The data model is already most of the way there — keep its shape, just do over the network
what `addPairs`/backup-import already do locally:

- Merge per `(set, design-colour-key)` entry, never per whole library.
- A locked entry the server already has wins outright over an incoming unlocked one.
- Between two unlocked values for the same key: newest time wins — but the **server** should
  stamp the received-at time, not trust the client's `Date.now()`; a machine with a wrong
  clock shouldn't get to win forever.
- Bring back per-entry attribution (`updatedBy`), deliberately dropped in the rewrite because
  nothing used it then. Something does now: showing who last touched a shared colour is what
  makes people trust the shared set enough to rely on it.

### 4. What identifies a "set" across people

A set's identity today is a free-text name (`library.js`'s `cleanSetName`). One person's
"Cotton 180" and another's "CT180" for the same fabric/printer/temperature won't merge —
they'll become two near-duplicate shared sets.

A canonical key (printop's existing `FabricType` + a printer id + temperature) was
considered and dropped for v1: `FabricType` is a pricing-tier catalog (`{name, tier}`, owned
by sales/pricing for the price grid, via the "Phân cấp chất liệu" dialog), not built for
colour identity — its granularity and ownership don't reliably track what the floor is
actually printing on. There's no printer/machine model in printop at all, so the printer axis
would mean inventing a whole new domain concept from scratch, before production has asked for
machines-as-a-thing for any other reason. And even a perfect catalog wouldn't give true
uniqueness — dye lots and ink batches drift regardless of fabric/printer/temperature being
identical, so a canonical key mainly prevents accidental duplicate *names*, not the deeper
"is this calibration still right" question (which locking already handles).

**Decided: accept near-duplicates in v1.** Free-text names, no dedup or merge tooling yet.
Revisit with fuzzy duplicate detection at push time, and/or a "merge these two sets" action
(Phase 3, below), once real usage shows how much duplication actually happens — rather than
building cleanup tooling for a problem that's still hypothetical. Only reach for the
`FabricType`/printer-catalog link if production independently ends up wanting machines or a
better-owned fabric catalog in printop for other reasons.

## Rollout

1. **Phase 1 — manual push/pull, opt-in.** Reuse the existing backup UX (`sets.js`'s
   `saveBackup`/`openBackup`) but pointed at the API: "Đẩy lên bộ chung" / "Lấy về bộ chung"
   per set. Nobody's current offline workflow changes until they click it. This phase proves
   the API, the token UX, and the merge logic with a human still deciding when to sync.
2. **Phase 2 — background sync.** Pull on panel open (merge silently), push on change
   (debounced). The local file becomes a pure offline cache/fallback — the same role
   `PREVIOUS`/`DAMAGED` play today for a corrupted file, now also covering "server
   unreachable."
3. **Phase 3 (optional) — a printop screen** to browse/edit the shared profile from a desk:
   who changed what, lock/unlock, and — once real usage shows how much near-duplication
   actually happens (§4) — fuzzy duplicate detection and a "merge these two sets" action.
   Fits naturally next to printop's existing `color_confirmations` screens.

## Infra

Nothing new in `mk-infra` for this — rides printop's existing droplets, Spaces bucket and
Kamal deploy, and inherits the existing whole-domain `printop_staff_on_warp` Access policy
for free (see §2's correction above). A machine needs WARP connected to reach the API at
all, same as it already needs to reach printop's own UI.

## Phase 1: detailed design

### Backend (printop) — schema

```
create_table :personal_access_tokens do |t|
  t.references :employee, null: false, foreign_key: true
  t.string :name, null: false            # "Máy P2 - Bù màu vải", so an employee can tell tokens apart
  t.string :token_digest, null: false    # SHA256 of the raw token; only the digest is ever stored
  t.datetime :last_used_at
  t.datetime :revoked_at
  t.timestamps
end
add_index :personal_access_tokens, :token_digest, unique: true

create_table :shared_color_sets do |t|
  t.string :name, null: false
  t.timestamps
end
add_index :shared_color_sets, :name, unique: true

create_table :shared_color_entries do |t|
  t.references :shared_color_set, null: false, foreign_key: true
  t.string :design_key, null: false      # "c-m-y-k", same format as cmykKey()
  t.string :fabric_key, null: false      # same format, the chosen fabric colour
  t.boolean :locked, null: false, default: false
  t.references :updated_by_employee, null: true, foreign_key: { to_table: :employees }
  t.timestamps
end
add_index :shared_color_entries, [:shared_color_set_id, :design_key], unique: true
```

Reuses the exact `"c-m-y-k"` string format `color/cmyk.js`'s `cmykKey`/`parseKey` already use
everywhere else (files, JS object keys), so neither side converts to a different shape just
to cross the wire. No change-history table for v1 — `updated_by`/`updated_at` gives the
attribution §3 asked for; a full audit log is Phase 3 territory if it turns out to matter.

### Model & merge

- `PersonalAccessToken.generate!(employee:, name:)` returns `{ token:, record: }` once; only
  `token_digest = Digest::SHA256.hexdigest(raw)` is persisted.
  `PersonalAccessToken.authenticate(raw)` looks up by digest, rejects a revoked one, touches
  `last_used_at`.
- `SharedColorSet#sync!(employee:, incoming:)` (mirrors what `color_set.js`'s `addPairs`
  already does locally): for each `(design_key, fabric_key, locked)` in `incoming`,
  - no existing entry → create it, `updated_by: employee`.
  - existing locked, incoming's `fabric_key` differs → skip; the proven colour doesn't move
    just because a client asked.
  - existing unlocked, or incoming says `locked: true` → overwrite with the incoming
    colour/lock, `updated_by: employee`.
  - Returns every entry in the set afterward, not just the ones touched — so the client
    applies the same merge it already has for backup import in one round trip, instead of
    guessing what changed.

  **Refines §3's "newest time wins" rule**: no timestamp comparison in v1. The client always
  pulls-and-merges a fresh copy before it pushes (below), so by push time it already reflects
  the latest shared state except for the user's own edits just now — which *should* win,
  being the freshest first-hand input. The rule collapses to: locked wins outright; otherwise
  whoever's sync call the server processes last wins. That avoids trusting any client's
  clock at all — the risk §3 flagged — without losing anything in practice, since a real
  conflict means two people calibrating the same fabric/printer/temperature within minutes of
  each other. Worth revisiting once there's real concurrent usage to look at, not worth
  building clock-sync machinery for ahead of time.

### API

Namespaced separately from printop's cookie-authenticated controllers — no CSRF, no session:

```
namespace :api do
  resources :shared_color_sets, only: %i[index], param: :name do
    post :sync, on: :member
  end
end
```

- `Api::BaseController < ActionController::Base` — `before_action :authenticate_token!`
  reads `Authorization: Bearer <token>`, sets `Current.employee` via
  `PersonalAccessToken.authenticate`, 401s otherwise. No Pundit policy beyond "must be an
  authenticated employee" — any employee may sync any shared set, matching the
  common-company-wide-profile intent.
- `GET /api/shared_color_sets` → `[{ name, entry_count, updated_at }]`. Not needed by Phase
  1's name-matched push/pull, but cheap to add now and useful for Phase 3's browse screen.
- `POST /api/shared_color_sets/:name/sync` — body `{ entries: [{ design_key, fabric_key,
  locked }] }`; creates the named set if it doesn't exist; runs `sync!`; responds with the
  full merged state: `{ entries: [{ design_key, fabric_key, locked, updated_by, updated_at
  }] }`.

  One endpoint, one round trip: push and pull are the same call, so the panel isn't making
  two network calls — and risking two different kinds of failure — for what's conceptually
  one action.

### Token issuance

A small addition to the existing `/account` page (`resource :account`): "Mã truy cập cho Bù
màu vải" — creating one shows the raw token once ("Hãy chép mã này ngay, sẽ không hiện lại
đâu"), the list shows existing tokens by name/last-used with a revoke action.
`resource :account do resources :personal_access_tokens, only: %i[create destroy] end`.

### Panel (fabric_color_compensation)

New files, in the same shape as the existing `files.js`/`set_file.js` split — a thin I/O
wrapper plus a pure module around it:

- `src/panel/net.js` — the network analogue of `panel/files.js`: wraps `window.fetch`, gives
  `{ postJSON(url, token, body) }` that throws a Vietnamese message on a network error or a
  non-2xx response, mirroring `files.js`'s `requireDone`. This becomes a new `platform.net`
  primitive alongside the existing `cep`/`files`/`storage`, and is what a new
  `test/helpers/fake_net.js` stubs for tests, next to the existing `fake_cep.js`/
  `fake_files.js`.
- `src/sets/shared_sync.js` — pure, mirrors `set_file.js`'s role: `syncPayload(set)` turns a
  colour set into the API's `entries` shape (reusing `pairsOf`/`cmykKey`, plus each entry's
  `locked` flag, which `pairsOf` doesn't carry today — a small addition there);
  `applySyncResult(set, response, time)` applies the server's returned entries onto the local
  set using the same "a locked local entry wins, otherwise take the incoming colour" rule
  `addPairs` already encodes — also adopting the server's `locked` flag (so a colour someone
  else just print-tested becomes locked locally too) and keeping `updatedBy` on the entry.
- `color_set.js` entries grow an `updatedBy` field (`null` until a sync sets it), alongside
  the existing `color`/`time`/`locked`/`history` — the attribution decided in §3.
- `panel/controllers/sets.js` gains a `syncSet` action, matching the single-endpoint design
  above, called the same way `saveBackup`/`openBackup` are today:
  `whileBusy(app, () => …)`, posting to `app.platform.net` with the token from
  `app.state.preferences.apiToken`. No token saved yet → the button explains why instead of
  firing ("Chưa có mã truy cập — lấy mã ở trang tài khoản trên printop.").
- `preferences.js` gains an `apiToken` field (default `null`), entered once through a small
  field next to the existing backup buttons in the Sets tab (`sets_screen.js`/`sets_view.js`)
  — not a new tab, to keep this additive to the tab that already owns "move colours between
  machines."
- UI copy matches the rest of the panel's tone: "Đẩy lên / Lấy về bộ chung", reusing the
  existing `setNotice(app, 'backup', …)` place for the result — the same spot
  `saveBackup`/`openBackup` already report through.

### Sequencing

1. Ship the printop migration + model + API + token UI first, behind auth, with no panel
   changes yet — it's new and inert until something calls it, safe to deploy on printop's
   normal release cadence on its own.
2. Add the panel changes in a second pass: `net.js`/`fake_net.js`, `shared_sync.js` (+ tests,
   to keep the 100%-coverage gate green), the sync button, the token field.
3. Hand tokens to a couple of pilot users before telling everyone — the first real test of
   the merge rule is two people actually pushing to the same set.

### Explicitly not in Phase 1

- Background/automatic sync (Phase 2).
- Duplicate detection or set-merging tooling (Phase 3, per §4's decision).
