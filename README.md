# Student Project Tracker Demo

A MERN classroom edition of the Internet Programming II project. Students submit and track proposals. A lecturer can approve a proposal, request a revision, edit it, or remove it. React renders the Bootstrap pages, Express handles requests, and MongoDB stores accounts, sessions, and proposals.

![Classroom sign-in screen](docs/login.webp)

## Run locally

1. Install Node.js 22 and start MongoDB, or create a separate classroom database in MongoDB Atlas.
2. Run `cp .env.example .env`. Set `MONGODB_URI` to your classroom connection string and keep the demo database name in `MONGODB_DB`.
3. Run `npm ci`.
4. Run `npm run dev:api` and `npm run dev` in separate terminals. Open the Vite URL. For a production-style local run, use `npm run build` followed by `npm start` and open <http://localhost:3000>.

## Classroom walkthrough

1. Register a fictional student, for example with an address under `example.com`. Create a unique password.
2. Submit one of the fictional projects below. A signed-in student sees the class board and can follow the lecturer’s decision.
3. Sign in as the lecturer and change the proposal status. Return to the student view and verify the decision.

| Group | Project title | Brief description |
| --- | --- | --- |
| Demo Group 01 | Campus Shuttle Board | A dashboard that displays sample departure times. |
| Demo Group 02 | Lab Equipment Booking | Students can view and reserve practice equipment. |
| Demo Group 03 | Community Garden Map | A map of fictional plots with basic care instructions. |

## Create the first lecturer

Generate a setup code privately with `openssl rand -hex 24`. Add it as `LECTURER_SETUP_TOKEN` in your local `.env` and restart the API. Open `/login`, select **Lecturer**, and choose **Set up lecturer account**. After creating the account, remove the setup code and restart the API.

## Deploy to Vercel

Import this repository and set `MONGODB_URI`, `MONGODB_DB`, and the temporary `LECTURER_SETUP_TOKEN` in your Vercel project settings. Deploy, create the lecturer account, remove the setup variable, and redeploy. Keep this demo database for fictional exercises. Signed-in accounts can view the class board, and student registration is open.

## Follow the code

- `src/Login.jsx` and `src/main.jsx` render the login, proposal form, and review board.
- `server/app.js` defines API routes and applies permissions.
- `server/auth.js` handles accounts and sessions.
- `server/database.js` connects to MongoDB and creates indexes.

Compiled by Yahya A. · Dire Dawa University
