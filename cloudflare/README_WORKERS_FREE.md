# Guide de déploiement complet sur Cloudflare Workers Free — 4EVER Madagascar

Ce guide documente l'adaptation complète du site **4EVER Madagascar** (frontend React 19 + Vite 8 + backend `/api/*`) pour **Cloudflare Workers Free**, **sans Google Cloud Billing**, tout en préservant **strictement** :
- l'interface publique, les typographies, les animations, les couleurs, les motifs officiels et les illustrations N&B ;
- les fonctionnalités du catalogue, les demandes de devis sans pièces jointes et les **9 modules administratifs** (`/admin`) ;
- votre base D1 existante **`forever-madagascar-db`** (aucune 2e base créée) ;
- votre compte **Super Admin existant**, vos sessions actives, vos mots de passe hachés et votre `SESSION_SECRET` ;
- votre mode local Express (`npm run dev` sur le port `3000`).

> **Séparation des projets Cloudflare** :
> - `cloudflare/site-worker/wrangler.toml` déploie **`forever-madagascar-site`** (ce site complet).
> - Il est **totalement distinct** de **`4EVER CMP`** et de **`forever-d1-bridge`** (`cloudflare/d1-bridge-worker/`), qui restent intacts.

---

## 1. Audit de compatibilité (Node/Express vs Cloudflare Workers Free)

| Composant / API Node | Compatibilité Workers Free | Décision & Implémentation |
| :--- | :--- | :--- |
| **Express (`express`, `app.listen`, `multer`)** | **Incompatible** (runtime Node HTTP / flux disque) | Remplacé dans `cloudflare/site-worker/worker.ts` par un routeur Web Standards `Request` / `Response` (`export default { fetch }`), avec parité 1:1 des routes `/api/*`, `/sitemap.xml` et `/robots.txt`. |
| **Static Assets (`dist/` + SPA `/admin` & public)** | **Compatible nativement** (`[assets]`) | Servi par Cloudflare Workers Static Assets (`directory = "../../dist"`, `not_found_handling = "single-page-application"`, `run_worker_first = ["/api/*", "/sitemap.xml", "/robots.txt"]`) **sans invoquer le Worker ni consommer le quota CPU** pour les pages et images. |
| **`node:sqlite` / `node:fs` / `data/4ever.sqlite`** | **Incompatible** (pas de système de fichiers ni SQLite local) | Remplacé par le binding natif **`env.DB`** (`[[d1_databases]]` → `forever-madagascar-db`) dans `cloudflare/site-worker/lib/db.ts` et `lib/store.ts`. Aucun repli SQLite ou fichier local. |
| **Cloudflare R2 (`@aws-sdk/client-s3`)** | **Reporté** | Désactivé proprement (`HTTP 503 FILE_STORAGE_DISABLED`) sur `/api/admin/upload`, `/api/admin/media/upload-multiple`, `/api/admin/catalogue-pdf` et `/api/quotes` si un fichier non vide (`size > 0`) est joint. |
| **Nodemailer (`nodemailer`, SMTP TCP port 465/587)** | **Incompatible** (pas de sockets SMTP sortantes en Workers HTTP) | Remplacé dans `cloudflare/site-worker/lib/mailer.ts` par une API e-mail **HTTP `fetch()`** compatible Workers (**Resend HTTP API** via `RESEND_API_KEY` ou **Brevo HTTP API** via `BREVO_API_KEY`). Sans clé configurée, les demandes restent enregistrées dans D1 avec `emailSent: false`. |
| **Hachage mots de passe (`crypto.scryptSync`)** | **Partiellement compatible (attention au quota CPU 10 ms)** | `cloudflare/site-worker/lib/auth.ts` utilise `WebCrypto PBKDF2-SHA256` (`100 000` itérations) pour tout nouveau mot de passe/collaborateur ET conserve `scrypt` asynchrone (`nodejs_compat` via `node:crypto`) pour vérifier les mots de passe existants dans `forever-madagascar-db` **sans modifier ni réinitialiser votre Super Admin**. Voir la section Limites ci-dessous. |
| **Cookies & sessions (`HMAC-SHA256`, `SHA-256`)** | **100 % Compatible** | Implémenté en WebCrypto (`crypto.subtle`) avec exactement le même format `4ever_admin_session` (`sessionId.rawSecret.hmacBase64Url`) que Express. Les sessions existantes dans `admin_sessions` restent valides si le même `SESSION_SECRET` est conservé. |

---

## 2. Vérification des limites Cloudflare Workers Free

