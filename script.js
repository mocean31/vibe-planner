const STORAGE_KEYS = {
  studyNotes: "summerStudyPlanner.studyNotes",
  codeNotes: "summerStudyPlanner.codeNotes",
  markdownNotes: "summerStudyPlanner.markdownNotes",
  galleryImages: "summerStudyPlanner.galleryImages",
  stats: "summerStudyPlanner.stats"
};

const state = {
  studyNotes: loadData(STORAGE_KEYS.studyNotes, []),
  codeNotes: loadData(STORAGE_KEYS.codeNotes, []),
  markdownNotes: loadData(STORAGE_KEYS.markdownNotes, []),
  galleryImages: loadData(STORAGE_KEYS.galleryImages, []),
  stats: loadData(STORAGE_KEYS.stats, { date: getDateString(), minutes: 0 })
};

const normalTimer = {
  totalSeconds: 25 * 60,
  remainingSeconds: 25 * 60,
  intervalId: null,
  running: false
};

const pomodoro = {
  mode: "focus",
  remainingSeconds: 25 * 60,
  intervalId: null,
  running: false,
  completed: 0
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

window.addEventListener("DOMContentLoaded", () => {
  initializeToday();
  initializeTabs();
  initializeTimer();
  initializeStudyNotes();
  initializeCodeNotes();
  initializeMarkdownNotes();
  initializeGallery();
  renderAll();
});

function loadData(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function saveData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function createId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getDateString() {
  return new Date().toISOString().slice(0, 10);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 1800);
}

function initializeToday() {
  const today = new Date();
  $("#todayText").textContent = today.toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long"
  });

  const dateInputs = ["#studyDate"];
  dateInputs.forEach((selector) => {
    const input = $(selector);
    if (input) input.value = getDateString();
  });

  if (state.stats.date !== getDateString()) {
    state.stats = { date: getDateString(), minutes: 0 };
    saveData(STORAGE_KEYS.stats, state.stats);
  }
}

function initializeTabs() {
  $$(".tab-button").forEach((button) => {
    button.addEventListener("click", () => {
      $$(".tab-button").forEach((btn) => btn.classList.remove("active"));
      $$(".panel").forEach((panel) => panel.classList.remove("active"));
      button.classList.add("active");
      $(`#${button.dataset.tab}`).classList.add("active");
    });
  });
}

function initializeTimer() {
  ["#normalHours", "#normalMinutes", "#normalSeconds"].forEach((selector) => {
    $(selector).addEventListener("input", updateNormalTimerFromInputs);
  });

  $("#normalStartBtn").addEventListener("click", startNormalTimer);
  $("#normalPauseBtn").addEventListener("click", pauseNormalTimer);
  $("#normalResetBtn").addEventListener("click", resetNormalTimer);

  ["#focusMinutes", "#shortBreakMinutes", "#longBreakMinutes"].forEach((selector) => {
    $(selector).addEventListener("input", () => {
      if (!pomodoro.running) resetPomodoro(false);
    });
  });

  $("#pomodoroStartBtn").addEventListener("click", startPomodoro);
  $("#pomodoroPauseBtn").addEventListener("click", pausePomodoro);
  $("#pomodoroResetBtn").addEventListener("click", () => resetPomodoro(true));
  $("#resetStatsBtn").addEventListener("click", () => {
    state.stats = { date: getDateString(), minutes: 0 };
    saveData(STORAGE_KEYS.stats, state.stats);
    renderStats();
    showToast("오늘 학습 기록을 초기화했어요.");
  });

  updateNormalTimerFromInputs();
  resetPomodoro(false);
}

function updateNormalTimerFromInputs() {
  if (normalTimer.running) return;
  const hours = Math.max(0, Number($("#normalHours").value) || 0);
  const minutes = Math.max(0, Number($("#normalMinutes").value) || 0);
  const seconds = Math.max(0, Number($("#normalSeconds").value) || 0);
  normalTimer.totalSeconds = hours * 3600 + minutes * 60 + seconds;
  normalTimer.remainingSeconds = normalTimer.totalSeconds;
  renderNormalTimer();
}

function startNormalTimer() {
  if (normalTimer.running) return;
  if (normalTimer.remainingSeconds <= 0) updateNormalTimerFromInputs();
  if (normalTimer.remainingSeconds <= 0) {
    showToast("타이머 시간을 먼저 입력하세요.");
    return;
  }
  normalTimer.running = true;
  normalTimer.intervalId = setInterval(() => {
    normalTimer.remainingSeconds -= 1;
    renderNormalTimer();
    if (normalTimer.remainingSeconds <= 0) {
      pauseNormalTimer();
      addStudyMinutes(Math.ceil(normalTimer.totalSeconds / 60));
      showToast("일반 타이머가 종료되었습니다! 🌊");
    }
  }, 1000);
}

