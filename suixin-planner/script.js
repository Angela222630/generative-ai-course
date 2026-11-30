const addButton = document.querySelector("#add-task");
const taskList = document.querySelector("#task-list");
const taskDialog = document.querySelector("#task-dialog");
const dialogTitle = document.querySelector("#dialog-title");
const taskForm = document.querySelector("#task-form");
const stepFields = document.querySelector("#step-fields");
const cancelButton = document.querySelector("#cancel-task");

const storageKey = "suixin-planner-tasks";
const fieldNames = ["name", "due", "step", "target", "progress"];

const demoTask = {
  id: "demo-name-card",
  name: "數位設計｜名片設計",
  due: "2026-11-25T23:59",
  step: "下載檔案，修改圖片",
  target: "",
  progress: "大致都完成了",
};

let tasks = loadTasks();
let editingIndex = null;

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (!Array.isArray(saved)) {
      throw new Error("待辦資料格式不正確");
    }

    const validTasks = saved.filter((task) => typeof task?.name === "string");
    if (validTasks.some((task) => task.id === demoTask.id)) {
      return validTasks;
    }

    return [demoTask, ...validTasks];
  } catch (error) {
    console.error("無法讀取待辦", error);
    return [demoTask];
  }
}

function addLine(card, label, value, className = "") {
  if (!value) return;

  const paragraph = document.createElement("p");
  paragraph.textContent = `${label}　${value}`;
  if (className) paragraph.className = className;
  card.append(paragraph);
}

function addCardButton(card, label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "task-action";
  button.textContent = label;
  button.addEventListener("click", onClick);
  card.append(button);
}

function renderTasks() {
  taskList.replaceChildren();

  tasks.forEach((task, index) => {
    const card = document.createElement("article");
    const title = document.createElement("h2");
    title.textContent = task.name;
    card.append(title);

    addLine(card, "截止", task.due?.replace("T", " "));

    if (task.step) {
      addLine(card, "第一步", task.step, "task-step");
      
    } else {
      addCardButton(card, "＋ 補上第一步", () => openForm(index, true));
    }
    addLine(card, "希望完成的時間", task.target);
    addLine(card, "做到哪裡", task.progress, "task-progress");
    addCardButton(card, "編輯待辦", () => openForm(index));
    taskList.append(card);
  });
}

function openForm(index = null, focusStep = false) {
  editingIndex = index;
  const task = index === null ? {} : tasks[index];

  taskForm.reset();
  for (const field of fieldNames) {
    taskForm.elements.namedItem(field).value = task[field] ?? "";
  }

  dialogTitle.textContent = index === null ? "新增待辦" : "編輯待辦";
  stepFields.open = focusStep || Boolean(task.step || task.target);

  taskDialog.showModal();
  taskForm.elements.namedItem(focusStep ? "step" : "name").focus();
}

addButton.addEventListener("click", () => openForm());
cancelButton.addEventListener("click", () => taskDialog.close());

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const nameInput = taskForm.elements.namedItem("name");
  if (!nameInput.value.trim()) {
    nameInput.value = "";
    nameInput.reportValidity();
    return;
  }

  const task = editingIndex === null ? {} : { ...tasks[editingIndex] };
  for (const field of fieldNames) {
    task[field] = taskForm.elements.namedItem(field).value.trim();
  }

  const updatedTasks = [...tasks];
  if (editingIndex === null) {
    updatedTasks.push(task);
  } else {
    updatedTasks[editingIndex] = task;
  }

  try {
    localStorage.setItem(storageKey, JSON.stringify(updatedTasks));
  } catch (error) {
    console.error("無法儲存待辦", error);
    alert("待辦未儲存。請確認瀏覽器允許網頁儲存資料後再試。");
    return;
  }

  tasks = updatedTasks;
  taskDialog.close();
  renderTasks();
  addButton.focus();
});

renderTasks();