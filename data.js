// ---------- Mock data ----------

const PROJECTS = [
  { name: "E-Commerce Web App", passed: 120, total: 150 },
  { name: "Student Portal", passed: 95, total: 120 },
  { name: "Banking System", passed: 80, total: 100 },
  { name: "Inventory System", passed: 60, total: 80 },
  { name: "HR Management System", passed: 40, total: 60 },
];

const TEST_CASES = [
  { id: "TC-001", title: "Verify user login with valid credentials", project: "E-Commerce Web App", priority: "High", status: "Passed", by: "Aarthvi Gupta" },
  { id: "TC-002", title: "Verify user login with invalid credentials", project: "E-Commerce Web App", priority: "High", status: "Failed", by: "Aarthvi Gupta" },
  { id: "TC-003", title: "Verify product search functionality", project: "E-Commerce Web App", priority: "Medium", status: "Passed", by: "Rahul Verma" },
  { id: "TC-004", title: "Verify add to cart functionality", project: "E-Commerce Web App", priority: "High", status: "Passed", by: "Aarthvi Gupta" },
  { id: "TC-005", title: "Verify checkout process", project: "E-Commerce Web App", priority: "High", status: "Failed", by: "Rahul Verma" },
  { id: "TC-006", title: "Verify user registration", project: "Student Portal", priority: "Medium", status: "Passed", by: "Neha Singh" },
  { id: "TC-007", title: "Verify password reset functionality", project: "Student Portal", priority: "Medium", status: "Pending", by: "Neha Singh" },
  { id: "TC-008", title: "Verify course enrollment flow", project: "Student Portal", priority: "High", status: "Passed", by: "Neha Singh" },
  { id: "TC-009", title: "Verify fund transfer between accounts", project: "Banking System", priority: "High", status: "Blocked", by: "Rahul Verma" },
  { id: "TC-010", title: "Verify statement download as PDF", project: "Banking System", priority: "Low", status: "Passed", by: "Priya Patel" },
  { id: "TC-011", title: "Verify low-stock alert trigger", project: "Inventory System", priority: "Medium", status: "Passed", by: "Priya Patel" },
  { id: "TC-012", title: "Verify employee leave request flow", project: "HR Management System", priority: "Medium", status: "Pending", by: "Neha Singh" },
];

const BUGS = [
  { id: "BUG-001", title: "Login page shows error on valid login", project: "E-Commerce Web App", severity: "Critical", priority: "High", status: "Open", assignee: "Rahul Verma", reporter: "Aarthvi Gupta", date: "20 May 2024",
    desc: "When user enters valid credentials and clicks on login, an error message is displayed.",
    steps: ["Go to login page", "Enter valid email", "Enter valid password", "Click on Login button"],
    actual: 'Error message is displayed: "Invalid credentials"',
    expected: "User should be logged in successfully" },
  { id: "BUG-002", title: "Product image not displayed", project: "E-Commerce Web App", severity: "Major", priority: "High", status: "Open", assignee: "Priya Patel", reporter: "Rahul Verma", date: "21 May 2024",
    desc: "Product thumbnail fails to render on the product listing page for select SKUs.",
    steps: ["Go to product listing page", "Scroll through category grid", "Observe broken image icon"],
    actual: "A broken image placeholder is shown instead of the product photo.",
    expected: "The correct product image should render for every item." },
  { id: "BUG-003", title: "Add to cart button not working", project: "E-Commerce Web App", severity: "Critical", priority: "High", status: "In Progress", assignee: "Rahul Verma", reporter: "Neha Singh", date: "21 May 2024",
    desc: "Clicking Add to Cart on the product detail page does not add the item to the cart.",
    steps: ["Open a product detail page", "Click Add to Cart", "Open the cart drawer"],
    actual: "The cart count does not increase and the drawer stays empty.",
    expected: "The item should appear in the cart with quantity 1." },
  { id: "BUG-004", title: "Checkout page alignment issue", project: "E-Commerce Web App", severity: "Minor", priority: "Medium", status: "Fixed", assignee: "Priya Patel", reporter: "Aarthvi Gupta", date: "22 May 2024",
    desc: "The order summary panel overlaps the payment form on smaller viewports.",
    steps: ["Open checkout page", "Resize browser to 1024px width", "Observe layout"],
    actual: "Order summary panel visually overlaps the payment form fields.",
    expected: "Layout should reflow cleanly with no overlap." },
  { id: "BUG-005", title: "Search functionality returning wrong result", project: "Student Portal", severity: "Major", priority: "High", status: "Open", assignee: "Neha Singh", reporter: "Rahul Verma", date: "23 May 2024",
    desc: "Searching for a course by keyword returns unrelated courses in the result list.",
    steps: ["Go to course search", "Type a specific course keyword", "Review results"],
    actual: "Unrelated courses from other departments appear in the results.",
    expected: "Only courses matching the keyword should be returned." },
  { id: "BUG-006", title: "Session expires too quickly on dashboard", project: "Banking System", severity: "Major", priority: "Medium", status: "Open", assignee: "Rahul Verma", reporter: "Priya Patel", date: "24 May 2024",
    desc: "Users are logged out after roughly two minutes of inactivity, well below the configured timeout.",
    steps: ["Log in to the dashboard", "Leave the tab idle for 2 minutes", "Attempt to navigate"],
    actual: "Session is terminated and user is redirected to login.",
    expected: "Session should remain active for the configured 15-minute timeout." },
];

const TESTERS = [
  { name: "Aarthvi Gupta", total: 60, passed: 45, failed: 8, blocked: 3, pending: 4 },
  { name: "Rahul Verma", total: 50, passed: 38, failed: 7, blocked: 2, pending: 3 },
  { name: "Neha Singh", total: 40, passed: 29, failed: 6, blocked: 2, pending: 3 },
];

const SUMMARY = {
  totalTestCases: 150,
  passed: 112,
  failed: 21,
  blocked: 7,
  pending: 10,
  totalBugs: 38,
  bugsOpen: 12,
  bugsFixed: 20,
  bugsClosed: 6,
  severity: { critical: 7, major: 14, minor: 12, trivial: 5 },
};

const TREND = {
  labels: ["1 May","5 May","10 May","15 May","20 May","25 May","30 May"],
  passed:  [60, 75, 55, 80, 65, 90, 70],
  failed:  [15, 20, 10, 25, 15, 20, 18],
  blocked: [5, 8, 4, 10, 6, 9, 7],
  pending: [10, 12, 8, 15, 10, 14, 11],
};
