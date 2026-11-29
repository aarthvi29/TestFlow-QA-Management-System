# 🧪 TestFlow – Web-Based Test Management & Defect Tracking System

**TestFlow** unifies test case authoring, execution tracking, and defect triage into one streamlined workspace. Built on a 3-tier architecture using Python (Flask), SQLite 3, Vanilla ES6+ JavaScript, and Chart.js, it replaces disconnected spreadsheets with a centralized relational hub for Software Testing Life Cycle (STLC) workflows.

---

## ✨ Key Features

* **Authentication & Role Context:** Split-panel sign-in flow (`/login.html`) with session persistence and user role attribution (`QA Engineer`, `QA Lead`, `Developer`).
* **Centralized QA Dashboard:** Real-time KPI counters tracking Total Test Cases, Passed, Failed, Blocked, and Pending runs alongside interactive **Chart.js** doughnut, bar, and trend visualizations.
* **Project & Module Organization:** Manage product suites (`E-Commerce Web App`, `Student Portal`, `Banking System`, `Inventory System`, `HR Management System`) and drill down into project-specific modules.
* **Modular Test Case Authoring:** Modal-driven creation with preconditions, priority tiers (`High`, `Medium`, `Low`), and dynamic procedural steps featuring auto-renumbering (`TC-001` sequential IDs).
* **Manual Test Execution Runner:** Interactive run sessions to record step outcomes (`Passed`, `Failed`, `Blocked`) with live completion progress bars.
* **End-to-End Defect Triage:** Report and update defects (`Open` → `In Progress` → `Fixed` → `Closed`) with severity levels (`Critical`, `Major`, `Minor`, `Trivial`), reproduction details, and comments (`BUG-001` sequential IDs).
* **Light & Dark Theme Support:** Built-in appearance switcher with persistent user preferences.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | HTML5, CSS3 (Custom Design Tokens, Grid/Flexbox, Dark Mode), Vanilla ES6+ JavaScript, Chart.js v4.4 |
| **Backend** | Python 3.10+, Flask 3.0+, Flask-CORS |
| **Database** | SQLite 3 (`testflow.db` with Primary/Foreign Key constraints & `ON DELETE CASCADE`) |

---

## 🗄️ Database Schema

The SQLite database (`testflow.db`) automatically initializes and seeds a complete workspace (150 test cases, 38 defects, 5 projects, and 4 users) across six relational tables:
* `users`: QA Engineer, QA Lead, and Developer accounts.
* `projects`: Product suites under test.
* `test_cases`: Test specifications, modules, priorities, and execution status.
* `test_steps`: Ordered test steps and expected results (`ON DELETE CASCADE`).
* `bugs`: Defect logs, severity/priority classifications, and triage states.
* `bug_comments`: Audit trail of comments linked to specific defects.

---

## 🚀 Local Installation & Setup

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/YOUR_USERNAME/TestFlow-QA-Management-System.git](https://github.com/YOUR_USERNAME/TestFlow-QA-Management-System.git)
   cd TestFlow-QA-Management-System

1. **Create and activate a virtual environment**

   python -m venv venv
   # Windows:
   venv\Scripts\activate
   # macOS / Linux:
   source venv/bin/activate

3. **Install dependencies**

   pip install -r requirements.txt

4. **Start the Flask server**

   python app.py