| Ressource Workers Free | Limite officielle | Valeur mesurée du projet | Statut |
| :--- | :--- | :--- | :--- |
| **Taille du script Worker (compressé gzip)** | **3 MiB** (`3 145 728` octets) | **16,59 KiB** (`16 987` octets gzip / `60 550` octets minifiés) | **Largement conforme (0,54 % du quota)** |
| **Nombre de fichiers statiques (`dist/`)** | **20 000** fichiers | Build React/Vite complet (~9,2 MiB au total) | **Conforme** |
| **Taille max d'un fichier statique (`[assets]`)** | **25 MiB** par fichier | Plus gros fichier : `1,2 MiB` (`habillage-plv-1_*.jpg`), JS principal `270,41 KiB` gzip | **Conforme** |
| **Requêtes / jour** | **100 000** req/jour (Worker) | Les assets & routes HTML publiques/`/admin` ne consomment **aucune invocation Worker** grâce à `[assets]` | **Optimisé** |
| **Temps CPU par requête (`fetch`)** | **10 ms** max sur Workers Free | Routes publiques, CRUD catalogue, devis, sessions HMAC : **< 2–3 ms**.<br>**POINT DE VIGILANCE** : la vérification héritée `scrypt` (`N=16384`) du Super Admin existant est ~3× plus lourde que PBKDF2 (mesuré en conteneur Node : `59,64 ms` pour `scrypt` vs `18,41 ms` pour `PBKDF2`). Sur les serveurs edge Cloudflare, `PBKDF2` passe généralement sous 10 ms, mais `scrypt` peut approcher ou dépasser les **10 ms CPU** (Erreur Cloudflare `1102`) lors de `POST /api/admin/login`. | **À tester dès le 1er login avec `npx wrangler tail`** |

### Conduite à tenir si `POST /api/admin/login` déclenche une Erreur `1102` (CPU > 10 ms) sur Workers Free
1. **Ne recréez pas le compte Super Admin** et **ne créez pas de 2e base D1**.
2. Vérifiez d'abord si votre navigateur possède déjà une session active (les cookies existants utilisent HMAC-SHA256 < 0,2 ms et évitent `scrypt`).
3. Si vous devez vous reconnecter et que Cloudflare Workers Free retourne `1102` sur `scrypt` :
   - soit vous mettez à niveau uniquement le champ `password_hash` de votre Super Admin existant vers le format `pbkdf2$sha256$100000$<saltHex>$<hashHex>` dans `forever-madagascar-db` (compatible à la fois avec Express et Workers, sans changer votre e-mail, rôle, ID ou mot de passe en clair) ;
   - soit vous passez sur Workers Paid (limite CPU portée à 30 secondes).

---

## 3. Alternative e-mail HTTP à Nodemailer (Resend ou Brevo)

Nodemailer utilise des connexions TCP SMTP directes impossibles sur Workers HTTP standard. `cloudflare/site-worker/lib/mailer.ts` utilise exclusivement `fetch()` :

