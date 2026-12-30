# 🇯🇵 Kaiwa Live (kaiwa.live) — AI Japanese Mastery & JLPT Prep Platform

[![CI](https://github.com/Farhodoff/kaiwa.live/actions/workflows/ci.yml/badge.svg)](https://github.com/Farhodoff/kaiwa.live/actions/workflows/ci.yml)
[![Live App](https://img.shields.io/badge/Live_Demo-kaiwa.live-rose?style=for-the-badge&logo=vercel)](https://kaiwa.live/)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg?style=for-the-badge)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18.0+-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8.0+-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4+-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Database_%26_Auth-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Vercel-Hosting-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com/)

A full-stack, AI-powered **Japanese Language (JLPT N5 – N1 & 0-Level Beginners)** learning platform. It takes learners from Hiragana/Katakana through JLPT N5–N1 exam readiness with Yuki Sensei AI voice coaching (DeepSeek + Azure Speech), Anki SM-2 flashcards, KanjiVG stroke practice, JLPT-format mock exams, and adaptive study roadmaps.

Live: [https://kaiwa.live](https://kaiwa.live)

---

## 🇺🇿 O'zbekcha Sharh (Uzbek Summary)

**Kaiwa Live** (kaiwa.live) — Yapon tilini noldan boshlab **JLPT N5 dan N1 gacha** o'rganish va imtihonlarga tizimli tayyorgarlik ko'rish uchun mo'ljallangan ixtisoslashtirilgan AI platforma.

### ✨ Asosiy Imkoniyatlar:

- 🎙️ **Speaking Sensei (Hands-free Ovozli Muloqot & ProjectOrb):**
  - **ProjectOrb Hamrohi:** Real-time ovoz balandligiga moslashuvchi (Idle, Listening, Speaking) interaktiv gradient sharcha.
  - **To'liq Hands-free Tartib:** Tugmalarsiz, tabiiy navbat almashinuvchi (turn-taking), so'zlashuv to'xtashini avtomatik sezuvchi ovozli suhbat.
  - **Xatolarni Jonli Tuzatish & Yangi So'zlar:** Suhbat davomida real-time transkripsiya, grammatik tuzatishlar va furigana/tarjimasi bilan yangi lug'at yig'uvchi panel.

- 🌸 **140 ta Darsdan Iborat To'liq O'quv Dasturi (N5 – N1):**
  - **Minna no Nihongo Shokyu 1 & 2 (N5 – N4: 50 Dars):** 1,135+ tayanch so'z, 144+ grammatik formula, Furigana, interaktiv Learn/Practice/Test bosqichlari va jonli audio dialoglar.
  - **N3 O'rta Bosqich (30 Dars):** Kundalik ijtimoiy hayot, do'kon, sayohat va idora muloqotlari.
  - **N2 Yuqori Bosqich (30 Dars):** Rasmiy ish yozishmalari (Business E-mail), e'lonlar, gazeta maqolalari, Keigo fe'llar matritsasi (Sonkeigo, Kenjougo, Teineigo) va 6 xil asosiy turg'un ibora (Collocations).
  - **N1 Mukammal Bosqich (30 Dars):** Ijtimoiy-siyosiy publitsistika (社説 - Shasetsu), falsafiy va ilmiy maqolalar (学術論説), abstrakt dalillar tahlili, ikkilangan hurmat xatolari (二重敬語) va sinonimlar nozik farqi.
  - **Curriculum Coverage Reporter (`CurriculumCoverageReportService`):** Barcha 60 ta N2/N1 darsini 5 ta mahorat (Vocabulary, Grammar, Kanji, Reading, Listening) bo'yicha avtomatik audit qiluvchi tahlil xizmati.

- ⛩️ **JLPT Master Hub (N5–N1 & 0-Level):**
  - **Hiragana & Katakana 0-Level:** Alifboni noldan boshlovchilar uchun interaktiv kartochkalar va talaffuz audiolari.
  - **Kanji Canvas & Stroke Practice:** KanjiVG xalqaro standarti asosida chiziqlar tartibi animatsiyasi va interaktiv chizish kanvasi.
  - **Furigana Engine:** Barcha yaponcha matnlarda kanji ustida o'qilishini (hiragana) avtomatik ko'rsatish.
  - **Bunpou & Dokkai:** Har bir daraja bo'yicha grammatika qoidalari, jonli misol gaplar va o'qish matnlari.
  - **JLPT Mock Imtihonlari:** N5 dan N1 gacha Moji/Goi, Dokkai va Choukai (tinglash) formatidagi amaliy testlar va rasmiy vaqt mezonidagi sinovlar.

- 🏛️ **Admin Imtihon Boshqaruvi va Xavfsiz Workflow (Exam Governance):**
  - **Tranzaksion Rollback:** Imtihon savollarini ommaviy yuklashda bitta savol xato bo'lsa ham butun import xavfsiz bekor qilinadi.
  - **Publish Snapshot Gate:** Imtihonni `published` holatiga o'tkazishdan oldin `exam_content_versions` jadvaliga avtomatik snapshot olinadi; agar xato bo'lsa e'lon qilish bloklanadi.
  - **Audit Log Kafolati:** Xavfsizlik auditi yozilishi muvaffaqiyatsiz bo'lsa holat o'zgarishi darhol orqaga qaytariladi.
  - **Admin Tarix va Rollback UI:** Har bir imtihon kartasida oldingi versiyalarga bir tugma bilan qaytish (Version Restore) imkoniyati.

- 🎙️ **Real-Time AI Speaking Sensei (Yuki Sensei):**
  - Azure Speech (STT/TTS) va DeepSeek Reasoner (`/api/deepseek`) orqali erkin ovozli suhbat.
  - Yaponcha personalar: _Sabrli Sensei (Yasashii)_, _Qattiqqo'l Murabbiy (Kibishii)_, _Arubaito & Kafe_, _Biznes & Keigo_, _Sayohat & Poezd_ hamda _IT & Menya (ishga kirish suhbati)_.
  - Jonli talaffuz, ravonlik va grammatik xatolarni real-vaqtda tushuntirish va sessiya yakunida batafsil AI hisoboti.

- ⚡ **Anki SM-2 Fleshkartalar & Takrorlash Idempotentligi:**
  - JLPT N5–N1 darajalari bo'yicha 5,000 dan ortiq saralangan (curated) so'zlar to'plami.
  - Ebbinghaus unutilish egri chizig'iga asoslangan aqlli interval takrorlash algoritmi.
  - `tasks_srs_review_idempotency` migratsiyasi orqali bir kunda bir xil dars bo'yicha takroriy vazifalar hosil bo'lishining oldi olingan.

- 🧠 **Smart Vocabulary Builder:**
  - Kanji, Furigana, ma'no va misol gaplarni AI orqali bir soniyada tahlil qilish va bir tugma bilan shaxsiy to'plamga saqlash.

- 🗺️ **Adaptiv O'quv Rejasi (Personal Roadmap):**
  - Imtihongacha qolgan vaqtga qarab kunlik darslarni hisoblab beruvchi kalkulyator.
  - _Next Best Action_ — o'quvchining zaif tomonlarini aniqlab har kuni eng muhim vazifani tavsiya etuvchi aqlli banner.

- 📱 **Telegram Mini App (TWA) & PWA:**
  - Mobil qurilmalarga o'rnatiluvchi PWA (`vite-plugin-pwa`) va Telegram ichida to'liq ishlovchi TWA (`/twa`).

`/room/:roomId` **redirect**: mehmonlar `/auth`, kirgan foydalanuvchilar `/dashboard`. Study Room mahsulot yuzasi emas.

---

## 🇯🇵 日本語の概要 (Japanese Overview)

「**Kaiwa Live（カイワ・ライブ - kaiwa.live）**」は、日本語能力試験（**JLPT N5〜N1**）および初学者（0レベル）の日本語習得を支援するフルスタックAI学習プラットフォームです。

- **全140レッスンの体系的カリキュラム:** みんなの日本語初級I・II（N5〜N4）から、N3中級、N2ビジネス・敬語、N1学術論説・社説まで網羅。
- **カリキュラム・カバレッジ・レポーター:** N2およびN1の全60レッスンを語彙・文法・漢字・読解・聴解の5軸で多次元監査。
- **AI会話コーチ (Yuki Sensei):** Azure Speech（STT/TTS）と DeepSeek Reasoner で自然な日本語会話・文法修正・発音フィードバックをリアルタイム提供。
- **漢字・文法マスター (Kanji & Grammar Hub):** 書き順キャンバス、ふりがな表示、聴解オーディオ、模擬試験（Mock Exam）を完全網羅。
- **SM-2暗記カード (Anki Spaced Repetition):** JLPT各レベル対応の5,000語以上の公式語彙を瞬時にロードする高速バッチシステム。
- **試験管理ガバナンス (Exam Governance):** トランザクション対応のロールバック、公開時スナップショット保証、監査ログ管理。
- **TWA / PWA:** Telegram Mini App (`/twa`) とインストール可能な PWA。`/room/:roomId` はリダイレクト（Study Room は現行プロダクト面ではない）。

---

## 🛠️ Texnologiyalar (Tech Stack)

Haqiqiy `package.json` / `api/` / `vercel.json` asosida (reklama emas):

| Qatlam                 | Texnologiyalar                                                                                                 |
| :--------------------- | :------------------------------------------------------------------------------------------------------------- |
| **Frontend**           | React 18, TypeScript (strict), Vite 8, Tailwind CSS 3.4, Zustand, Framer Motion, React Router 7                |
| **Backend & Database** | Supabase (PostgreSQL, Auth, Row Level Security, Realtime)                                                      |
| **AI**                 | DeepSeek (`DEEPSEEK_API_KEY` server gateway `/api/deepseek`); ixtiyoriy Azure OpenAI fallback (`api/coach.js`) |
| **Speech**             | Azure Speech SDK (`AZURE_SPEECH_KEY` / `AZURE_SPEECH_REGION`) — `/api/speech-token`, `/api/tts`                |
| **Serverless & Edge**  | Vercel serverless routes under `api/`; Supabase Edge Functions; ixtiyoriy Upstash Redis rate limit             |
| **Offline & PWA**      | VitePWA, Service Workers, IndexedDB                                                                            |
| **Clients**            | Telegram Mini App (`/twa`), ixtiyoriy Sentry (`VITE_SENTRY_DSN`)                                               |
| **CI/CD**              | GitHub Actions: ESLint, `tsc`, Vitest, Playwright, SEO, Vite build; `main` push → Vercel production            |

---

## 🏛️ Tizim Arxitekturasi (System Architecture)

```mermaid
flowchart TD
    classDef client fill:#0F172A,stroke:#38BDF8,stroke-width:2px,color:#F8FAFC
    classDef engine fill:#1E293B,stroke:#818CF8,stroke-width:2px,color:#F8FAFC
    classDef edge fill:#1E1E38,stroke:#F43F5E,stroke-width:2px,color:#F8FAFC
    classDef ai fill:#2E1065,stroke:#C084FC,stroke-width:2px,color:#F8FAFC
    classDef data fill:#064E3B,stroke:#34D399,stroke-width:2px,color:#F8FAFC

    subgraph ClientLayer["🖥️ Clients"]
        WebApp["Web (React 18 + Vite 8)"]:::client
        TWA["Telegram Mini App /twa"]:::client
        PWA["PWA (VitePWA)"]:::client
    end

    subgraph ClientEngines["⚙️ Client engines"]
        SpeechUI["Azure Speech client + Web Speech fallback"]:::engine
        SM2["SM-2 SRS"]:::engine
        CoverageEngine["Curriculum coverage reporter"]:::engine
    end

    subgraph EdgeServices["🛡️ Vercel + Edge"]
        VercelAPI["Vercel api/* (deepseek, tts, speech-token, srs, sakubun, telegram)"]:::edge
        TelegramCron["Vercel crons + GitHub telegram_daily_cron.yml"]:::edge
        SupabaseEdge["Supabase Edge Functions"]:::edge
    end

    subgraph AIServices["🤖 AI / Speech"]
        DeepSeek["DeepSeek Reasoner & Chat"]:::ai
        AzureSpeech["Azure Speech STT/TTS"]:::ai
        AzureOpenAI["Azure OpenAI (optional coach fallback)"]:::ai
    end

    subgraph DataLayer["🗄️ Supabase"]
        SupaAuth["Auth (JWT, Telegram)"]:::data
        SupaDB[("PostgreSQL + RLS")]:::data
        SupaRealtime["Realtime"]:::data
    end

    WebApp --> SpeechUI
    WebApp --> SM2
    WebApp --> CoverageEngine
    TWA --> WebApp
    PWA -.-> WebApp

    SpeechUI --> VercelAPI
    WebApp --> VercelAPI
    TWA --> TelegramCron
    VercelAPI --> DeepSeek
    VercelAPI --> AzureSpeech
    VercelAPI --> AzureOpenAI
    SupabaseEdge --> DeepSeek

    WebApp <--> SupaAuth
    VercelAPI <--> SupaDB
    SupabaseEdge <--> SupaDB
    WebApp <--> SupaRealtime
    TelegramCron <--> SupaDB
```

---

## 📖 API Dokumentatsiyasi

API marshrutlari, autentifikatsiya va rate-limiting: **[docs/API.md](docs/API.md)**.

Qisqacha asosiy endpointlar:

- `POST /api/deepseek` — Yuki Sensei muloqot va grammatika tahlili (server `DEEPSEEK_API_KEY`).
- `POST /api/v1/sakubun-evaluate` — Yaponcha insho baholash.
- `POST /api/v1/srs` — SM-2 oraliq takrorlash.
- `POST /api/v1/flashcards-generate` — AI kartochkalar.
- `POST /api/tts` — Azure Speech TTS.
- `GET /api/speech-token` — Azure Speech token (kalit brauzerga chiqmaydi).
- `POST /api/telegram` — Telegram TWA / kunlik viktorinalar.
- `GET /api/seo/ratings` — SEO reyting.

---

## 🔐 Environment variable names

**Hech qachon haqiqiy qiymatlarni README, git yoki `VITE_` prefiksiga yozmang.** Nomlar kod, `.env.example` va GitHub Actions dan olingan; yangi nom ixtiro qilinmagan. Nusha: `cp .env.example .env`. Edge: `supabase/functions/.env.example`.

Publishable/anon Supabase kaliti brauzer uchun mo'ljallangan; himoya **RLS**. `SERVICE_ROLE` / `SUPABASE_SERVICE_ROLE_KEY`, bot tokenlar, DeepSeek va Azure kalitlari faqat serverda.

### Client (Vite `VITE_*` — bundle ga tushadi)

| Name                            | Purpose                                                       |
| :------------------------------ | :------------------------------------------------------------ |
| `VITE_SUPABASE_URL`             | Supabase project URL                                          |
| `VITE_SUPABASE_ANON_KEY`        | Publishable/anon key                                          |
| `VITE_TELEGRAM_BOT_USERNAME`    | Public bot username                                           |
| `VITE_TELEGRAM_DATASET_CHAT_ID` | Public chat id (secret emas)                                  |
| `VITE_TELEGRAM_ADMIN_IDS`       | Client-side admin Telegram ids                                |
| `VITE_OLLAMA_URL`               | Optional local Ollama                                         |
| `VITE_OLLAMA_MODEL`             | Optional local Ollama model                                   |
| `VITE_SENTRY_DSN`               | Optional public Sentry DSN                                    |
| `VITE_APP_URL`                  | Public app origin (alias of `APP_URL`)                        |
| `VITE_APP_VERSION`              | Optional client version override                              |
| `VITE_AUDIO_CDN_URL`            | Optional CDN for `/audio/`                                    |
| `VITE_USE_LOCAL_SUPABASE_PROXY` | Dev proxy toggle                                              |
| `VITE_TURN_URLS`                | Optional WebRTC TURN URLs                                     |
| `VITE_TURN_USERNAME`            | Optional TURN username                                        |
| `VITE_TURN_CREDENTIAL`          | Optional TURN credential (still `VITE_` — faqat kerak bo'lsa) |
| `VITE_STUN_URLS`                | Optional STUN URL list                                        |

Aliases (same values as Vite names): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

**Ishlatilmasin:** `VITE_TELEGRAM_BOT_TOKEN` — `VITE_` uni client bundle ga soladi. Token: `TELEGRAM_BOT_TOKEN`.

### Server (Vercel / local `.env` — `VITE_` qo'ymang)

| Name                         | Purpose                                             |
| :--------------------------- | :-------------------------------------------------- |
| `SERVICE_ROLE`               | Supabase secret / service_role (primary in `api/*`) |
| `SUPABASE_SERVICE_ROLE_KEY`  | Alias of `SERVICE_ROLE`                             |
| `TELEGRAM_BOT_TOKEN`         | BotFather token                                     |
| `TELEGRAM_DATASET_BOT_TOKEN` | Dataset/cron bot alias                              |
| `TELEGRAM_VAULT_BOT_TOKEN`   | Vault/cron bot alias                                |
| `TELEGRAM_WEBHOOK_SECRET`    | Telegram webhook secret header                      |
| `TELEGRAM_ADMIN_CHAT_ID`     | Admin notify chat ids                               |
| `TELEGRAM_VAULT_CHAT_ID`     | Dataset dispatch chat alias                         |
| `TELEGRAM_CHAT_ID`           | Dispatch chat alias                                 |
| `TELEGRAM_DATASET_CHAT_ID`   | Dataset chat (server; client twin is `VITE_`)       |
| `CRON_SECRET`                | Protects Vercel cron handlers                       |
| `DEEPSEEK_API_KEY`           | DeepSeek server gateway                             |
| `AZURE_OPENAI_ENDPOINT`      | Optional Azure OpenAI fallback                      |
| `AZURE_OPENAI_API_KEY`       | Optional Azure OpenAI fallback                      |
| `AZURE_OPENAI_DEPLOYMENT`    | Optional Azure OpenAI deployment name               |
| `AZURE_SPEECH_KEY`           | Azure Speech subscription key                       |
| `AZURE_SPEECH_REGION`        | Azure Speech region                                 |
| `ALLOWED_ORIGINS`            | Extra CORS origins (comma-separated)                |
| `APP_URL`                    | Canonical origin for Telegram links                 |
| `UPSTASH_REDIS_REST_URL`     | Optional rate-limit Redis                           |
| `UPSTASH_REDIS_REST_TOKEN`   | Optional rate-limit Redis token                     |

Platform-injected (Vercel): `VERCEL_ENV`, `NODE_ENV`.

### Supabase Edge Functions (`Deno.env`)

| Name                         | Purpose                                                 |
| :--------------------------- | :------------------------------------------------------ |
| `TELEGRAM_BOT_TOKEN`         | Bot token                                               |
| `TELEGRAM_WEBHOOK_SECRET`    | Webhook secret                                          |
| `TELEGRAM_DATASET_BOT_TOKEN` | Dataset alias                                           |
| `DEEPSEEK_API_KEY`           | `supabase/functions/deepseek`                           |
| `SUPABASE_URL`               | Injected by the Supabase platform                       |
| `SUPABASE_SECRET_KEYS`       | Platform JSON of secret keys (local serve may set this) |
| `ALLOWED_ORIGINS`            | CORS allow-list                                         |
| `KAIWA_ENV`                  | Set `development` for local Edge CORS                   |

### GitHub Actions repository secrets

Used by workflows (names only). Set in GitHub → Settings → Secrets.

| Name                         | Workflow                                      |
| :--------------------------- | :-------------------------------------------- |
| `VERCEL_TOKEN`               | `.github/workflows/ci.yml` production deploy  |
| `VERCEL_ORG_ID`              | `ci.yml`                                      |
| `VERCEL_PROJECT_ID`          | `ci.yml`                                      |
| `SUPABASE_DB_URL`            | `.github/workflows/supabase_backup.yml`       |
| `BACKUP_ENCRYPTION_PASSWORD` | `supabase_backup.yml` (min 24 characters)     |
| `VITE_SUPABASE_URL`          | `supabase_e2e.yml`, `telegram_daily_cron.yml` |
| `VITE_SUPABASE_ANON_KEY`     | `supabase_e2e.yml`, `telegram_daily_cron.yml` |
| `SUPABASE_SERVICE_ROLE_KEY`  | `supabase_e2e.yml`                            |
| `TELEGRAM_DATASET_BOT_TOKEN` | `telegram_daily_cron.yml`                     |
| `TELEGRAM_DATASET_CHAT_ID`   | `telegram_daily_cron.yml`                     |

Local/dev-only (not production app secrets): `CI`, `ANALYZE`, `RELEASE_VERSION_SYNC`, `PLAYWRIGHT_USE_SYSTEM_CHROME`, `RUN_AZURE_INTEGRATION_TESTS`, `AZURE_INTEGRATION_BASE_URL`, `AZURE_INTEGRATION_SUPABASE_JWT`, `TASK20_REAL`, `HTTP_431_SIZES`, `HTTP_431_TARGET`, `HTTP_431_AUTHORIZED_ORIGIN`.

---

## 🚀 O'rnatish va Ishga Tushirish (Quick Start)

```bash
git clone https://github.com/Farhodoff/kaiwa.live.git
cd kaiwa.live
npm install --legacy-peer-deps
cp .env.example .env
npm run dev
```

Local AI/Telegram/TTS uchun `.env` da server nomlarini to'ldiring (qiymatlarni gitga qo'ymang). Minimal klient: `VITE_SUPABASE_URL` va `VITE_SUPABASE_ANON_KEY`.

```bash
npm test -- --run
npm run typecheck
npm run lint
npm run build
```

`vercel.json` `installCommand` ham `npm install --legacy-peer-deps`. CI: `npm ci`.

---

## 🚢 Production deploy (Vercel)

Production host: **Vercel**. Frontend Vite 8 SPA (`outputDirectory`: `build`). API: `api/*` serverless. Telegram crons `vercel.json` da:

- `/api/telegram/notify-daily` — `0 15 * * *`
- `/api/telegram/dispatch-daily-dataset` — `0 17 * * *`
- `/api/telegram/dispatch-group-battle` — `0 12 * * *`

**Oqim:** PR → GitHub Actions Quality Gate (lint, typecheck, SEO, Vitest, Playwright, `npm run build`). `main` ga push bo'lganda `ci.yml` `deploy` jobi:

1. `npx vercel pull --yes --environment=production`
2. `npx vercel build --prod`
3. `npx vercel deploy --prebuilt --prod`

GitHub secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.

**Vercel Environment (Production)** da yuqoridagi server nomlarini dashboard orqali qo'ying. `VITE_*` build vaqtida bundle ga kiradi — `SERVICE_ROLE`, `DEEPSEEK_API_KEY`, `AZURE_SPEECH_KEY`, `TELEGRAM_BOT_TOKEN` ni hech qachon `VITE_` bilan prefikslamang. Preview muhitga service-role bermang (yoki Preview Protection yoqing).

Supabase Edge secrets: `supabase secrets set` (nomlar Edge jadvalida). CORS: `ALLOWED_ORIGINS` (Vercel va Edge). Statik ruxsat: `https://kaiwa.live`, `https://www.kaiwa.live`, `https://web.telegram.org`.

---

## 💾 Production backup (Supabase)

Daily encrypted dump: `.github/workflows/supabase_backup.yml`.

- Jadval: `0 21 * * *` UTC (02:00 Asia/Tashkent).
- `workflow_dispatch` — qo'lda.
- Secrets: `SUPABASE_DB_URL`, `BACKUP_ENCRYPTION_PASSWORD` (≥ 24 belgi).
- `supabase db dump`: `roles.sql`, `schema.sql`, `data.sql`.
- `openssl enc -aes-256-cbc -salt -pbkdf2 -iter 200000`.
- Artifact `supabase-backup-<stamp>`, **14 kun**.

Restore: artifactni yuklab oling, parol bilan decrypt qiling, **production bo'lmagan** Postgres ga tiklang. Ushbu repo ichida production SQL ishlatilmaydi; dump URL ni README ga yozmang.

---

## 📄 Litsenziya

MIT — qarang [`LICENSE`](LICENSE).
