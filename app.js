// LifeFlow — Daily Life To-Do App
// Based on: https://github.com/Cloud-Messenger/node-todo-cicd.git
// Original was a plain in-memory list on port 8000.
// This version keeps the same routes (/todo, /todo/add/, /todo/delete/:id,
// /todo/:id, /todo/edit/:id) and adds: categories, priority, due dates,
// notes, completion, filters, a JSON API, file persistence and /health
// (for ECS / ALB health checks).
const express = require('express');
const bodyParser = require('body-parser');
const methodOverride = require('method-override');
const sanitizer = require('sanitizer');
const fs = require('fs');
const path = require('path');

const app = express();
const port = process.env.PORT || 8000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'tasks.json');

const CATEGORIES = {
  work:     { label: 'Work',     icon: '💼', color: '#2563eb' },
  personal: { label: 'Personal', icon: '🌿', color: '#059669' },
  home:     { label: 'Home',     icon: '🏠', color: '#d97706' },
  health:   { label: 'Health',   icon: '💪', color: '#dc2626' },
  learning: { label: 'Learning', icon: '📚', color: '#7c3aed' },
  shopping: { label: 'Shopping', icon: '🛒', color: '#db2777' },
  money:    { label: 'Money',    icon: '💰', color: '#65a30d' },
  family:   { label: 'Family',   icon: '👨‍👩‍👧', color: '#0891b2' },
};
const PRIORITIES = ['high', 'medium', 'low'];

function todayISO() { return new Date().toISOString().slice(0, 10); }

function seedTasks() {
  const t = todayISO();
  return [
    { id: '1', title: 'Morning workout — 30 min walk / stretch', category: 'health', priority: 'high', due: t, notes: 'Start the day with energy', done: false, createdAt: new Date().toISOString() },
    { id: '2', title: 'Revise AWS EKS + ECR notes (30 min)', category: 'learning', priority: 'high', due: t, notes: 'Kubernetes cluster on EKS, images in ECR', done: false, createdAt: new Date().toISOString() },
    { id: '3', title: 'Apply for 1 DevOps role / check Naukri + Itvedant mail', category: 'work', priority: 'high', due: t, notes: 'Tailor resume to the role keywords', done: false, createdAt: new Date().toISOString() },
    { id: '4', title: 'Buy groceries — milk, vegetables, rice', category: 'shopping', priority: 'medium', due: t, notes: '', done: false, createdAt: new Date().toISOString() },
    { id: '5', title: 'Call home / family time in the evening', category: 'family', priority: 'medium', due: t, notes: '', done: false, createdAt: new Date().toISOString() },
    { id: '6', title: 'Drink 3 litres of water + sleep by 11 pm', category: 'health', priority: 'low', due: t, notes: 'Small habits, big difference', done: false, createdAt: new Date().toISOString() },
    { id: '7', title: 'Push today’s learning to GitHub', category: 'learning', priority: 'medium', due: t, notes: 'Commit + push, keep the streak alive', done: false, createdAt: new Date().toISOString() },
  ];
}

function loadTasks() {
  try {
    if (fs.existsSync(DATA_FILE)) return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch (e) { console.error('Could not read tasks file, using seed data:', e.message); }
  const tasks = seedTasks();
  saveTasks(tasks);
  return tasks;
}
function saveTasks(tasks) {
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(tasks, null, 2));
  } catch (e) { console.error('Could not save tasks:', e.message); }
}

let tasks = loadTasks();
const nextId = () => String(Date.now()) + Math.random().toString(36).slice(2, 6);
const clean = (s) => sanitizer.escape(String(s || '').trim());
function normaliseTask(body, existing) {
  const category = CATEGORIES[body.category] ? body.category : 'personal';
  const priority = PRIORITIES.includes(body.priority) ? body.priority : 'medium';
  return {
    id: existing ? existing.id : nextId(),
    title: clean(body.newtodo || body.title || body.editTodo || ''),
    category, priority,
    due: body.due ? String(body.due).slice(0, 10) : '',
    notes: clean(body.notes || ''),
    done: existing ? existing.done : false,
    createdAt: existing ? existing.createdAt : new Date().toISOString(),
  };
}
function stats(list) {
  const t = todayISO();
  return {
    total: list.length,
    done: list.filter(x => x.done).length,
    pending: list.filter(x => !x.done).length,
    dueToday: list.filter(x => !x.done && x.due === t).length,
    overdue: list.filter(x => !x.done && x.due && x.due < t).length,
  };
}
function isOverdue(task) { return !task.done && task.due && task.due < todayISO(); }

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());
app.use(methodOverride((req) => {
  if (req.body && typeof req.body === 'object' && '_method' in req.body) {
    const m = req.body._method; delete req.body._method; return m;
  }
}));

