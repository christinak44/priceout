# Deploying the Priceprism backend

The backend is a single container (`Dockerfile`) serving the API, the landing
page (`/`), the dashboard (`/dashboard/`), the privacy policy (`/privacy`), and
Swagger (`/docs`). Any host that runs a container works. Below: Fly.io, Render,
Railway. Pick one — you only need an account there, no other paid feeds.

> **DB note:** the default is SQLite. In a container that's ephemeral, so mount a
> persistent volume and point `PRICEPRISM_DATABASE_URL` at it (configs below).
> SQLite is fine for a small beta; move to Postgres when [issue #3] lands.

## Environment variables

| Var | Purpose | Example |
|---|---|---|
| `PORT` | Port to bind (most hosts inject this) | `8080` |
| `PRICEPRISM_DATABASE_URL` | DB URL — set to a persistent path | `sqlite+aiosqlite:////data/priceprism.db` |
| `USE_MOCK_DATA` | Keep `true` (baseline stays dormant) | `true` |

## Option A — Fly.io (config included: `fly.toml`)

```bash
brew install flyctl && fly auth login
fly launch --no-deploy            # or `fly apps create <name>` and edit app= in fly.toml
fly volumes create priceprism_data --size 1 --region iad
fly deploy
fly open                          # prints https://<app>.fly.dev
```

## Option B — Render (default, no CLI) ⭐

A Blueprint is committed (`render.yaml`), so this is one flow:

1. Push the repo to GitHub (done).
2. Render → **New → Blueprint** → connect `christinak44/priceprism`.
3. Render reads `render.yaml`: a Docker web service, health check on `/health`,
   a 1 GB disk mounted at `/data`, and `PRICEPRISM_DATABASE_URL` pointing there.
4. Approve → deploy. Your API is at `https://priceprism.onrender.com` (or your
   custom domain later).

**Cost:** the disk needs a paid **Starter** instance (~$7/mo). The free tier is
ephemeral and would lose crowd data on redeploy/spin-down — not suitable for a
data-collecting beta. Seed prototype data after first deploy with
`python scripts/seed_from_prototypes.py` (or start clean).

## Option C — Railway (no CLI)

New Project → Deploy from GitHub repo → it builds the `Dockerfile`. Add a
**Volume** mounted at `/data`, set the same `PRICEPRISM_DATABASE_URL`, deploy.
Railway injects `PORT` automatically.

## Smoke test after deploy

```bash
curl https://<your-host>/health          # {"status":"ok"}
curl -s -o /dev/null -w "%{http_code}\n" https://<your-host>/     # 200 (landing)
```

## After the API is live — point the extension at it

1. Add the host to `extension/manifest.json` `host_permissions`, e.g.
   `"https://<your-host>/*"` (keep `http://localhost:8080/*` for dev).
2. In the extension: right-click the icon → **Options** → set the API base URL to
   `https://<your-host>` → Save. (Or set `DEFAULT_API_BASE` in
   `extension/background.js` before zipping for the store.)
3. Continue with the private-beta steps in [`LAUNCH.md`](LAUNCH.md).

[issue #3]: https://github.com/christinak44/priceprism/issues/3
