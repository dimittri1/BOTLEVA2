# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/57fd5527-9ebb-4546-9431-f1814ea46b90

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/57fd5527-9ebb-4546-9431-f1814ea46b90) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

## Docker

Use an explicit env file with Docker Compose. If you run `docker compose up` without `--env-file`, Compose will only read `.env`, which in this project does not include the Docker settings.

Local stack:

```sh
docker compose --env-file .env.example up --build -d
```

Local stack with automatic IP detection, HTTPS for the panel, and public embed URLs by machine IP:

```powershell
powershell -ExecutionPolicy Bypass -File .\docker\start-local.ps1
```

This script also generates an IP certificate for `localhost`, `127.0.0.1`, and your current LAN IP, then imports the generated root CA into the current Windows user trust store.

Production-style stack:

```sh
docker compose --env-file .env.production up --build -d
```

VM stack with automatic VM IP detection:

```sh
bash ./docker/start-vm.sh
```

By default, the VM script uses `PROXY_TLS_MODE=files`, generates an HTTPS certificate for the VM IP, and prints the path of the generated root CA. Install that root CA on the client machines that will open the embeds by IP.

If the public embeds must work in third-party iframes without certificate warnings, use a real public host name on the VM and let Caddy obtain a trusted certificate:

```sh
BOTLEVA_PUBLIC_HOST=botleva.seu-dominio.com BOTLEVA_TLS_MODE=auto bash ./docker/start-vm.sh
```

In that mode, generated embed URLs use `https://botleva.seu-dominio.com/...` instead of the VM IP.

If `/test/...` opens directly but an iframe stays blank, the problem is certificate trust on the viewing device. Browsers do not show certificate warning interstitials inside iframes. For local/IP mode, install the generated `rootCA.crt` on every device that will open the iframe. For public internet browsers without client setup, use a public domain plus `BOTLEVA_TLS_MODE=auto`.

If you need a fresh production env file, start from `.env.production.example`.

If `3000` or `3080` are already in use, change `HTTPS_PORT`, `HTTP_PORT`, or `COMPOSE_PROJECT_NAME` in the selected env file before starting the stack.

`PUBLIC_EMBED_URL` controls the origin used in generated iframe/inline snippets. Use it when the admin panel is accessed by one host name but the public embed must use another host or IP.

For controlled environments using IP-only access, `start-local.ps1` and `start-vm.sh` already prepare HTTPS by IP with generated certificates. For public internet browsers outside your controlled machines, the viewing clients must trust the generated root CA, or you must switch to a publicly trusted certificate strategy.

## Render

Deploying only the web service to Render does not copy your local PostgreSQL data. In this project, the app reads `DATABASE_URL`, login queries `public.usuarios`, and uploaded assets live on the filesystem, so a successful container deploy alone is not enough for your local users/data to appear in production.

Recommended Render flow:

1. Create a Render Postgres database and connect the web service to it.
   You can do this manually in the dashboard, or use the included [`render.yaml`](./render.yaml) as a Blueprint so Render provisions both the web service and the database together.
2. Deploy with the included Docker image and Blueprint configuration.
   The runtime image now contains the dump from `Banco de dados/` and can restore it automatically on the first boot when `AUTO_RESTORE_DATABASE_DUMP=true` and the target database is empty.
3. Set the public URLs on the web service:
   - `PUBLIC_APP_URL=https://<your-render-host-or-domain>`
   - `PUBLIC_EMBED_URL=https://<your-render-host-or-domain>`
   - `VITE_PUBLIC_APP_URL=https://<your-render-host-or-domain>`
4. If you ever need to restore the dump manually into a fresh Render database, use the Render **External Database URL** on your own machine:

```sh
DATABASE_URL="postgresql://..." bash ./docker/restore-external-db.sh
```

The script restores `Banco de dados/db_cluster-11-02-2026@14-28-52.backup (1).gz` into the target database and then verifies that `public.usuarios`, `public.chatbots`, and `public.save_chatbot` exist.

Important Render notes:

- Free web services use an ephemeral filesystem, so local files do not survive redeploys, restarts, or spin-downs.
- Free web services cannot attach persistent disks.
- Free and paid services can persist relational data in Render Postgres.

That means your PostgreSQL data must live in Render Postgres, and any local uploaded files under `docker-data/storage` are separate from the database. If your chatbots depend on those files, you need an additional storage migration strategy for production.

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/57fd5527-9ebb-4546-9431-f1814ea46b90) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/tips-tricks/custom-domain#step-by-step-guide)
