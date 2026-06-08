// --- DoIt PWA Script ---

// 1. Service Worker Registration
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then((reg) => console.log('Service Worker registrado con éxito:', reg.scope))
      .catch((err) => console.error('Error al registrar el Service Worker:', err));
  });
}

// 2. State & Variables
let tasks = JSON.parse(localStorage.getItem('tasks')) || [];
let currentFilter = 'all';
let deferredPrompt = null;

// DOM Elements
const taskForm = document.getElementById('task-form');
const taskInput = document.getElementById('task-input');
const taskList = document.getElementById('task-list');
const emptyState = document.getElementById('empty-state');
const listActions = document.getElementById('list-actions');
const itemsLeft = document.getElementById('items-left');
const clearCompletedBtn = document.getElementById('clear-completed-btn');
const currentDateEl = document.getElementById('current-date');

// Stats Elements
const progressBar = document.getElementById('progress-bar');
const progressPercentage = document.getElementById('progress-percentage');
const progressRatio = document.getElementById('progress-ratio');

// Filters Elements
const filterBtns = document.querySelectorAll('.filter-btn');

// Install Banner Elements
const installBanner = document.getElementById('install-banner');
const installBtn = document.getElementById('install-btn');
const dismissInstallBtn = document.getElementById('dismiss-install');

// 3. Initialize App
document.addEventListener('DOMContentLoaded', () => {
  displayDate();
  render();
  setupEventListeners();
  setupPWAInstall();
});

// Display localized date in Spanish
function displayDate() {
  const options = { weekday: 'long', day: 'numeric', month: 'long' };
  let dateStr = new Date().toLocaleDateString('es-ES', options);
  // Capitalize first letter (e.g. "Lunes, 8 de junio")
  dateStr = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
  currentDateEl.textContent = dateStr;
}

// 4. Core Render Functions
function render() {
  // Clear task list container
  taskList.innerHTML = '';
  
  // Filter tasks
  const filteredTasks = tasks.filter(task => {
    if (currentFilter === 'pending') return !task.completed;
    if (currentFilter === 'completed') return task.completed;
    return true; // 'all'
  });

  // Toggle empty state
  if (filteredTasks.length === 0) {
    emptyState.style.display = 'flex';
    taskList.style.display = 'none';
  } else {
    emptyState.style.display = 'none';
    taskList.style.display = 'flex';
    
    // Populate task items
    filteredTasks.forEach(task => {
      const li = createTaskElement(task);
      taskList.appendChild(li);
    });
  }

  // Update statistics
  updateStats();
  
  // Save state
  localStorage.setItem('tasks', JSON.stringify(tasks));
}

// Create individual task list element
function createTaskElement(task) {
  const li = document.createElement('li');
  li.className = `task-item ${task.completed ? 'completed' : ''}`;
  li.dataset.id = task.id;

  // Task item click wrapper (checkmark + text)
  const contentWrapper = document.createElement('div');
  contentWrapper.className = 'task-item-content';
  contentWrapper.addEventListener('click', () => toggleTask(task.id));

  // Custom checkbox
  const checkbox = document.createElement('div');
  checkbox.className = 'checkbox-custom';
  
  // Checkmark SVG inside checkbox
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M5 13l4 4L19 7');
  svg.appendChild(path);
  checkbox.appendChild(svg);

  // Text
  const textSpan = document.createElement('span');
  textSpan.className = 'task-text';
  textSpan.textContent = task.text;

  contentWrapper.appendChild(checkbox);
  contentWrapper.appendChild(textSpan);

  // Delete button
  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'delete-btn';
  deleteBtn.setAttribute('aria-label', 'Eliminar tarea');
  deleteBtn.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="3 6 5 6 21 6"></polyline>
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
    </svg>
  `;
  deleteBtn.addEventListener('click', (e) => {
    e.stopPropagation(); // Avoid triggering toggleTask
    deleteTask(task.id, li);
  });

  li.appendChild(contentWrapper);
  li.appendChild(deleteBtn);

  return li;
}

// Update app statistics & layout visibility
function updateStats() {
  const total = tasks.length;
  const completedCount = tasks.filter(t => t.completed).length;
  const pendingCount = total - completedCount;
  
  // Progress calculations
  const percentage = total > 0 ? Math.round((completedCount / total) * 100) : 0;
  progressBar.style.width = `${percentage}%`;
  progressPercentage.textContent = `${percentage}% completado`;
  progressRatio.textContent = `${completedCount} de ${total} tareas`;
  
  // Pending count footer
  itemsLeft.textContent = pendingCount === 1 ? '1 tarea pendiente' : `${pendingCount} tareas pendientes`;

  // Hide or show list actions footer
  if (total > 0) {
    listActions.style.display = 'flex';
  } else {
    listActions.style.display = 'none';
  }
}

// 5. Actions Handlers
function addTask(text) {
  const newTask = {
    id: Date.now().toString(),
    text: text.trim(),
    completed: false,
    createdAt: new Date().getTime()
  };
  tasks.unshift(newTask); // Add to the beginning of the list
  render();
}

function toggleTask(id) {
  tasks = tasks.map(task => {
    if (task.id === id) {
      return { ...task, completed: !task.completed };
    }
    return task;
  });
  render();
}

function deleteTask(id, element) {
  // Add animation class
  element.classList.add('removing');
  
  // Wait for the slideOut CSS animation (250ms) to complete before state update and render
  setTimeout(() => {
    tasks = tasks.filter(task => task.id !== id);
    render();
  }, 250);
}

function clearCompleted() {
  const completedItems = tasks.filter(task => task.completed);
  if (completedItems.length === 0) return;

  // Add animation class to all completed elements in DOM for a coordinated exit
  const items = taskList.querySelectorAll('.task-item');
  items.forEach(item => {
    const id = item.dataset.id;
    const task = tasks.find(t => t.id === id);
    if (task && task.completed) {
      item.classList.add('removing');
    }
  });

  // Wait for animation, then filter tasks state and re-render
  setTimeout(() => {
    tasks = tasks.filter(task => !task.completed);
    render();
  }, 250);
}

// 6. Events Setup
function setupEventListeners() {
  // Form submission
  taskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = taskInput.value;
    if (text.trim()) {
      addTask(text);
      taskInput.value = '';
      taskInput.focus();
    }
  });

  // Clear completed tasks button
  clearCompletedBtn.addEventListener('click', clearCompleted);

  // Filters navigation
  filterBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      render();
    });
  });
}

// 7. PWA Install Logic
function setupPWAInstall() {
  // Capture beforeinstallprompt event
  window.addEventListener('beforeinstallprompt', (e) => {
    // Prevent default browser banner
    e.preventDefault();
    // Save event so we can trigger it later
    deferredPrompt = e;
    // Show our custom banner
    installBanner.classList.remove('hidden');
    console.log('[PWA] beforeinstallprompt event triggered & captured');
  });

  // Handle install button click
  installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    
    // Show installation prompt
    deferredPrompt.prompt();
    
    // Wait for the user's choice
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`[PWA] User response to install prompt: ${outcome}`);
    
    // Reset prompt and hide banner
    deferredPrompt = null;
    installBanner.classList.add('hidden');
  });

  // Handle dismiss banner click
  dismissInstallBtn.addEventListener('click', () => {
    installBanner.classList.add('hidden');
  });

  // Check if already installed
  window.addEventListener('appinstalled', (event) => {
    console.log('[PWA] App installed successfully');
    installBanner.classList.add('hidden');
    deferredPrompt = null;
  });
}
