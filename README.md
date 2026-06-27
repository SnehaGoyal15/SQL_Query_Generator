# 🚀 AI-Powered SQL Query Generator

**Live Demo:** [https://sql-query-generator-chi.vercel.app/](https://sql-query-generator-chi.vercel.app/)

---

## 📖 Overview

This is a full-stack AI-powered SQL Query Generator that converts natural language prompts into SQL queries. It features role-based access control, AI-driven query generation, and a modern React frontend with Express backend.

### ✨ Key Features

- 🤖 **AI-Powered SQL Generation** - Convert natural language to SQL using Gemini/OpenAI
- 🔐 **Role-Based Access Control** - 6 roles: GUEST, USER, STUDENT, EMPLOYEE, MANAGER, ADMIN, SUPER_ADMIN
- 👤 **User Authentication** - Registration, Login, and OTP verification via email
- 🛠️ **Admin Panel** - Role management for all users
- 📊 **Query History** - Save and track all generated queries
- 📝 **Query Explanation** - Understand what each SQL query does
- ⚡ **Impact Analysis** - Predict query impact before execution
- 🔒 **Security** - JWT authentication, RBAC, rate limiting, SQL injection protection

---

## 📁 Structure

- `backend/` - Express API, models, middleware, services, and utilities
- `frontend/` - Vite + React client application
- `docs/` - Supporting documentation
- `docker-compose.yml` - Local MongoDB service

---

## 🚀 Quick Start

### 1. Install Backend Dependencies

```bash
cd backend
npm install
npm run dev
```

### 2. Install Frontend Dependencies

```bash
cd frontend
npm install
npm run dev
```

### 3. Configure Environment Variables

Create `.env` files in both `backend/` and `frontend/` using the provided `.env.example` files.

#### Backend `.env`:
```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/ai_sql_generator
JWT_SECRET=your_jwt_secret
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key
BREVO_API_KEY=your_brevo_api_key
BREVO_SENDER_EMAIL=your_verified_email
```

#### Frontend `.env`:
```env
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## 🎯 How It Works

```
User enters natural language prompt
         ↓
AI understands the request
         ↓
Reads database schema
         ↓
Generates SQL query
         ↓
Explains the query
         ↓
Shows impact analysis
         ↓
User executes or modifies
         ↓
Saved to history
```

---

## 🛠️ Tech Stack

### Backend
- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB with Mongoose
- **AI Integration:** Gemini API / OpenAI
- **Authentication:** JWT with OTP
- **Email:** Brevo (Sendinblue)

### Frontend
- **Framework:** React 19
- **Build Tool:** Vite
- **Styling:** Custom CSS
- **Routing:** React Router DOM
- **HTTP Client:** Axios
- **Icons:** Lucide React

---

## 📋 Environment Variables

### Backend
| Variable | Description |
|----------|-------------|
| `PORT` | Server port (default: 5000) |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | JWT signing secret |
| `AI_PROVIDER` | `gemini` or `openai` |
| `GEMINI_API_KEY` | Google Gemini API key |
| `OPENAI_API_KEY` | OpenAI API key (optional) |
| `BREVO_API_KEY` | Brevo email API key |
| `BREVO_SENDER_EMAIL` | Verified sender email |

### Frontend
| Variable | Description |
|----------|-------------|
| `VITE_API_BASE_URL` | Backend API URL |

---

## 🔐 Roles & Permissions

| Role | Permissions |
|------|-------------|
| **GUEST** | SELECT only (5 free generations) |
| **USER** | SELECT, INSERT, UPDATE |
| **STUDENT** | SELECT only |
| **EMPLOYEE** | SELECT, INSERT, UPDATE |
| **MANAGER** | SELECT, INSERT, UPDATE, DELETE |
| **ADMIN** | Full CRUD + Schema management |
| **SUPER_ADMIN** | Full access including DROP |

---

## 🌐 Deployment

### Backend (Render)
```bash
# Push to GitHub, Render auto-deploys
git push origin master
```

### Frontend (Vercel)
```bash
cd frontend
vercel --prod
```

---

## 📱 Live Demo

**Frontend:** [https://sql-query-generator-chi.vercel.app/](https://sql-query-generator-chi.vercel.app/)

**Backend API:** [https://sql-query-generator-idgb.onrender.com/api](https://sql-query-generator-idgb.onrender.com/api)

**Health Check:** [https://sql-query-generator-idgb.onrender.com/api/health](https://sql-query-generator-idgb.onrender.com/api/health)

---

## 📸 Screenshots

*(Add your screenshots here)*

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

This project is for educational purposes.

---

## 🙏 Acknowledgments

- [Gemini API](https://ai.google.dev/) - AI-powered SQL generation
- [Brevo](https://www.brevo.com/) - Email OTP delivery
- [Render](https://render.com/) - Backend hosting
- [Vercel](https://vercel.com/) - Frontend hosting

---

**Built with ❤️ using React, Node.js, and AI**