function pauseNormalTimer() {
  normalTimer.running = false;
  clearInterval(normalTimer.intervalId);
}

function resetNormalTimer() {
  pauseNormalTimer();
  updateNormalTimerFromInputs();
}

function renderNormalTimer() {
  $("#normalTimerDisplay").textContent = formatTime(normalTimer.remainingSeconds, true);
}

function getPomodoroDurationSeconds(mode) {
  if (mode === "focus") return Math.max(1, Number($("#focusMinutes").value) || 25) * 60;
  if (mode === "shortBreak") return Math.max(1, Number($("#shortBreakMinutes").value) || 5) * 60;
  return Math.max(1, Number($("#longBreakMinutes").value) || 15) * 60;
}

function startPomodoro() {
  if (pomodoro.running) return;
  pomodoro.running = true;
  pomodoro.intervalId = setInterval(() => {
    pomodoro.remainingSeconds -= 1;
    renderPomodoro();
    if (pomodoro.remainingSeconds <= 0) finishPomodoroRound();
  }, 1000);
}

function pausePomodoro() {
  pomodoro.running = false;
  clearInterval(pomodoro.intervalId);
}

function resetPomodoro(showMessage) {
  pausePomodoro();
  pomodoro.mode = "focus";
  pomodoro.remainingSeconds = getPomodoroDurationSeconds("focus");
  renderPomodoro();
  if (showMessage) showToast("포모도르를 초기화했어요.");
}

function finishPomodoroRound() {
  pausePomodoro();

  if (pomodoro.mode === "focus") {
    pomodoro.completed += 1;
    addStudyMinutes(Math.max(1, Number($("#focusMinutes").value) || 25));
    pomodoro.mode = pomodoro.completed % 4 === 0 ? "longBreak" : "shortBreak";
    showToast(pomodoro.mode === "longBreak" ? "긴 휴식 시간입니다! 🏖️" : "짧은 휴식 시간입니다! 🍉");
  } else {
    pomodoro.mode = "focus";
    showToast("다시 집중 시간입니다! 🌊");
  }

  pomodoro.remainingSeconds = getPomodoroDurationSeconds(pomodoro.mode);
  renderPomodoro();
}

function renderPomodoro() {
  const modeText = {
    focus: "집중 시간",
    shortBreak: "짧은 휴식",
    longBreak: "긴 휴식"
  }[pomodoro.mode];

  $("#pomodoroMode").textContent = modeText;
  $("#pomodoroDisplay").textContent = formatTime(pomodoro.remainingSeconds, false);
  $("#pomodoroCount").textContent = pomodoro.completed;
}

function formatTime(totalSeconds, includeHours = false) {
  const safeSeconds = Math.max(0, totalSeconds);
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  const pad = (number) => String(number).padStart(2, "0");
  return includeHours ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

function addStudyMinutes(minutes) {
  if (state.stats.date !== getDateString()) {
    state.stats = { date: getDateString(), minutes: 0 };
  }
  state.stats.minutes += minutes;
  saveData(STORAGE_KEYS.stats, state.stats);
  renderStats();
}

function renderStats() {
  $("#todayStudyTime").textContent = `${state.stats.minutes}분`;
}

function initializeStudyNotes() {
  $("#studyForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const editId = $("#studyEditId").value;
    const note = {
      id: editId || createId(),
      subject: $("#studySubject").value.trim(),
      title: $("#studyTitle").value.trim(),
      date: $("#studyDate").value,
      tags: $("#studyTags").value.trim(),
      content: $("#studyContent").value.trim(),
      createdAt: new Date().toISOString()
    };

    if (editId) {
      state.studyNotes = state.studyNotes.map((item) => item.id === editId ? { ...item, ...note } : item);
      showToast("학습노트를 수정했어요.");
    } else {
      state.studyNotes.unshift(note);
      showToast("학습노트를 저장했어요.");
    }

    saveData(STORAGE_KEYS.studyNotes, state.studyNotes);
    clearStudyForm();
    renderStudyNotes();
  });

  $("#clearStudyFormBtn").addEventListener("click", clearStudyForm);
  $("#studySearch").addEventListener("input", renderStudyNotes);
  $("#studyFilter").addEventListener("change", renderStudyNotes);
}

function clearStudyForm() {
  $("#studyEditId").value = "";
  $("#studySubject").value = "";
  $("#studyTitle").value = "";
  $("#studyDate").value = getDateString();
  $("#studyTags").value = "";
  $("#studyContent").value = "";
}

