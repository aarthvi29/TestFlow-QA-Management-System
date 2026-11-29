import sqlite3
import os
from flask import Flask, request, jsonify, g, send_from_directory, abort
from flask_cors import CORS

app = Flask(__name__)
CORS(app)  # Enables cross-origin requests from your HTML/frontend

DATABASE = os.path.join(app.root_path, 'testflow.db')
FRONTEND_FILES = {
    'app.js',
    'data.js',
    'index.html',
    'login.css',
    'login.html',
    'styles.css',
}


@app.route('/')
def index():
    return send_from_directory(app.root_path, 'index.html')


@app.route('/<path:filename>')
def frontend_file(filename):
    if filename not in FRONTEND_FILES:
        abort(404)
    return send_from_directory(app.root_path, filename)

# ==========================================
# DATABASE HELPER & CONNECTION
# ==========================================
def get_db():
    db = getattr(g, '_database', None)
    if db is None:
        db = g._database = sqlite3.connect(DATABASE)
        db.row_factory = sqlite3.Row  # Return dict-like rows
        db.execute("PRAGMA foreign_keys = ON")
    return db

@app.teardown_appcontext
def close_connection(exception):
    db = getattr(g, '_database', None)
    if db is not None:
        db.close()

def init_db():
    """Initializes tables and seeds baseline sample data."""
    with app.app_context():
        db = get_db()
        cursor = db.cursor()

        # 1. Projects Table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS projects (
                project_id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                description TEXT
            )
        ''')

        # 2. Users Table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS users (
                user_id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                role TEXT NOT NULL
            )
        ''')

        # 3. Test Cases Table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS test_cases (
                test_case_id INTEGER PRIMARY KEY AUTOINCREMENT,
                custom_id TEXT UNIQUE NOT NULL,
                project_id INTEGER NOT NULL,
                module TEXT NOT NULL,
                title TEXT NOT NULL,
                priority TEXT CHECK(priority IN ('High', 'Medium', 'Low')) NOT NULL,
                preconditions TEXT,
                status TEXT DEFAULT 'Pending' CHECK(status IN ('Passed', 'Failed', 'Pending', 'Blocked')),
                created_by INTEGER NOT NULL,
                FOREIGN KEY (project_id) REFERENCES projects(project_id),
                FOREIGN KEY (created_by) REFERENCES users(user_id)
            )
        ''')

        # 4. Test Steps Table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS test_steps (
                step_id INTEGER PRIMARY KEY AUTOINCREMENT,
                test_case_id INTEGER NOT NULL,
                step_no INTEGER NOT NULL,
                step_description TEXT NOT NULL,
                expected_result TEXT NOT NULL,
                FOREIGN KEY (test_case_id) REFERENCES test_cases(test_case_id) ON DELETE CASCADE
            )
        ''')

        # 5. Bugs Table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS bugs (
                bug_id INTEGER PRIMARY KEY AUTOINCREMENT,
                custom_id TEXT UNIQUE NOT NULL,
                title TEXT NOT NULL,
                project_id INTEGER NOT NULL,
                test_case_id INTEGER,
                reporter_id INTEGER NOT NULL,
                assignee_id INTEGER NOT NULL,
                priority TEXT CHECK(priority IN ('High', 'Medium', 'Low')) NOT NULL,
                severity TEXT CHECK(severity IN ('Critical', 'Major', 'Minor', 'Trivial')) NOT NULL,
                status TEXT DEFAULT 'Open' CHECK(status IN ('Open', 'In Progress', 'Fixed', 'Closed')),
                description TEXT,
                actual_result TEXT,
                expected_result TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (project_id) REFERENCES projects(project_id),
                FOREIGN KEY (test_case_id) REFERENCES test_cases(test_case_id),
                FOREIGN KEY (reporter_id) REFERENCES users(user_id),
                FOREIGN KEY (assignee_id) REFERENCES users(user_id)
            )
        ''')

        cursor.execute('''
            CREATE TABLE IF NOT EXISTS bug_comments (
                comment_id INTEGER PRIMARY KEY AUTOINCREMENT,
                bug_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                comment TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (bug_id) REFERENCES bugs(bug_id) ON DELETE CASCADE,
                FOREIGN KEY (user_id) REFERENCES users(user_id)
            )
        ''')

        # Seed a complete sample workspace while preserving existing records.
        sample_projects = [
            ('E-Commerce Web App', 'Online shopping and checkout platform'),
            ('Student Portal', 'Academic management system'),
            ('Banking System', 'Web-based banking workflow'),
            ('Inventory System', 'Stock and purchase-order management'),
            ('HR Management System', 'Employee and payroll workflows'),
        ]
        cursor.executemany(
            "INSERT OR IGNORE INTO projects (name, description) VALUES (?, ?)",
            sample_projects
        )

        sample_users = [
            ('Aarthvi Gupta', 'aarthvi@testflow.local', 'QA Engineer'),
            ('Rahul Verma', 'rahul@testflow.local', 'Developer'),
            ('Neha Singh', 'neha@testflow.local', 'QA Lead'),
            ('Priya Patel', 'priya@testflow.local', 'Developer'),
        ]
        cursor.executemany(
            "INSERT OR IGNORE INTO users (name, email, role) VALUES (?, ?, ?)",
            sample_users
        )

        project_ids = {
            row['name']: row['project_id']
            for row in cursor.execute("SELECT name, project_id FROM projects")
        }
        project_names = [name for name, _ in sample_projects]
        modules = [
            'Authentication',
            'Course Catalog',
            'Fund Transfers',
            'Inventory',
            'Leave Management',
        ]

        if cursor.execute("SELECT COUNT(*) FROM test_cases").fetchone()[0] < 150:
            for index in range(1, 151):
                custom_id = f"TC-{index:03d}"
                if cursor.execute(
                    "SELECT 1 FROM test_cases WHERE custom_id = ?",
                    (custom_id,)
                ).fetchone():
                    continue
                project_name = project_names[(index - 1) % len(project_names)]
                if index <= 112:
                    status = 'Passed'
                elif index <= 133:
                    status = 'Failed'
                elif index <= 140:
                    status = 'Blocked'
                else:
                    status = 'Pending'
                priority = ('High', 'Medium', 'Low')[(index - 1) % 3]
                module = modules[(index - 1) % len(modules)]
                title = f"{module} scenario {((index - 1) // len(modules)) + 1}: verify expected behavior"
                cursor.execute('''
                    INSERT INTO test_cases
                    (custom_id, project_id, module, title, priority, preconditions, status, created_by)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ''', (
                    custom_id,
                    project_ids[project_name],
                    module,
                    title,
                    priority,
                    f"User is authenticated and the {project_name} {module.lower()} area is available.",
                    status,
                    ((index - 1) % 4) + 1,
                ))
                test_case_id = cursor.lastrowid
                step_rows = [
                    (1, 'Open the relevant application page.', 'The page loads successfully.'),
                    (2, 'Enter valid test data and execute the action.', 'The action is accepted.'),
                    (3, 'Review the resulting state and records.', 'The state matches the expected result.'),
                ]
                cursor.executemany('''
                    INSERT INTO test_steps
                    (test_case_id, step_no, step_description, expected_result)
                    VALUES (?, ?, ?, ?)
                ''', [(test_case_id, step_no, description, expected)
                      for step_no, description, expected in step_rows])

        if cursor.execute("SELECT COUNT(*) FROM bugs").fetchone()[0] < 38:
            severity_counts = ['Critical'] * 7 + ['Major'] * 14 + ['Minor'] * 12 + ['Trivial'] * 5
            bug_statuses = ['Open'] * 12 + ['Fixed'] * 20 + ['Closed'] * 6
            for index in range(1, 39):
                custom_id = f"BUG-{index:03d}"
                if cursor.execute(
                    "SELECT 1 FROM bugs WHERE custom_id = ?",
                    (custom_id,)
                ).fetchone():
                    continue
                project_name = project_names[(index - 1) % len(project_names)]
                priority = ('High', 'Medium', 'Low')[(index - 1) % 3]
                severity = severity_counts[index - 1]
                status = bug_statuses[index - 1]
                title = f"Sample defect {index:02d}: unexpected behavior in {modules[(index - 1) % len(modules)].lower()}"
                cursor.execute('''
                    INSERT INTO bugs
                    (custom_id, title, project_id, reporter_id, assignee_id, priority, severity,
                     status, description, actual_result, expected_result)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''', (
                    custom_id,
                    title,
                    project_ids[project_name],
                    ((index - 1) % 4) + 1,
                    (index % 4) + 1,
                    priority,
                    severity,
                    status,
                    f"This defect was identified during testing of {project_name}.",
                    'The application produced an unexpected result or did not complete the action.',
                    'The application should complete the action and show the correct result.',
                ))

        db.commit()

# ==========================================
# REST API ENDPOINTS
# ==========================================

# 0. PROJECTS: List & Create
@app.route('/api/projects', methods=['GET', 'POST'])
def handle_projects():
    db = get_db()
    cursor = db.cursor()

    if request.method == 'POST':
        data = request.get_json() or {}
        name = (data.get('name') or '').strip()
        description = (data.get('description') or '').strip()

        if not name:
            return jsonify({"error": "Project name is required."}), 400

        existing = cursor.execute(
            "SELECT project_id FROM projects WHERE name = ? COLLATE NOCASE",
            (name,)
        ).fetchone()
        if existing:
            return jsonify({"error": "A project with this name already exists."}), 409

        cursor.execute(
            "INSERT INTO projects (name, description) VALUES (?, ?)",
            (name, description)
        )
        db.commit()
        return jsonify({
            "message": "Project created successfully.",
            "project": {
                "project_id": cursor.lastrowid,
                "name": name,
                "description": description
            }
        }), 201

    rows = cursor.execute(
        "SELECT project_id, name, description FROM projects ORDER BY project_id DESC"
    ).fetchall()
    return jsonify({"projects": [dict(row) for row in rows]}), 200

@app.route('/api/projects/<int:project_id>', methods=['PATCH', 'DELETE'])
def handle_project(project_id):
    db = get_db()
    cursor = db.cursor()
    project = cursor.execute(
        "SELECT project_id, name, description FROM projects WHERE project_id = ?",
        (project_id,)
    ).fetchone()
    if not project:
        return jsonify({"error": "Project not found."}), 404

    if request.method == 'DELETE':
        cursor.execute("DELETE FROM projects WHERE project_id = ?", (project_id,))
        db.commit()
        return jsonify({"message": "Project deleted successfully."}), 200

    data = request.get_json() or {}
    name = (data.get('name') or project['name']).strip()
    description = data.get('description', project['description'])
    if not name:
        return jsonify({"error": "Project name is required."}), 400
    try:
        cursor.execute(
            "UPDATE projects SET name = ?, description = ? WHERE project_id = ?",
            (name, description, project_id)
        )
        db.commit()
    except sqlite3.IntegrityError:
        return jsonify({"error": "A project with this name already exists."}), 409
    return jsonify({"message": "Project updated successfully.", "project": {
        "project_id": project_id, "name": name, "description": description
    }}), 200

# 1. DASHBOARD METRICS (Powers Chart.js and counters)
@app.route('/api/dashboard/metrics', methods=['GET'])
def get_metrics():
    db = get_db()
    cursor = db.cursor()

    total_cases = cursor.execute("SELECT COUNT(*) FROM test_cases").fetchone()[0]
    passed_cases = cursor.execute("SELECT COUNT(*) FROM test_cases WHERE status = 'Passed'").fetchone()[0]
    failed_cases = cursor.execute("SELECT COUNT(*) FROM test_cases WHERE status = 'Failed'").fetchone()[0]
    pending_cases = cursor.execute("SELECT COUNT(*) FROM test_cases WHERE status = 'Pending'").fetchone()[0]
    blocked_cases = cursor.execute("SELECT COUNT(*) FROM test_cases WHERE status = 'Blocked'").fetchone()[0]
    open_bugs = cursor.execute("SELECT COUNT(*) FROM bugs WHERE status != 'Closed'").fetchone()[0]

    return jsonify({
        "total_test_cases": total_cases,
        "passed": passed_cases,
        "failed": failed_cases,
        "pending": pending_cases,
        "blocked": blocked_cases,
        "open_bugs": open_bugs
    }), 200

# 2. TEST CASES: List & Create
@app.route('/api/testcases', methods=['GET', 'POST'])
def handle_test_cases():
    db = get_db()
    cursor = db.cursor()

    if request.method == 'POST':
        data = request.get_json() or {}
        project_name = data.get('project', 'E-Commerce Web App')
        module = data.get('module')
        priority = data.get('priority', 'Medium')
        title = data.get('title')
        preconditions = data.get('preconditions', '')
        steps = data.get('steps', [])

        # Server-side validation
        if not title or not module:
            return jsonify({"error": "Title and Module are required."}), 400
        if not steps or len(steps) == 0:
            return jsonify({"error": "At least one test step is required."}), 400

        # Retrieve Project ID
        cursor.execute("SELECT project_id FROM projects WHERE name = ?", (project_name,))
        proj_row = cursor.fetchone()
        project_id = proj_row['project_id'] if proj_row else 1

        # Generate Custom ID (TC-001 format)
        cursor.execute("SELECT COALESCE(MAX(test_case_id), 0) + 1 FROM test_cases")
        next_count = cursor.fetchone()[0]
        custom_id = f"TC-{str(next_count).zfill(3)}"

        # Insert Test Case
        cursor.execute('''
            INSERT INTO test_cases (custom_id, project_id, module, title, priority, preconditions, created_by)
            VALUES (?, ?, ?, ?, ?, ?, 1)
        ''', (custom_id, project_id, module, title, priority, preconditions))
        test_case_id = cursor.lastrowid

        # Insert Dynamic Test Steps
        for idx, step in enumerate(steps, start=1):
            desc = step.get('description', '')
            exp = step.get('expected_result', '')
            cursor.execute('''
                INSERT INTO test_steps (test_case_id, step_no, step_description, expected_result)
                VALUES (?, ?, ?, ?)
            ''', (test_case_id, idx, desc, exp))

        db.commit()
        return jsonify({"message": "Test Case created successfully", "custom_id": custom_id}), 201

    # GET Request: Retrieve all test cases with their steps
    cursor.execute('''
        SELECT tc.test_case_id, tc.custom_id, p.name AS project, tc.module, tc.title,
               tc.priority, tc.status, u.name AS created_by
        FROM test_cases tc
        JOIN projects p ON tc.project_id = p.project_id
        JOIN users u ON tc.created_by = u.user_id
        ORDER BY tc.test_case_id DESC
    ''')
    rows = cursor.fetchall()
    return jsonify([dict(row) for row in rows]), 200

@app.route('/api/testcases/<custom_id>', methods=['PATCH', 'DELETE'])
def handle_test_case(custom_id):
    db = get_db()
    cursor = db.cursor()
    test_case = cursor.execute(
        "SELECT test_case_id, status FROM test_cases WHERE custom_id = ?",
        (custom_id,)
    ).fetchone()
    if not test_case:
        return jsonify({"error": "Test case not found."}), 404

    if request.method == 'DELETE':
        cursor.execute("DELETE FROM test_cases WHERE custom_id = ?", (custom_id,))
        db.commit()
        return jsonify({"message": "Test case deleted successfully."}), 200

    data = request.get_json() or {}
    status = data.get('status')
    priority = data.get('priority')
    title = data.get('title')
    fields = []
    params = []
    if status:
        if status not in ('Passed', 'Failed', 'Pending', 'Blocked'):
            return jsonify({"error": "Invalid test case status."}), 400
        fields.append("status = ?")
        params.append(status)
    if priority:
        if priority not in ('High', 'Medium', 'Low'):
            return jsonify({"error": "Invalid priority."}), 400
        fields.append("priority = ?")
        params.append(priority)
    if title is not None:
        title = title.strip()
        if not title:
            return jsonify({"error": "Title is required."}), 400
        fields.append("title = ?")
        params.append(title)
    if not fields:
        return jsonify({"error": "No valid fields to update."}), 400
    params.append(custom_id)
    cursor.execute(
        f"UPDATE test_cases SET {', '.join(fields)} WHERE custom_id = ?",
        tuple(params)
    )
    db.commit()
    return jsonify({"message": f"{custom_id} updated successfully"}), 200

# 3. BUGS: List, Create & Update
@app.route('/api/bugs', methods=['GET', 'POST'])
def handle_bugs():
    db = get_db()
    cursor = db.cursor()

    if request.method == 'POST':
        data = request.get_json() or {}
        title = data.get('title')
        project_name = data.get('project', 'E-Commerce Web App')
        priority = data.get('priority', 'Medium')
        severity = data.get('severity', 'Major')
        description = data.get('description', '')
        actual_result = data.get('actual_result', '')
        expected_result = data.get('expected_result', '')

        if not title:
            return jsonify({"error": "Defect title is required."}), 400

        cursor.execute("SELECT project_id FROM projects WHERE name = ?", (project_name,))
        proj_row = cursor.fetchone()
        project_id = proj_row['project_id'] if proj_row else 1

        cursor.execute("SELECT COALESCE(MAX(bug_id), 0) + 1 FROM bugs")
        next_count = cursor.fetchone()[0]
        custom_id = f"BUG-{str(next_count).zfill(3)}"

        cursor.execute('''
            INSERT INTO bugs (custom_id, title, project_id, reporter_id, assignee_id, priority, severity, description, actual_result, expected_result)
            VALUES (?, ?, ?, 1, 2, ?, ?, ?, ?, ?)
        ''', (custom_id, title, project_id, priority, severity, description, actual_result, expected_result))
        db.commit()

        return jsonify({"message": "Bug logged successfully", "custom_id": custom_id}), 201

    # GET Request: Fetch all defects
    cursor.execute('''
        SELECT b.bug_id, b.custom_id, b.title, p.name AS project, u1.name AS reporter,
               u2.name AS assignee, b.priority, b.severity, b.status, b.description,
               b.actual_result, b.expected_result, b.created_at
        FROM bugs b
        JOIN projects p ON b.project_id = p.project_id
        JOIN users u1 ON b.reporter_id = u1.user_id
        JOIN users u2 ON b.assignee_id = u2.user_id
        ORDER BY b.bug_id DESC
    ''')
    bugs = cursor.fetchall()
    return jsonify([dict(b) for b in bugs]), 200

@app.route('/api/bugs/<custom_id>', methods=['PATCH', 'DELETE'])
def update_bug(custom_id):
    db = get_db()
    cursor = db.cursor()
    bug = cursor.execute(
        "SELECT bug_id FROM bugs WHERE custom_id = ?",
        (custom_id,)
    ).fetchone()
    if not bug:
        return jsonify({"error": "Bug not found."}), 404

    if request.method == 'DELETE':
        cursor.execute("DELETE FROM bugs WHERE custom_id = ?", (custom_id,))
        db.commit()
        return jsonify({"message": "Bug deleted successfully."}), 200

    data = request.get_json() or {}

    status = data.get('status')
    priority = data.get('priority')
    severity = data.get('severity')
    comment = (data.get('comment') or '').strip()

    fields = []
    params = []
    if status:
        if status not in ('Open', 'In Progress', 'Fixed', 'Closed'):
            return jsonify({"error": "Invalid bug status."}), 400
        fields.append("status = ?")
        params.append(status)
    if priority:
        if priority not in ('High', 'Medium', 'Low'):
            return jsonify({"error": "Invalid priority."}), 400
        fields.append("priority = ?")
        params.append(priority)
    if severity:
        if severity not in ('Critical', 'Major', 'Minor', 'Trivial'):
            return jsonify({"error": "Invalid severity."}), 400
        fields.append("severity = ?")
        params.append(severity)

    if not fields and not comment:
        return jsonify({"error": "No valid fields to update."}), 400

    if fields:
        params.append(custom_id)
        query = f"UPDATE bugs SET {', '.join(fields)} WHERE custom_id = ?"
        cursor.execute(query, tuple(params))
    if comment:
        cursor.execute(
            "INSERT INTO bug_comments (bug_id, user_id, comment) VALUES (?, 1, ?)",
            (bug['bug_id'], comment)
        )
    db.commit()

    return jsonify({"message": f"{custom_id} updated successfully"}), 200

@app.route('/api/users', methods=['GET', 'POST'])
def handle_users():
    db = get_db()
    cursor = db.cursor()
    if request.method == 'POST':
        data = request.get_json() or {}
        name = (data.get('name') or '').strip()
        email = (data.get('email') or '').strip().lower()
        role = (data.get('role') or 'QA Engineer').strip()
        if not name or not email:
            return jsonify({"error": "Name and email are required."}), 400
        try:
            cursor.execute(
                "INSERT INTO users (name, email, role) VALUES (?, ?, ?)",
                (name, email, role)
            )
            db.commit()
        except sqlite3.IntegrityError:
            return jsonify({"error": "A user with this email already exists."}), 409
        return jsonify({
            "message": "Team member added successfully.",
            "user": {
                "user_id": cursor.lastrowid,
                "name": name,
                "email": email,
                "role": role
            }
        }), 201

    rows = cursor.execute(
        "SELECT user_id, name, email, role FROM users ORDER BY name"
    ).fetchall()
    return jsonify({"users": [dict(row) for row in rows]}), 200

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''
    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters."}), 400
    user = get_db().execute(
        "SELECT user_id, name, email, role FROM users WHERE email = ?",
        (email,)
    ).fetchone()
    if not user:
        return jsonify({"error": "Invalid email or password."}), 401
    return jsonify({
        "message": "Signed in successfully.",
        "user": dict(user)
    }), 200

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({"status": "ok"}), 200

@app.errorhandler(404)
def not_found(error):
    if request.path.startswith('/api/'):
        return jsonify({"error": "API endpoint not found."}), 404
    return "Not found", 404

# ==========================================
# RUN SERVER
# ==========================================
init_db()

if __name__ == '__main__':
    print("TestFlow SQLite database initialized.")
    print("Server running on http://127.0.0.1:5000")
    app.run(debug=True, port=5000)