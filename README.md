# 🏎️ F1 Racing & Analytics

**A Formula 1 Racing and Analytics Website**

🌐 **Live Website:** [https://f1-website-sepia.vercel.app/](https://f1-website-sepia.vercel.app/)

## 📌 About the Project

F1 Racing & Analytics is a Django-based web application designed for Formula 1 enthusiasts. It provides a platform to explore Formula 1 drivers, teams, race schedules, championship standings, and race results through a modern, dark-themed interface.

The website also includes user authentication, profile management, and personal race notes, allowing users to create and manage their own content.

## ✨ Features

- **Homepage:** Overview of Formula 1 information, championship standings, and race highlights.
- **Drivers:** Explore Formula 1 drivers and their details.
- **Teams:** View Formula 1 teams with team-specific designs and visuals.
- **Races:** Browse race schedules and circuit information.
- **Standings:** View driver and constructor championship standings.
- **Analytics:** Dedicated section for Formula 1 racing analytics.
- **User Authentication:** User registration, login, and logout.
- **User Profiles:** Upload and manage profile pictures.
- **Race Notes:** Create, view, update, and delete personal race notes.
- **Responsive UI:** Dark-themed interface inspired by Formula 1 aesthetics.

## 🛠️ Technologies Used

| Category | Technologies |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Python, Django |
| Database | PostgreSQL (Neon), SQLite (Local Development) |
| Image Storage | Cloudinary |
| Deployment | Vercel |
| Version Control | Git, GitHub |

## 📂 Project Structure

```text
F1 Website/
│
├── f1project/
│   ├── settings.py
│   ├── urls.py
│   └── wsgi.py
│
├── f1app/
│   ├── migrations/
│   ├── templates/
│   │   ├── index.html
│   │   └── pages/
│   ├── static/
│   │   └── f1app/
│   ├── models.py
│   ├── views.py
│   ├── urls.py
│   └── admin.py
│
├── manage.py
├── requirements.txt
├── .gitignore
└── README.md
```

## ⚙️ Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/aaronsebin/F1-Website.git
```

### 2. Navigate to the Project Directory

```bash
cd F1-Website
```

### 3. Create a Virtual Environment

```bash
python -m venv venv
```

### 4. Activate the Virtual Environment

**Windows:**

```powershell
venv\Scripts\activate
```

### 5. Install Dependencies

```bash
pip install -r requirements.txt
```

### 6. Configure Environment Variables

Configure the necessary environment variables for your local or production environment.

```text
SECRET_KEY=your_django_secret_key
DEBUG=True
DATABASE_URL=your_database_connection_string

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

Keep your credentials private and never commit secrets to GitHub.

### 7. Apply Database Migrations

```bash
python manage.py migrate
```

### 8. Create a Superuser (Optional)

```bash
python manage.py createsuperuser
```

### 9. Run the Development Server

```bash
python manage.py runserver
```

Open the following address in your browser:

http://127.0.0.1:8000/

## ☁️ Deployment

The application is deployed using:

- **Vercel:** Hosts the Django web application.
- **Neon PostgreSQL:** Provides hosted database storage.
- **Cloudinary:** Stores uploaded user profile images.

## 🔐 Security

- Environment variables are used to manage sensitive credentials.
- Django authentication handles user accounts.
- Database credentials and API secrets are not stored in the public repository.

## 👨‍💻 Developer

**Aaron Sebin**

MSc Data Science

GitHub: [aaronsebin](https://github.com/aaronsebin)

## 🌐 Live Project

Visit the deployed application:

**[F1 Racing & Analytics](https://f1-website-sepia.vercel.app/)**

---

*Built with Python, Django, and a passion for Formula 1 racing. 🏁*
