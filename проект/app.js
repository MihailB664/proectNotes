const API_URL = 'https://jsonplaceholder.typicode.com/posts';
const ADVICE_API_URL = 'https://api.adviceslip.com/advice';
const TRANSLATE_API_URL = 'https://api.mymemory.translated.net/get';
const STORAGE_KEY = 'bityukov_notes_app_v2';

let notes = [];
let currentCategory = 'all';

const noteForm = document.getElementById('note-form');
const titleInput = document.getElementById('note-title');
const bodyInput = document.getElementById('note-body');
const categorySelect = document.getElementById('note-category');
const composerFooter = document.getElementById('composer-footer');
const closeComposerBtn = document.getElementById('close-composer');
const searchInput = document.getElementById('search-input');
const adviceBtn = document.getElementById('advice-btn');
const notesGrid = document.getElementById('notes-grid');
const statusBar = document.getElementById('status-bar');
const menuToggle = document.getElementById('menu-toggle');
const sidebar = document.getElementById('sidebar');
const navItems = document.querySelectorAll('.nav-item');

function setStatus(text) {
    statusBar.textContent = text;
}

function saveToLocalStorage() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

// Раскрытие и сворачивание поля «Заметка...» как в Google Keep
function openComposer() {
    titleInput.classList.remove('hidden');
    composerFooter.classList.remove('hidden');
    bodyInput.rows = 3;
}

function closeComposer() {
    titleInput.classList.add('hidden');
    composerFooter.classList.add('hidden');
    bodyInput.rows = 1;
    noteForm.reset();
}

bodyInput.addEventListener('focus', openComposer);
closeComposerBtn.addEventListener('click', closeComposer);

// Сворачивание бокового меню по кнопке-бургеру
menuToggle.addEventListener('click', () => {
    sidebar.classList.toggle('collapsed');
});

// Переключение категорий в левом меню
navItems.forEach(item => {
    item.addEventListener('click', () => {
        navItems.forEach(btn => btn.classList.remove('active'));
        item.classList.add('active');
        currentCategory = item.dataset.category;
        renderNotes();
    });
});

function initNotes() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
        notes = JSON.parse(saved);
        setStatus(`Заметок: ${notes.length}`);
    } else {
        notes = [
            {
                id: Date.now(),
                title: 'Добро пожаловать!',
                body: 'Нажмите на поле «Заметка...» сверху, чтобы создать запись, или нажмите «+» в правом верхнем углу для совета дня.',
                category: 'Учёба',
                date: new Date().toLocaleDateString('ru-RU')
            }
        ];
        saveToLocalStorage();
        setStatus('Готово');
    }
    renderNotes();
}

async function addNote(title, body, category) {
    setStatus('Сохранение...');
    try {
        await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, body, userId: 1 })
        });

        const newNote = {
            id: Date.now(),
            title: title || 'Без заголовка',
            body,
            category,
            date: new Date().toLocaleDateString('ru-RU')
        };

        notes.unshift(newNote);
        saveToLocalStorage();
        renderNotes();
        setStatus('Сохранено');
    } catch (error) {
        setStatus('Ошибка сети');
    }
}

async function deleteNote(id) {
    setStatus('Удаление...');
    try {
        await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
        notes = notes.filter(note => note.id !== id);
        saveToLocalStorage();
        renderNotes();
        setStatus('Удалено');
    } catch (error) {
        setStatus('Ошибка');
    }
}

async function editNote(id) {
    const note = notes.find(n => n.id === id);
    if (!note) return;

    const newTitle = prompt('Заголовок:', note.title);
    if (newTitle === null) return;

    const newBody = prompt('Текст заметки:', note.body);
    if (newBody === null || newBody.trim() === '') return;

    setStatus('Обновление...');
    try {
        await fetch(`${API_URL}/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: newTitle, body: newBody })
        });

        note.title = newTitle.trim() || 'Без заголовка';
        note.body = newBody.trim();
        saveToLocalStorage();
        renderNotes();
        setStatus('Обновлено');
    } catch (error) {
        setStatus('Ошибка');
    }
}

async function translateNote(id) {
    const note = notes.find(n => n.id === id);
    if (!note) return;

    const hasCyrillic = /[а-яА-ЯёЁ]/.test(note.body);
    const langPair = hasCyrillic ? 'ru|en' : 'en|ru';

    setStatus('Перевод...');

    try {
        const titleUrl = `${TRANSLATE_API_URL}?q=${encodeURIComponent(note.title)}&langpair=${langPair}`;
        const bodyUrl = `${TRANSLATE_API_URL}?q=${encodeURIComponent(note.body)}&langpair=${langPair}`;

        const [titleRes, bodyRes] = await Promise.all([
            fetch(titleUrl),
            fetch(bodyUrl)
        ]);

        const titleData = await titleRes.json();
        const bodyData = await bodyRes.json();

        note.title = titleData.responseData.translatedText;
        note.body = bodyData.responseData.translatedText;

        saveToLocalStorage();
        renderNotes();
        setStatus('Переведено');
    } catch (error) {
        setStatus('Ошибка перевода');
    }
}

async function fetchAdviceNote() {
    setStatus('Загрузка совета...');
    try {
        const res = await fetch(ADVICE_API_URL, { cache: 'no-cache' });
        const data = await res.json();
        await addNote('Advice of the Day', data.slip.advice, 'Идеи');
    } catch (error) {
        setStatus('Ошибка API');
    }
}

function renderNotes() {
    const query = searchInput.value.toLowerCase();

    const filtered = notes.filter(note => {
        const matchesText = note.title.toLowerCase().includes(query) ||
                            note.body.toLowerCase().includes(query);
        const matchesCat = currentCategory === 'all' || note.category === currentCategory;
        return matchesText && matchesCat;
    });

    notesGrid.innerHTML = '';

    if (filtered.length === 0) {
        notesGrid.innerHTML = '<p style="color:#b09e90;">Здесь пока пусто...</p>';
        return;
    }

    filtered.forEach(note => {
        const card = document.createElement('article');
        card.className = 'note-card';
        card.innerHTML = `
            <div>
                <h3>${escapeHtml(note.title)}</h3>
                <p>${escapeHtml(note.body)}</p>
            </div>
            <div class="note-bottom">
                <span class="badge">${escapeHtml(note.category)}</span>
                <div class="card-actions">
                    <button class="card-icon-btn" title="Перевести (RU ↔ EN)" onclick="translateNote(${note.id})">
                        <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M12.87 15.07l-2.54-2.51.03-.03A17.52 17.52 0 0 0 14.07 6H17V4h-7V2H8v2H1v2h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z"/></svg>
                    </button>
                    <button class="card-icon-btn" title="Изменить" onclick="editNote(${note.id})">
                        <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a.996.996 0 0 0 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
                    </button>
                    <button class="card-icon-btn delete" title="Удалить" onclick="deleteNote(${note.id})">
                        <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
                    </button>
                </div>
            </div>
        `;
        notesGrid.appendChild(card);
    });
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

noteForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!bodyInput.value.trim()) return;
    await addNote(titleInput.value.trim(), bodyInput.value.trim(), categorySelect.value);
    closeComposer();
});

searchInput.addEventListener('input', renderNotes);
adviceBtn.addEventListener('click', fetchAdviceNote);

initNotes();