function renderStudyNotes() {
  const search = $("#studySearch").value.toLowerCase();
  const filter = $("#studyFilter").value;
  const subjects = [...new Set(state.studyNotes.map((note) => note.subject).filter(Boolean))].sort();

  $("#studyFilter").innerHTML = `<option value="">전체 과목</option>${subjects.map((subject) => `<option ${subject === filter ? "selected" : ""}>${escapeHtml(subject)}</option>`).join("")}`;

  const notes = state.studyNotes.filter((note) => {
    const text = `${note.subject} ${note.title} ${note.tags} ${note.content}`.toLowerCase();
    return text.includes(search) && (!filter || note.subject === filter);
  });

  $("#studyList").innerHTML = notes.length ? notes.map((note) => `
    <article class="note-item">
      <div class="note-head">
        <div>
          <h3>${escapeHtml(note.title)}</h3>
          <div class="note-meta">
            <span>📘 ${escapeHtml(note.subject)}</span>
            <span>📅 ${escapeHtml(note.date)}</span>
            ${note.tags ? `<span>🏷️ ${escapeHtml(note.tags)}</span>` : ""}
          </div>
        </div>
        <div class="note-actions">
          <button class="small-btn" onclick="editStudyNote('${note.id}')">수정</button>
          <button class="small-btn" onclick="deleteStudyNote('${note.id}')">삭제</button>
        </div>
      </div>
      <p class="note-content">${escapeHtml(note.content)}</p>
    </article>
  `).join("") : `<div class="empty">저장된 학습노트가 없습니다.</div>`;
}

window.editStudyNote = function editStudyNote(id) {
  const note = state.studyNotes.find((item) => item.id === id);
  if (!note) return;
  $("#studyEditId").value = note.id;
  $("#studySubject").value = note.subject;
  $("#studyTitle").value = note.title;
  $("#studyDate").value = note.date;
  $("#studyTags").value = note.tags;
  $("#studyContent").value = note.content;
  showToast("수정할 내용을 불러왔어요.");
};

window.deleteStudyNote = function deleteStudyNote(id) {
  if (!confirm("이 학습노트를 삭제할까요?")) return;
  state.studyNotes = state.studyNotes.filter((note) => note.id !== id);
  saveData(STORAGE_KEYS.studyNotes, state.studyNotes);
  renderStudyNotes();
  showToast("학습노트를 삭제했어요.");
};

function initializeCodeNotes() {
  $("#codeForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const editId = $("#codeEditId").value;
    const note = {
      id: editId || createId(),
      title: $("#codeTitle").value.trim(),
      language: $("#codeLanguage").value,
      code: $("#codeContent").value,
      memo: $("#codeMemo").value.trim(),
      createdAt: new Date().toISOString()
    };

    if (editId) {
      state.codeNotes = state.codeNotes.map((item) => item.id === editId ? { ...item, ...note } : item);
      showToast("코드노트를 수정했어요.");
    } else {
      state.codeNotes.unshift(note);
      showToast("코드노트를 저장했어요.");
    }

    saveData(STORAGE_KEYS.codeNotes, state.codeNotes);
    clearCodeForm();
    renderCodeNotes();
  });

  $("#clearCodeFormBtn").addEventListener("click", clearCodeForm);
  $("#codeSearch").addEventListener("input", renderCodeNotes);
  $("#codeFilter").addEventListener("change", renderCodeNotes);
}

function clearCodeForm() {
  $("#codeEditId").value = "";
  $("#codeTitle").value = "";
  $("#codeLanguage").value = "HTML";
  $("#codeContent").value = "";
  $("#codeMemo").value = "";
}

function renderCodeNotes() {
  const search = $("#codeSearch").value.toLowerCase();
  const filter = $("#codeFilter").value;
  const notes = state.codeNotes.filter((note) => {
    const text = `${note.title} ${note.language} ${note.code} ${note.memo}`.toLowerCase();
    return text.includes(search) && (!filter || note.language === filter);
  });

  $("#codeList").innerHTML = notes.length ? notes.map((note) => `
    <article class="note-item">
      <div class="note-head">
        <div>
          <h3>${escapeHtml(note.title)}</h3>
          <div class="note-meta"><span>💻 ${escapeHtml(note.language)}</span></div>
        </div>
        <div class="note-actions">
          <button class="small-btn" onclick="copyCodeNote('${note.id}')">복사</button>
          <button class="small-btn" onclick="editCodeNote('${note.id}')">수정</button>
          <button class="small-btn" onclick="deleteCodeNote('${note.id}')">삭제</button>
        </div>
      </div>
      <pre class="code-block"><code>${escapeHtml(note.code)}</code></pre>
      ${note.memo ? `<p class="note-content">${escapeHtml(note.memo)}</p>` : ""}
    </article>
  `).join("") : `<div class="empty">저장된 코드노트가 없습니다.</div>`;
}

