const wsProtocol = window.location.protocol === 'https:' ? 'wss://' : 'ws://';
const socket = new WebSocket(`${wsProtocol}${window.location.host}`);

const statusEl = document.getElementById('connection-status');
const errorBox = document.getElementById('error-box');
const keywordInput = document.getElementById('keyword-input');
const searchBtn = document.getElementById('search-btn');
const urlsList = document.getElementById('urls-list');
const offlineList = document.getElementById('offline-list');
const contentViewer = document.getElementById('content-viewer');

const progressContainer = document.getElementById('progress-container');
const progressBytes = document.getElementById('progress-bytes');
const progressPercent = document.getElementById('progress-percent');
const progressBar = document.getElementById('progress-bar');

socket.onopen = () => {
    statusEl.textContent = 'Соединение установлено (Онлайн)';
    statusEl.className = 'status-online';
};

socket.onclose = () => {
    statusEl.textContent = 'Соединение разорвано (Оффлайн режим)';
    statusEl.className = 'status-offline';
};

socket.onerror = () => showError('Произошла ошибка WebSocket-соединения.');

socket.onmessage = (event) => {
    const data = JSON.parse(event.data);

    switch(data.type) {
        case 'URLS_LIST':
            renderUrls(data.payload.urls);
            break;
        case 'DOWNLOAD_PROGRESS':
            showProgress(data.payload);
            break;
        case 'DOWNLOAD_COMPLETE':
            saveToLocalStorage(data.payload.url, data.payload.content);
            hideProgress();
            break;
        case 'ERROR':
            showError(data.payload);
            hideProgress();
            break;
    }
};

searchBtn.addEventListener('click', () => {
    const keyword = keywordInput.value;
    if (!keyword) return showError('Введите ключевое слово!');
    hideError();
    
    if (socket.readyState !== WebSocket.OPEN) {
        return showError('Действие невозможно. Сервер недоступен, вы в оффлайне.');
    }
    
    socket.send(JSON.stringify({ type: 'GET_URLS', payload: keyword }));
});

function renderUrls(urls) {
    urlsList.innerHTML = urls.length === 0 ? '<li class="text-gray-400">Ничего не найдено</li>' : '';
    urls.forEach(url => {
        const li = document.createElement('li');
        li.className = 'flex justify-between items-center p-2 bg-gray-50 border rounded';
        li.innerHTML = `
            <span class="truncate mr-2 max-w-[250px]">${url}</span>
            <button onclick="downloadUrl('${url}')" class="bg-green-600 text-white text-xs px-2 py-1 rounded hover:bg-green-700">Скачать</button>
        `;
        urlsList.appendChild(li);
    });
}

window.downloadUrl = (url) => {
    hideError();
    progressContainer.classList.remove('hidden');
    socket.send(JSON.stringify({ type: 'DOWNLOAD_URL', payload: url }));
};

function showProgress({ downloaded, total, progress }) {
    progressBytes.textContent = `${(downloaded / 1024).toFixed(1)} KB / ${(total / 1024).toFixed(1)} KB`;
    progressPercent.textContent = `${progress}%`;
    progressBar.style.width = `${progress}%`;
}

function hideProgress() {
    progressContainer.classList.add('hidden');
    progressBar.style.width = '0%';
}

function saveToLocalStorage(url, content) {
    try {
        localStorage.setItem(`cache_${url}`, JSON.stringify({ url, content, time: new Date().toLocaleString() }));
        renderOfflineList();
    } catch (e) {
        showError('Ошибка записи в LocalStorage: возможно превышен лимит объема памяти кэша.');
    }
}

function renderOfflineList() {
    offlineList.innerHTML = '';
    let count = 0;
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key.startsWith('cache_')) {
            count++;
            const item = JSON.parse(localStorage.getItem(key));
            const li = document.createElement('li');
            li.className = 'offline-item';
            li.onclick = () => viewContent(key);
            li.innerHTML = `
                <span class="truncate font-medium text-blue-900">${item.url}</span>
                <span class="time-badge">${item.time.split(',')[0]}</span>
            `;
            offlineList.appendChild(li);
        }
    }
    if (count === 0) offlineList.innerHTML = '<li class="empty-text">Нет сохраненного контента</li>';
}

window.viewContent = (storageKey) => {
    const item = JSON.parse(localStorage.getItem(storageKey));
    if (item) {
        contentViewer.textContent = item.content;
    }
};

function showError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.remove('hidden');
}
function hideError() {
    errorBox.classList.add('hidden');
}

renderOfflineList();