const pageSections = document.querySelectorAll(".page-section");
const navButtons = document.querySelectorAll(".nav-button");
const chatForm = document.querySelector("#chat-form");
const planNotice = document.querySelector("#plan-notice");
const addButton = document.querySelector("#add-task");
const taskList = document.querySelector("#task-list");
const taskDialog = document.querySelector("#task-dialog");
const dialogTitle = document.querySelector("#dialog-title");
const taskForm = document.querySelector("#task-form");
const stepFields = document.querySelector("#step-fields");
const cancelButton = document.querySelector("#cancel-task");
const completeDialog = document.querySelector("#complete-dialog");
const completeDialogDesc = document.querySelector("#complete-dialog-desc");
const cancelCompleteButton = document.querySelector("#cancel-complete");
const confirmCompleteButton = document.querySelector("#confirm-complete");
const skyCount = document.querySelector("#sky-count");
const skyCanvas = document.querySelector("#sky-canvas");
const skyStars = document.querySelector("#sky-stars");
const skyEmpty = document.querySelector("#sky-empty");
const skyDetail = document.querySelector("#sky-detail");

const defaultPage = "companion";
const storageKey = "suixin-planner-tasks";
const fieldNames = ["name", "due", "step", "target", "progress"];

let loadFailed = false;
let tasks = loadTasks();
let editingTaskId = null;
let pendingCompleteTaskId = null;
let selectedStarId = null;
let newlyLitStarId = null;