window.copyCodeNote = async function copyCodeNote(id) {
  const note = state.codeNotes.find((item) => item.id === id);
  if (!note) return;
  try {
    await navigator.clipboard.writeText(note.code);
    showToast("코드를 복사했어요.");
  } catch {
    showToast("복사에 실패했어요. 브라우저 권한을 확인하세요.");
  }
};

window.editCodeNote = function editCodeNote(id) {
  const note = state.codeNotes.find((item) => item.id === id);
  if (!note) return;
  $("#codeEditId").value = note.id;
  $("#codeTitle").value = note.title;
  $("#codeLanguage").value = note.language;
  $("#codeContent").value = note.code;
  $("#codeMemo").value = note.memo;
  showToast("수정할 코드를 불러왔어요.");
};

window.deleteCodeNote = function deleteCodeNote(id) {
  if (!confirm("이 코드노트를 삭제할까요?")) return;
  state.codeNotes = state.codeNotes.filter((note) => note.id !== id);
  saveData(STORAGE_KEYS.codeNotes, state.codeNotes);
  renderCodeNotes();
  showToast("코드노트를 삭제했어요.");
};

function initializeMarkdownNotes() {
  $("#markdownContent").addEventListener("input", renderMarkdownPreview);

  $("#markdownForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const editId = $("#markdownEditId").value;
    const note = {
      id: editId || createId(),
      title: $("#markdownTitle").value.trim(),
      content: $("#markdownContent").value,
      createdAt: new Date().toISOString()
    };

    if (editId) {
      state.markdownNotes = state.markdownNotes.map((item) => item.id === editId ? { ...item, ...note } : item);
      showToast("마크다운노트를 수정했어요.");
    } else {
      state.markdownNotes.unshift(note);
      showToast("마크다운노트를 저장했어요.");
    }

    saveData(STORAGE_KEYS.markdownNotes, state.markdownNotes);
    clearMarkdownForm();
    renderMarkdownNotes();
  });

  $("#clearMarkdownFormBtn").addEventListener("click", clearMarkdownForm);
  $("#markdownSearch").addEventListener("input", renderMarkdownNotes);
  renderMarkdownPreview();
}

function clearMarkdownForm() {
  $("#markdownEditId").value = "";
  $("#markdownTitle").value = "";
  $("#markdownContent").value = "";
  renderMarkdownPreview();
}

function markdownToHtml(markdown) {
  const escaped = escapeHtml(markdown);
  const lines = escaped.split("\n");
  let html = "";
  let inList = false;
  let inCode = false;
  let codeBuffer = [];

  lines.forEach((line) => {
    if (line.trim().startsWith("```")) {
      if (!inCode) {
        inCode = true;
        codeBuffer = [];
      } else {
        html += `<pre><code>${codeBuffer.join("\n")}</code></pre>`;
        inCode = false;
      }
      return;
    }

    if (inCode) {
      codeBuffer.push(line);
      return;
    }

    const formatted = line
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");

    if (formatted.startsWith("### ")) {
      if (inList) { html += "</ul>"; inList = false; }
      html += `<h3>${formatted.slice(4)}</h3>`;
    } else if (formatted.startsWith("## ")) {
      if (inList) { html += "</ul>"; inList = false; }
      html += `<h2>${formatted.slice(3)}</h2>`;
    } else if (formatted.startsWith("# ")) {
      if (inList) { html += "</ul>"; inList = false; }
      html += `<h1>${formatted.slice(2)}</h1>`;
    } else if (formatted.startsWith("- ")) {
      if (!inList) { html += "<ul>"; inList = true; }
      html += `<li>${formatted.slice(2)}</li>`;
    } else if (formatted.trim() === "") {
      if (inList) { html += "</ul>"; inList = false; }
      html += "<br>";
    } else {
      if (inList) { html += "</ul>"; inList = false; }
      html += `<p>${formatted}</p>`;
    }
  });

  if (inCode) html += `<pre><code>${codeBuffer.join("\n")}</code></pre>`;
  if (inList) html += "</ul>";
  return html;
}

function renderMarkdownPreview() {
  const content = $("#markdownContent").value;
  $("#markdownPreview").innerHTML = content ? markdownToHtml(content) : `<p class="hint">마크다운을 입력하면 여기에 미리보기가 나타납니다.</p>`;
}