// --- Health check (ECS / ALB) ---
app.get('/health', (req, res) => res.status(200).json({ status: 'ok', tasks: tasks.length, time: new Date().toISOString() }));
app.get('/', (req, res) => res.redirect('/todo'));

// --- JSON API (used by tests and by the live demo) ---
app.get('/api/tasks', (req, res) => res.json(tasks));
app.post('/api/tasks', (req, res) => {
  const task = normaliseTask(req.body);
  if (!task.title) return res.status(400).json({ error: 'title is required' });
  tasks.push(task); saveTasks(tasks);
  res.status(201).json(task);
});
app.put('/api/tasks/:id', (req, res) => {
  const task = tasks.find(x => x.id === req.params.id);
  if (!task) return res.status(404).json({ error: 'not found' });
  const updated = normaliseTask(req.body, task);
  updated.done = req.body.done !== undefined ? !!req.body.done : task.done;
  Object.assign(task, updated); saveTasks(tasks);
  res.json(task);
});
app.delete('/api/tasks/:id', (req, res) => {
  const before = tasks.length;
  tasks = tasks.filter(x => x.id !== req.params.id);
  if (tasks.length === before) return res.status(404).json({ error: 'not found' });
  saveTasks(tasks); res.status(204).end();
});

// --- Original UI routes (same URLs as the reference repo) ---
app.get('/todo', (req, res) => {
  const { filter = 'all', category = 'all', q = '' } = req.query;
  let list = [...tasks];
  const t = todayISO();
  if (filter === 'today') list = list.filter(x => x.due === t);
  if (filter === 'overdue') list = list.filter(x => isOverdue(x));
  if (filter === 'done') list = list.filter(x => x.done);
  if (filter === 'pending') list = list.filter(x => !x.done);
  if (category !== 'all') list = list.filter(x => x.category === category);
  if (q) list = list.filter(x => (x.title + ' ' + x.notes).toLowerCase().includes(q.toLowerCase()));
  list.sort((a, b) => (a.done - b.done) || (a.due || '9999').localeCompare(b.due || '9999'));
  res.render('todo', { todolist: list, allTasks: tasks, categories: CATEGORIES, stats: stats(tasks), filter, category, q, today: t, isOverdue, clickHandler: 'func1();' });
});

app.post('/todo/add/', (req, res) => {
  const task = normaliseTask(req.body);
  if (task.title) { tasks.push(task); saveTasks(tasks); }
  res.redirect('/todo');
});

app.get('/todo/delete/:id', (req, res) => {
  tasks = tasks.filter(x => x.id !== req.params.id);
  saveTasks(tasks); res.redirect('/todo');
});

app.get('/todo/toggle/:id', (req, res) => {
  const task = tasks.find(x => x.id === req.params.id);
  if (task) { task.done = !task.done; saveTasks(tasks); }
  res.redirect('/todo');
});

app.get('/todo/:id', (req, res) => {
  const task = tasks.find(x => x.id === req.params.id);
  if (task) res.render('edititem', { todoIdx: task.id, todo: task, categories: CATEGORIES, clickHandler: 'func1();' });
  else res.redirect('/todo');
});

app.put('/todo/edit/:id', (req, res) => {
  const task = tasks.find(x => x.id === req.params.id);
  if (task) {
    const updated = normaliseTask(req.body, task);
    if (updated.title) { Object.assign(task, updated); saveTasks(tasks); }
  }
  res.redirect('/todo');
});

app.use((req, res) => res.redirect('/todo'));

if (require.main === module) {
  app.listen(port, '0.0.0.0', () => console.log(`LifeFlow running on http://0.0.0.0:${port}  (/todo)`));
}
module.exports = app;