function createTaskId(existingIds = new Set()) {
  let id = "";
  do {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      id = `task-${crypto.randomUUID()}`;
    } else {
      id = `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    }
  } while (existingIds.has(id));
  return id;
}

function isValidStarPosition(pos) {
  return (
    Boolean(pos) &&
    typeof pos === "object" &&
    Number.isFinite(pos.x) &&
    Number.isFinite(pos.y)
  );
}

function generateStarPosition(existingPositions) {
  const minX = 10;
  const maxX = 90;
  const minY = 12;
  const maxY = 88;
  const thresholds = [16, 13, 10, 7];

  const candidates = [];
  for (let i = 0; i < 160; i += 1) {
    const x = Number((minX + Math.random() * (maxX - minX)).toFixed(2));
    const y = Number((minY + Math.random() * (maxY - minY)).toFixed(2));
    let nearest = Infinity;

    for (const other of existingPositions) {
      const dist = Math.hypot(x - other.x, y - other.y);
      if (dist < nearest) nearest = dist;
    }

    candidates.push({ x, y, nearest });
  }

  for (const threshold of thresholds) {
    const match = candidates.find((candidate) => candidate.nearest >= threshold);
    if (match) {
      return { x: match.x, y: match.y };
    }
  }

  candidates.sort((a, b) => b.nearest - a.nearest);
  const best = candidates[0];
  return { x: best.x, y: best.y };
}

function showPlanNotice(message) {
  if (!planNotice) return;
  planNotice.textContent = message;
  planNotice.hidden = !message;
}

function loadTasks() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw === null) {
      return [];
    }

    const saved = JSON.parse(raw);
    if (!Array.isArray(saved)) {
      throw new Error("待辦資料格式不正確");
    }

    const usedIds = new Set();
    const occupiedPositions = [];
    let needsPersist = false;

    const normalized = saved
      .filter((task) => Boolean(task) && typeof task === "object" && typeof task.name === "string")
      .map((task) => {
        const hasValidId =
          typeof task.id === "string" &&
          task.id.trim() !== "" &&
          !usedIds.has(task.id);
        const id = hasValidId ? task.id : createTaskId(usedIds);
        if (!hasValidId) needsPersist = true;
        usedIds.add(id);

        const completed = Boolean(task.completed);
        const completedAt = typeof task.completedAt === "string" ? task.completedAt : "";

        let starPosition = null;
        if (isValidStarPosition(task.starPosition)) {
          starPosition = { x: task.starPosition.x, y: task.starPosition.y };
        } else if (completed) {
          starPosition = generateStarPosition(occupiedPositions);
          needsPersist = true;
        }

        if (completed && starPosition) {
          occupiedPositions.push(starPosition);
        }

        if (
          task.completed === undefined ||
          task.completedAt === undefined ||
          task.starPosition === undefined
        ) {
          needsPersist = true;
        }

        return {
          ...task,
          id,
          name: task.name,
          due: typeof task.due === "string" ? task.due : "",
          step: typeof task.step === "string" ? task.step : "",
          target: typeof task.target === "string" ? task.target : "",
          progress: typeof task.progress === "string" ? task.progress : "",
          completed,
          completedAt,
          starPosition,
        };
      });

    if (needsPersist) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(normalized));
      } catch (persistError) {
        console.error("無法補齊舊待辦欄位", persistError);
      }
    }

    return normalized;
  } catch (error) {
    console.error("無法讀取待辦", error);
    loadFailed = true;
    showPlanNotice("無法讀取既有待辦資料。為避免覆蓋原資料，目前不會自動改寫儲存內容。");
    return [];
  }
}

function saveTasks(updatedTasks) {
  if (loadFailed) {
    alert("既有待辦資料讀取失敗，為避免覆蓋原資料，目前無法儲存變更。");
    return false;
  }

  try {
    localStorage.setItem(storageKey, JSON.stringify(updatedTasks));
    return true;
  } catch (error) {
    console.error("無法儲存待辦", error);
    alert("待辦未儲存。請確認瀏覽器允許網頁儲存資料後再試。");
    return false;
  }
}

function formatCompletedDate(isoString) {
  if (!isoString) return "完成時間未記錄";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}/${month}/${day} ${hours}:${minutes}`;
}

function addLine(card, label, value, className = "") {
  if (!value) return;

  const paragraph = document.createElement("p");
  paragraph.textContent = `${label}　${value}`;
  if (className) paragraph.className = className;
  card.append(paragraph);
}

function createActionButton(label, onClick, extraClass = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = extraClass ? `task-action ${extraClass}` : "task-action";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function renderTasks() {
  taskList.replaceChildren();

  const activeTasks = tasks.filter((task) => !task.completed);
  if (activeTasks.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "task-empty";
    emptyMessage.textContent = "目前沒有待辦事項，想到什麼要做的事可以按上方「＋ 新增待辦」記下來。";
    taskList.append(emptyMessage);
    return;
  }

  activeTasks.forEach((task) => {
    const card = document.createElement("article");
    const title = document.createElement("h2");
    title.textContent = task.name;
    card.append(title);

    addLine(card, "截止", task.due?.replace("T", " "));

    if (task.step) {
      addLine(card, "第一步", task.step, "task-step");
    } else {
      card.append(createActionButton("＋ 補上第一步", () => openForm(task.id, true)));
    }

    addLine(card, "希望完成的時間", task.target);
    addLine(card, "做到哪裡", task.progress, "task-progress");

    const actions = document.createElement("div");
    actions.className = "task-actions";
    actions.append(
      createActionButton("編輯待辦", () => openForm(task.id)),
      createActionButton("完成任務", () => openCompleteDialog(task.id), "task-action--complete")
    );
    card.append(actions);

    taskList.append(card);
  });
}

function openForm(taskId = null, focusStep = false) {
  editingTaskId = taskId;
  const task = taskId === null ? {} : tasks.find((item) => item.id === taskId) ?? {};

  taskForm.reset();
  for (const field of fieldNames) {
    taskForm.elements.namedItem(field).value = task[field] ?? "";
  }

  dialogTitle.textContent = taskId === null ? "新增待辦" : "編輯待辦";
  stepFields.open = focusStep || Boolean(task.step || task.target);

  taskDialog.showModal();
  taskForm.elements.namedItem(focusStep ? "step" : "name").focus();
}

function openCompleteDialog(taskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task || task.completed) return;

  pendingCompleteTaskId = taskId;
  completeDialogDesc.textContent = `確定已經完成「${task.name}」了嗎？完成後它會從待辦清單移開，並在我的星空中留下一顆星星。`;
  completeDialog.showModal();
  confirmCompleteButton.focus();
}

function hashTaskId(id) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function getStarAppearance(taskId) {
  const hash = hashTaskId(String(taskId ?? ""));
  const tones = ["sky-star--warm", "sky-star--gold", "sky-star--lavender"];
  const sizes = ["5.5px", "7px", "8.5px"];
  const brightnesses = ["0.84", "0.92", "1"];

  return {
    toneClass: tones[hash % tones.length],
    size: sizes[Math.floor(hash / 3) % sizes.length],
    brightness: brightnesses[Math.floor(hash / 9) % brightnesses.length],
  };
}

function createStarPointElement(appearance) {
  const point = document.createElement("span");
  point.className = "sky-star-point";
  point.setAttribute("aria-hidden", "true");
  point.style.setProperty("--star-size", appearance.size);
  point.style.setProperty("--star-brightness", appearance.brightness);
  return point;
}

function renderSkyDetail(completedTasks) {
  skyDetail.replaceChildren();

  if (completedTasks.length === 0) {
    const hint = document.createElement("p");
    hint.className = "sky-detail-hint";
    hint.textContent = "完成待辦事項後，就能在這裡點擊星星回顧成果。";
    skyDetail.append(hint);
    return;
  }

  const selectedTask = completedTasks.find((task) => task.id === selectedStarId);
  if (!selectedTask) {
    const hint = document.createElement("p");
    hint.className = "sky-detail-hint";
    hint.textContent = "點擊星空中的微光星點，查看任務名稱與完成日期。";
    skyDetail.append(hint);
    return;
  }

  const title = document.createElement("h3");
  title.className = "sky-detail-title";
  title.textContent = selectedTask.name;

  const dateLine = document.createElement("p");
  dateLine.className = "sky-detail-date";
  dateLine.textContent = `完成日期：${formatCompletedDate(selectedTask.completedAt)}`;

  skyDetail.append(title, dateLine);
}

function renderSky() {
  const completedTasks = tasks.filter((task) => task.completed);

  skyCount.textContent = `已點亮 ${completedTasks.length} 顆星星`;

  const extraHeight = Math.max(0, completedTasks.length - 12) * 18;
  skyCanvas.style.minHeight = `${380 + extraHeight}px`;

  skyEmpty.hidden = completedTasks.length > 0;
  skyStars.replaceChildren();

  if (!completedTasks.some((task) => task.id === selectedStarId)) {
    selectedStarId = null;
  }

  completedTasks.forEach((task) => {
    const position = isValidStarPosition(task.starPosition)
      ? task.starPosition
      : { x: 50, y: 50 };
    const appearance = getStarAppearance(task.id);

    const starButton = document.createElement("button");
    starButton.type = "button";
    starButton.className = `sky-star ${appearance.toneClass}`;
    if (task.id === newlyLitStarId) {
      starButton.classList.add("sky-star--lit");
      starButton.addEventListener(
        "animationend",
        () => {
          starButton.classList.remove("sky-star--lit");
          if (newlyLitStarId === task.id) {
            newlyLitStarId = null;
          }
        },
        { once: true }
      );
    }

    starButton.style.left = `${position.x}%`;
    starButton.style.top = `${position.y}%`;
    starButton.setAttribute("aria-pressed", String(task.id === selectedStarId));
    starButton.setAttribute(
      "aria-label",
      `${task.name}，完成於 ${formatCompletedDate(task.completedAt)}`
    );
    starButton.append(createStarPointElement(appearance));

    starButton.addEventListener("click", () => {
      selectedStarId = task.id;
      skyStars.querySelectorAll(".sky-star").forEach((btn, idx) => {
        btn.setAttribute("aria-pressed", String(completedTasks[idx].id === selectedStarId));
      });
      renderSkyDetail(completedTasks);
    });

    skyStars.append(starButton);
  });

  renderSkyDetail(completedTasks);
}

addButton.addEventListener("click", () => openForm());
cancelButton.addEventListener("click", () => taskDialog.close());
taskDialog.addEventListener("close", () => {
  editingTaskId = null;
});

cancelCompleteButton.addEventListener("click", () => {
  pendingCompleteTaskId = null;
  completeDialog.close();
});

completeDialog.addEventListener("close", () => {
  pendingCompleteTaskId = null;
});

confirmCompleteButton.addEventListener("click", () => {
  if (!pendingCompleteTaskId) {
    completeDialog.close();
    return;
  }

  const targetTask = tasks.find((item) => item.id === pendingCompleteTaskId);
  if (!targetTask || targetTask.completed) {
    pendingCompleteTaskId = null;
    completeDialog.close();
    return;
  }

  const occupiedPositions = tasks
    .filter((item) => item.completed && isValidStarPosition(item.starPosition))
    .map((item) => item.starPosition);

  const starPosition = isValidStarPosition(targetTask.starPosition)
    ? targetTask.starPosition
    : generateStarPosition(occupiedPositions);

  const completedAt = targetTask.completedAt || new Date().toISOString();

  const updatedTasks = tasks.map((item) =>
    item.id === targetTask.id
      ? {
          ...item,
          completed: true,
          completedAt,
          starPosition,
        }
      : item
  );

  if (!saveTasks(updatedTasks)) {
    return;
  }

  tasks = updatedTasks;
  newlyLitStarId = targetTask.id;
  pendingCompleteTaskId = null;
  completeDialog.close();
  renderTasks();
  renderSky();
});

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const nameInput = taskForm.elements.namedItem("name");
  if (!nameInput.value.trim()) {
    nameInput.value = "";
    nameInput.reportValidity();
    return;
  }

  const existingIds = new Set(tasks.map((item) => item.id));
  const existingTask =
    editingTaskId === null ? null : tasks.find((item) => item.id === editingTaskId);

  const task = existingTask
    ? { ...existingTask }
    : {
        id: createTaskId(existingIds),
        completed: false,
        completedAt: "",
        starPosition: null,
      };

  for (const field of fieldNames) {
    task[field] = taskForm.elements.namedItem(field).value.trim();
  }

  const updatedTasks =
    editingTaskId === null
      ? [...tasks, task]
      : tasks.map((item) => (item.id === editingTaskId ? task : item));

  if (!saveTasks(updatedTasks)) {
    return;
  }

  tasks = updatedTasks;
  editingTaskId = null;
  taskDialog.close();
  renderTasks();
  renderSky();
  addButton.focus();
});

function switchPage(pageName) {
  const hasTarget = Array.from(pageSections).some(
    (section) => section.dataset.page === pageName
  );
  const targetPage = hasTarget ? pageName : defaultPage;

  pageSections.forEach((section) => {
    section.hidden = section.dataset.page !== targetPage;
  });

  navButtons.forEach((button) => {
    const isCurrent = button.dataset.target === targetPage;
    if (isCurrent) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });
}

navButtons.forEach((button) => {
  button.addEventListener("click", () => {
    switchPage(button.dataset.target);
  });
});

if (chatForm) {
  chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
  });
}

switchPage(defaultPage);
renderTasks();
renderSky();