function renderMarkdownNotes() {
  const search = $("#markdownSearch").value.toLowerCase();
  const notes = state.markdownNotes.filter((note) => `${note.title} ${note.content}`.toLowerCase().includes(search));

  $("#markdownList").innerHTML = notes.length ? notes.map((note) => `
    <article class="note-item">
      <div class="note-head">
        <div>
          <h3>${escapeHtml(note.title)}</h3>
          <div class="note-meta"><span>📝 마크다운</span></div>
        </div>
        <div class="note-actions">
          <button class="small-btn" onclick="editMarkdownNote('${note.id}')">수정</button>
          <button class="small-btn" onclick="deleteMarkdownNote('${note.id}')">삭제</button>
        </div>
      </div>
      <div class="markdown-preview">${markdownToHtml(note.content)}</div>
    </article>
  `).join("") : `<div class="empty">저장된 마크다운노트가 없습니다.</div>`;
}

window.editMarkdownNote = function editMarkdownNote(id) {
  const note = state.markdownNotes.find((item) => item.id === id);
  if (!note) return;
  $("#markdownEditId").value = note.id;
  $("#markdownTitle").value = note.title;
  $("#markdownContent").value = note.content;
  renderMarkdownPreview();
  showToast("수정할 마크다운을 불러왔어요.");
};

window.deleteMarkdownNote = function deleteMarkdownNote(id) {
  if (!confirm("이 마크다운노트를 삭제할까요?")) return;
  state.markdownNotes = state.markdownNotes.filter((note) => note.id !== id);
  saveData(STORAGE_KEYS.markdownNotes, state.markdownNotes);
  renderMarkdownNotes();
  showToast("마크다운노트를 삭제했어요.");
};

function initializeGallery() {
  $("#galleryForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const files = Array.from($("#imageInput").files);
    if (!files.length) {
      showToast("이미지를 선택하세요.");
      return;
    }

    const title = $("#imageTitle").value.trim() || "이미지 자료";
    const description = $("#imageDescription").value.trim();

    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;
      const dataUrl = await resizeImage(file, 900, 0.82);
      state.galleryImages.unshift({
        id: createId(),
        title,
        description,
        dataUrl,
        createdAt: new Date().toISOString()
      });
    }

    try {
      saveData(STORAGE_KEYS.galleryImages, state.galleryImages);
      $("#galleryForm").reset();
      renderGallery();
      showToast("이미지를 갤러리에 추가했어요.");
    } catch {
      showToast("저장 공간이 부족합니다. 이미지를 줄이거나 일부 삭제하세요.");
    }
  });

  $("#gallerySearch").addEventListener("input", renderGallery);
  $("#clearGalleryBtn").addEventListener("click", () => {
    if (!confirm("갤러리 이미지를 모두 삭제할까요?")) return;
    state.galleryImages = [];
    saveData(STORAGE_KEYS.galleryImages, state.galleryImages);
    renderGallery();
    showToast("갤러리를 비웠어요.");
  });
}

function resizeImage(file, maxSize, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement("canvas");
        const ratio = Math.min(maxSize / image.width, maxSize / image.height, 1);
        canvas.width = Math.round(image.width * ratio);
        canvas.height = Math.round(image.height * ratio);
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      image.onerror = reject;
      image.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function renderGallery() {
  const search = $("#gallerySearch").value.toLowerCase();
  const images = state.galleryImages.filter((image) => `${image.title} ${image.description}`.toLowerCase().includes(search));

  $("#galleryList").innerHTML = images.length ? images.map((image) => `
    <article class="gallery-item">
      <img src="${image.dataUrl}" alt="${escapeHtml(image.title)}" />
      <div class="gallery-body">
        <h3>${escapeHtml(image.title)}</h3>
        ${image.description ? `<p>${escapeHtml(image.description)}</p>` : ""}
        <button class="small-btn" onclick="deleteGalleryImage('${image.id}')">삭제</button>
      </div>
    </article>
  `).join("") : `<div class="empty">저장된 이미지가 없습니다.</div>`;
}

window.deleteGalleryImage = function deleteGalleryImage(id) {
  if (!confirm("이 이미지를 삭제할까요?")) return;
  state.galleryImages = state.galleryImages.filter((image) => image.id !== id);
  saveData(STORAGE_KEYS.galleryImages, state.galleryImages);
  renderGallery();
  showToast("이미지를 삭제했어요.");
};

function renderAll() {
  renderStats();
  renderNormalTimer();
  renderPomodoro();
  renderStudyNotes();
  renderCodeNotes();
  renderMarkdownNotes();
  renderGallery();
}
