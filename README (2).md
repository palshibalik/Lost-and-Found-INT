<div align="center">

# 🔎 CampusFind

**A campus lost-and-found platform with AI-assisted ownership verification.**

Report lost items, post found items, and reunite belongings with their real owners, securely.

[Live Demo](https://frontend-three-rust-53.vercel.app/) · [API](https://campusfind-green.vercel.app/api) · [GitHub Pages](https://palshibalik.github.io/Lost-and-Found-INT/)

</div>

---

## 📑 Table of Contents

- [Overview](#-overview)
- [Live Links](#-live-links)
- [Key Features](#-key-features)
- [AI Ownership Verification](#-ai-ownership-verification)
- [Tech Stack](#-tech-stack)
- [System Architecture](#-system-architecture)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [API Reference](#-api-reference)
- [Data Models](#-data-models)
- [Deployment](#-deployment)
- [Security](#-security)
- [Troubleshooting](#-troubleshooting)
- [Roadmap](#-roadmap)
- [Contributing](#-contributing)
- [Team](#-team)
- [License](#-license)

---

## 📖 Overview

Losing something on a large campus is stressful, and the usual solutions (WhatsApp groups, notice boards, word of mouth) are scattered, unsearchable and easy to abuse. **CampusFind** gives students and staff one place to:

- **Report** a lost item with details and photos
- **Post** a found item so the owner can locate it
- **Search and filter** all active listings
- **Verify ownership** before an item is handed over, so only the real owner can claim it

The project is built as a decoupled full-stack application: a React single-page frontend and a Node.js/Express REST API backed by MongoDB Atlas, each deployed as its own Vercel project.

---

## 🌐 Live Links

| Service | URL |
|---|---|
| Frontend (production) | https://frontend-three-rust-53.vercel.app/ |
| Backend API | https://campusfind-green.vercel.app/api |
| GitHub Pages mirror | https://palshibalik.github.io/Lost-and-Found-INT/ |
| Source code | https://github.com/palshibalik/Lost-and-Found-INT |

---

## ✨ Key Features

- 📝 **Lost and Found reporting**: create listings with title, category, description, location, date and images
- 🔍 **Search and filters**: find items by keyword, category, location and status
- 📸 **Image uploads**: attach photos to make items easier to identify
- 🤖 **AI ownership verification**: question-based check so only the genuine owner can claim an item
- 🔐 **Authentication**: account-based access for posting and claiming
- 📊 **Status tracking**: listings move through states such as *Open* → *Claimed* → *Returned*
- 📱 **Responsive UI**: works on phones, tablets and desktops
- ⚡ **Serverless deployment**: frontend and backend on Vercel, database on MongoDB Atlas

---

## 🤖 AI Ownership Verification

The core differentiator of CampusFind. Finding an item is easy; making sure it goes to the *right person* is the hard part.

**How it works**

1. The **finder** uploads a photo of the found item and a short description.
2. The AI analyses the image and description and generates **verification questions** about details only the real owner would know (for example: contents, markings, accessories, condition).
3. A **claimant** answers the questions.
4. The answers are evaluated against what the finder provided, and the finder is shown the result to decide whether to hand the item over.

This keeps sensitive details out of the public listing and sharply reduces false claims.

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React, Vite, Tailwind CSS v4, React Router |
| **Backend** | Node.js, Express |
| **Database** | MongoDB Atlas (Mongoose ODM) |
| **AI** | LLM + vision API for question generation and answer evaluation |
| **Hosting** | Vercel (two separate projects: frontend and backend) |
| **Tooling** | Git, GitHub, MongoDB Compass, Postman |

---

## 🏗 System Architecture

```
┌──────────────┐    HTTPS / JSON     ┌────────────────────┐      ┌───────────────┐
│  React + Vite│ ──────────────────▶ │  Express REST API  │ ───▶ │ MongoDB Atlas │
│  (Vercel)    │ ◀────────────────── │  (Vercel)          │ ◀─── │   Cluster     │
└──────────────┘                     └─────────┬──────────┘      └───────────────┘
                                               │
                                               ▼
                                      ┌──────────────────┐
                                      │   AI Provider    │
                                      │ (question gen +  │
                                      │  answer scoring) │
                                      └──────────────────┘
```

- The frontend talks to the backend only through the REST API.
- The backend is the only component that holds secrets (database URI, JWT secret, AI key).
- Both apps are deployed independently, so each can be updated without redeploying the other.

---

## 📁 Project Structure

```
campus-lost-found/
├── frontend/                # React + Vite client
│   ├── src/
│   │   ├── components/      # Reusable UI components
│   │   ├── pages/           # Route-level pages
│   │   ├── services/        # API client helpers
│   │   ├── App.jsx          # Routes
│   │   └── main.jsx         # Entry point
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── backend/                 # Node + Express API
│   ├── src/
│   │   ├── config/          # DB connection, env loading
│   │   ├── models/          # Mongoose schemas
│   │   ├── routes/          # Express routers
│   │   ├── controllers/     # Request handlers
│   │   ├── middleware/      # Auth, error handling, uploads
│   │   └── app.js           # Express app
│   ├── vercel.json          # Vercel serverless config
│   └── package.json
│
└── README.md
```

> Adjust folder names above if your repository layout differs slightly.

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** 18 or later
- **npm** 9 or later
- A **MongoDB Atlas** cluster (the free tier is enough), or a local MongoDB instance
- An **API key** for the AI provider used by the verification feature
- **Git**

### 1. Clone the repository

```bash
git clone https://github.com/palshibalik/Lost-and-Found-INT.git
cd Lost-and-Found-INT
```

### 2. Set up the backend

```bash
cd backend
npm install
cp .env.example .env      # then fill in the values (see Environment Variables)
npm run dev
```

The API starts at `http://localhost:5000/api` (or the `PORT` you configure).

### 3. Set up the frontend

Open a second terminal:

```bash
cd frontend
npm install
cp .env.example .env      # set VITE_API_URL
npm run dev
```

The app starts at `http://localhost:5173`.

### 4. Build for production

```bash
cd frontend
npm run build
npm run preview
```

---

## 🔑 Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Local server port (default `5000`) |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | Long random string used to sign auth tokens |
| `CLIENT_URL` | Yes | Allowed frontend origin for CORS |
| `AI_API_KEY` | Yes (for AI feature) | API key for the AI provider |
| `NODE_ENV` | No | `development` or `production` |

### Frontend (`frontend/.env`)

| Variable | Required | Description |
|---|---|---|
| `VITE_API_URL` | Yes | Base URL of the backend API, e.g. `http://localhost:5000/api` or `https://campusfind-green.vercel.app/api` |

**Example `backend/.env.example`**

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/campusfind
JWT_SECRET=replace-with-a-long-random-string
CLIENT_URL=http://localhost:5173
AI_API_KEY=your-ai-provider-key
```

> ⚠️ **Never commit `.env` files.** Make sure `.env` is listed in `.gitignore`.

---

## 📡 API Reference

**Base URL:** `https://campusfind-green.vercel.app/api`

All request and response bodies are JSON. Protected routes require the header:

```
Authorization: Bearer <token>
```

### Auth

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/register` | No | Create an account |
| `POST` | `/auth/login` | No | Log in and receive a token |
| `GET` | `/auth/me` | Yes | Get the current user |

### Items

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/items` | No | List items (supports search and filters) |
| `GET` | `/items/:id` | No | Get a single item |
| `POST` | `/items` | Yes | Create a lost or found listing |
| `PUT` | `/items/:id` | Yes (owner) | Update a listing |
| `DELETE` | `/items/:id` | Yes (owner) | Delete a listing |

**Query parameters for `GET /items`**

| Param | Example | Description |
|---|---|---|
| `type` | `lost` / `found` | Filter by listing type |
| `category` | `electronics` | Filter by category |
| `q` | `blue wallet` | Keyword search |
| `status` | `open` | Filter by status |

### Claims and verification

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/items/:id/verify/questions` | Yes | Generate AI verification questions |
| `POST` | `/items/:id/verify/answers` | Yes | Submit answers for evaluation |

**Example request**

```bash
curl -X GET "https://campusfind-green.vercel.app/api/items?type=found&category=electronics"
```

**Example response**

```json
{
  "success": true,
  "data": [
    {
      "_id": "665f1c...",
      "title": "Black wireless earbuds",
      "type": "found",
      "category": "electronics",
      "location": "Library, 2nd floor",
      "status": "open",
      "createdAt": "2026-11-20T09:30:00.000Z"
    }
  ]
}
```

### Error format

```json
{
  "success": false,
  "message": "Descriptive error message"
}
```

| Status | Meaning |
|---|---|
| `400` | Invalid input |
| `401` | Missing or invalid token |
| `403` | Not allowed to perform this action |
| `404` | Resource not found |
| `500` | Server error |

---

## 🗄 Data Models

### User

| Field | Type | Notes |
|---|---|---|
| `name` | String | Required |
| `email` | String | Required, unique |
| `password` | String | Hashed, never returned |
| `createdAt` | Date | Auto-generated |

### Item

| Field | Type | Notes |
|---|---|---|
| `title` | String | Required |
| `description` | String | Required |
| `type` | String | `lost` or `found` |
| `category` | String | e.g. electronics, books, ID cards, keys |
| `location` | String | Where it was lost or found |
| `date` | Date | When it was lost or found |
| `images` | [String] | Image URLs |
| `status` | String | `open`, `claimed`, `returned` |
| `postedBy` | ObjectId | Reference to User |
| `createdAt` | Date | Auto-generated |

---

## ☁️ Deployment

CampusFind is deployed as **two separate Vercel projects**.

### Backend

1. Import the repository into Vercel and set the **Root Directory** to `backend`.
2. Add all backend [environment variables](#-environment-variables) in **Project Settings → Environment Variables**.
3. Make sure `vercel.json` routes all requests to the Express app:

   ```json
   {
     "version": 2,
     "builds": [{ "src": "src/app.js", "use": "@vercel/node" }],
     "routes": [{ "src": "/(.*)", "dest": "src/app.js" }]
   }
   ```

4. In **MongoDB Atlas → Network Access**, allow Vercel to connect (add `0.0.0.0/0`, or use a more restrictive setup if available).
5. Deploy.

### Frontend

1. Import the repository again as a new project and set the **Root Directory** to `frontend`.
2. Framework preset: **Vite**. Build command: `npm run build`. Output directory: `dist`.
3. Add `VITE_API_URL` pointing to the deployed backend API.
4. Add a `vercel.json` so React Router works on page refresh:

   ```json
   {
     "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
   }
   ```

5. Deploy, then update `CLIENT_URL` on the backend to the final frontend URL.

---

## 🔒 Security

- Passwords are **hashed** before being stored
- Authentication uses **signed JWTs**
- **CORS** is restricted to the configured frontend origin
- Secrets live only in environment variables and are never committed
- Input is validated on the server before it touches the database
- Verification questions are generated server-side so answers and item details are not exposed in the public listing

**Found a vulnerability?** Please do not open a public issue. Contact the maintainers directly through GitHub.

---

## 🩺 Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| **CORS error in browser** | `CLIENT_URL` on the backend does not match the frontend origin exactly (watch for trailing slashes) |
| **`MongoServerSelectionError`** | Your IP or Vercel is not allowed in Atlas Network Access, or the connection string is wrong |
| **404 on page refresh (frontend)** | Missing SPA rewrite in the frontend `vercel.json` |
| **API returns 404 on Vercel** | Check backend `vercel.json` routes and the Root Directory setting |
| **`401 Unauthorized`** | Token missing, expired or sent without the `Bearer ` prefix |
| **Frontend calls `localhost` in production** | `VITE_API_URL` not set in Vercel. Vite variables are baked in at build time, so **redeploy** after changing it |

---

## 🗺 Roadmap

- [x] Lost and found listings with search and filters
- [x] Authentication
- [x] Separate frontend and backend deployments
- [ ] AI-generated ownership verification questions
- [ ] Email or in-app notifications when a matching item is posted
- [ ] Automatic matching between lost and found listings
- [ ] Admin moderation dashboard
- [ ] Full UI redesign
- [ ] Progressive Web App support

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m "feat: add your feature"`
4. Push the branch: `git push origin feature/your-feature`
5. Open a Pull Request

Please follow [Conventional Commits](https://www.conventionalcommits.org/) and keep pull requests focused on a single change.

---

## 👥 Team

Built as a team project at **Lovely Professional University** (Autumn 2026).

| Name | GitHub |
|---|---|
| Shibalik Pal | [@palshibalik](https://github.com/palshibalik) |
| Shaina Sargum | |
| Devendra Prajapat | |
| Hitesh Kumar | |

---

## 📄 License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for details.

---

<div align="center">

Made with ❤️ to help belongings find their way home.

⭐ If you found this project useful, consider giving it a star.

</div>