1. **Option 1 — Resend (recommandé, plan gratuit jusqu'à 3 000 e-mails/mois)** :
   - Créez une clé API sur `resend.com` et vérifiez votre domaine d'expédition.
   - Ajoutez le secret `RESEND_API_KEY` sur le Worker.
2. **Option 2 — Brevo (ex-Sendinblue, plan gratuit 300 e-mails/jour)** :
   - Créez une clé API v3 sur `app.brevo.com`.
   - Ajoutez le secret `BREVO_API_KEY` sur le Worker.
3. **Sans clé configurée** :
   - Aucun blocage : les demandes de devis sans pièce jointe et les messages de contact sont enregistrés dans D1 (`quotes` / `contact_messages`) et visibles dans `/admin`, avec `emailSent: false`.

---

## 4. Configuration Wrangler dédiée

Fichier : `cloudflare/site-worker/wrangler.toml`

- `name = "forever-madagascar-site"` *(séparé de `4EVER CMP` et de `forever-d1-bridge`)*
- `main = "worker.ts"`
- `compatibility_flags = ["nodejs_compat"]` *(requis uniquement pour la vérification rétrocompatible `scrypt` des mots de passe existants)*
- `[assets]` : sert `../../dist` en SPA (`not_found_handling = "single-page-application"`) et route `/api/*`, `/sitemap.xml`, `/robots.txt` vers le Worker en priorité (`run_worker_first`).
- `[[d1_databases]]` : pointe directement vers votre base existante `forever-madagascar-db` (binding `DB`).

---

## 5. Commandes de déploiement — Windows PowerShell

> **Important** : Exécutez ces commandes vous-même depuis PowerShell à la racine du projet. **Aucun déploiement automatique n'a été lancé.**

### Étape 1 — Récupérer l'UUID de votre base D1 existante `forever-madagascar-db`
```powershell
npx wrangler login
npx wrangler d1 list
```
Repérez la ligne `forever-madagascar-db` et copiez son `uuid`.

### Étape 2 — Renseigner `database_id` dans `cloudflare/site-worker/wrangler.toml`
Ouvrez `cloudflare/site-worker/wrangler.toml` et remplacez **uniquement** :
```toml
database_id = "REMPLACER_PAR_UUID_DE_forever-madagascar-db"
```
par votre UUID réel. *(Ne modifiez pas `database_name = "forever-madagascar-db"` et ne créez pas de nouvelle base.)*

### Étape 3 — Configurer les secrets du Worker (sans écraser vos sessions existantes)
Placez-vous dans le dossier du Worker :
```powershell
Set-Location cloudflare\site-worker
```

1. **`SESSION_SECRET` (OBLIGATOIRE — réutilisez EXACTEMENT votre secret actuel)** :
   > Utilisez la **même valeur** de `SESSION_SECRET` que celle utilisée lors de la création de vos sessions dans D1, afin de ne pas invalider vos sessions existantes.
   ```powershell
   npx wrangler secret put SESSION_SECRET
   ```

2. **E-mail HTTP transactionnel (OPTIONNEL — choisissez Resend OU Brevo)** :
   ```powershell
   # Option A : Resend
   npx wrangler secret put RESEND_API_KEY

   # OU Option B : Brevo
   npx wrangler secret put BREVO_API_KEY
   ```
   *(Si vous configurez un domaine d'expédition vérifié, renseignez `EMAIL_FROM` et `APP_URL` dans `cloudflare/site-worker/wrangler.toml` sous `[vars]`.)*

### Étape 4 — Construire le frontend et vérifier à blanc (`--dry-run`)
Revenez à la racine du projet :
```powershell
Set-Location ..\..
npm run build
Set-Location cloudflare\site-worker
npx wrangler deploy --dry-run
```
Vérifiez que `--dry-run` génère le bundle sans erreur et inclut bien `../../dist`.

### Étape 5 — Déployer sur Cloudflare Workers Free
```powershell
npx wrangler deploy
```
Notez l'URL affichée, par exemple : `https://forever-madagascar-site.<votre-sous-domaine>.workers.dev`.

---

## 6. Vérifications post-déploiement (Windows PowerShell)

Remplacez `<URL_WORKER>` par votre URL déployée :

```powershell
# 1. Santé API, binding natif D1 et statut R2 reporté
Invoke-RestMethod -Uri "<URL_WORKER>/api/health"

# 2. Bootstrap public (catégories, produits, pôles, réalisations depuis D1)
Invoke-RestMethod -Uri "<URL_WORKER>/api/public/bootstrap"

# 3. Route API inconnue -> doit retourner 404 JSON (pas HTML SPA)
try { Invoke-WebRequest -Uri "<URL_WORKER>/api/inexistant" } catch { $_.Exception.Response.StatusCode }

# 4. Vérifier les routes SPA publiques et /admin (doivent renvoyer 200 HTML)
(Invoke-WebRequest -Uri "<URL_WORKER>/").StatusCode
(Invoke-WebRequest -Uri "<URL_WORKER>/catalogue").StatusCode
(Invoke-WebRequest -Uri "<URL_WORKER>/admin").StatusCode

# 5. Vérifier le statut admin (configured=true, locked=true, dbDriver="d1-native")
Invoke-RestMethod -Uri "<URL_WORKER>/api/admin/status"

# 6. Ouvrir les logs temps réel et tester la connexion Super Admin dans /admin
npx wrangler tail
```

Tests manuels recommandés dans le navigateur après déploiement :
1. Ouvrir `<URL_WORKER>/admin` : vérifier que l'écran demande la connexion (**et non** l'initialisation), puis se connecter avec votre Super Admin existant tout en surveillant `npx wrangler tail` (aucune erreur `1102`).
2. Vérifier la visibilité des 9 modules d'administration, des devis et du catalogue existants.
3. Tester une demande de devis **sans pièce jointe** sur `/devis` et vérifier son apparition dans `/admin`.
4. Tester qu'une demande avec pièce jointe ou un upload admin retourne proprement le message R2 temporairement reporté (`503`).

---

## 7. Procédure de retour arrière (Rollback)

Votre base D1 **`forever-madagascar-db`**, le worker **`forever-d1-bridge`** et le serveur **`server.ts`** Node/Express restent intacts.

### Cas A — Revenir instantanément à la version précédente du Worker
Depuis `cloudflare\site-worker` :
```powershell
npx wrangler deployments list
npx wrangler rollback <DEPLOYMENT_ID_PRECEDENT>
```

### Cas B — Supprimer le routage personnalisé / désactiver `forever-madagascar-site` et revenir à Express + D1 Bridge
1. Si vous avez attaché un domaine personnalisé sur `forever-madagascar-site`, détachez la route / le Custom Domain depuis **Dashboard Cloudflare → Workers & Pages → forever-madagascar-site → Settings → Domains & Routes**, puis repointez le DNS vers votre serveur Node/Express.
2. Les données écrites dans `forever-madagascar-db` pendant l'exécution sur Workers Free sont **immédiatement lisibles** par Node/Express + `forever-d1-bridge` (schéma 100 % identique, hachages `scrypt` et `pbkdf2$sha256$` lus des deux côtés).
3. En cas de suppression définitive du Worker de test :
   ```powershell
   Set-Location cloudflare\site-worker
   npx wrangler delete
   ```
   *(Cela supprime uniquement le Worker `forever-madagascar-site` et ne supprime **jamais** votre base D1 `forever-madagascar-db`.)*
