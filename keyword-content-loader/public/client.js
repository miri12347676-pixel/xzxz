const API_BASE = 'http://localhost:3000/api';
const STORAGE_KEY = 'downloaded_contents';

let savedContents = [];

function init() {
    loadSavedContents();
    setupEventListeners();
    displaySavedContents();
    updateOnlineStatus();
    
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
}

function updateOnlineStatus() {
    const indicator = document.getElementById('statusIndicator');
    if (navigator.onLine) {
        indicator.className = 'status-indicator';
        indicator.title = 'Онлайн';
    } else {
        indicator.className = 'status-indicator offline';
        indicator.title = 'Оффлайн - просмотр сохраненного контента';
        showTemporaryMessage('Вы оффлайн, доступен только сохраненный контент', 'error');
    }
}

function loadSavedContents() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        savedContents = JSON.parse(stored);
        console.log(`Загружено ${savedContents.length} сохраненных элементов`);
    } else {
        savedContents = [];
    }
}

function saveContent(contentData) {
    const existingIndex = savedContents.findIndex(item => item.url === contentData.url);
    if (existingIndex !== -1) {
        savedContents[existingIndex] = contentData;
        showTemporaryMessage('Контент обновлен!', 'success');
    } else {
        savedContents.push(contentData);
        showTemporaryMessage('Новый контент сохранен! 🎉', 'success');
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedContents));
    displaySavedContents();
}

function displaySavedContents() {
    const savedListDiv = document.getElementById('savedList');
    const savedSection = document.getElementById('savedContentSection');
    
    if (savedContents.length === 0) {
        savedSection.style.display = 'none';
        return;
    }
    
    savedSection.style.display = 'block';
    savedListDiv.innerHTML = '';
    
    savedContents.forEach((content, index) => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'saved-item';
        const fileType = content.isImage ? '🖼️' : '📄';
        const fileName = content.url.split('/').pop().substring(0, 40);
        itemDiv.innerHTML = `
            <div style="flex:1">
                <strong>${fileType} ${fileName}</strong><br>
                <small>Размер: ${formatBytes(content.size)}</small><br>
                <small>Дата: ${new Date(content.timestamp).toLocaleString()}</small>
            </div>
            <button onclick="viewContent(${index})">👁️ Просмотр</button>
            <button onclick="deleteContent(${index})" style="background:#6a2a2a;">🗑️ Удалить</button>
        `;
        savedListDiv.appendChild(itemDiv);
    });
}

function displayContent(contentData) {
    const contentViewer = document.getElementById('contentViewer');
    const contentDisplay = document.getElementById('contentDisplay');
    
    if (contentData.isImage) {
        // Отображаем изображение
        contentDisplay.innerHTML = `
            <h3>Фото</h3>
            <div style="text-align: center;">
                <img src="${contentData.content}" alt="Загруженное фото" 
                     style="max-width: 100%; max-height: 500px; border-radius: 10px; box-shadow: 0 5px 20px rgba(0,0,0,0.3);">
                <p style="margin-top: 15px; color: #888;">
                    <small>Источник: ${escapeHtml(contentData.url)}</small><br>
                    <small>Размер: ${formatBytes(contentData.size)}</small><br>
                    <small>Тип: ${contentData.contentType || 'Изображение'}</small>
                </p>
            </div>
        `;
    } else {
        let previewContent = contentData.content;
        if (previewContent.length > 5000) {
            previewContent = previewContent.substring(0, 5000) + '\n\n... (контент обрезан, полная версия сохранена)';
        }
        contentDisplay.innerHTML = `
            <h3> Контент из: ${escapeHtml(contentData.url)}</h3>
            <pre>${escapeHtml(previewContent)}</pre>
            ${contentData.content.length > 5000 ? '<p style="color:#888; margin-top:10px;"><small> Показана только часть контента (первые 5000 символов)</small></p>' : ''}
        `;
    }
    
    contentViewer.style.display = 'block';
    contentViewer.scrollIntoView({ behavior: 'smooth' });
}

function closeViewer() {
    document.getElementById('contentViewer').style.display = 'none';
}

window.viewContent = function(index) {
    const content = savedContents[index];
    if (content) {
        displayContent(content);
    } else {
        showTemporaryMessage('Контент не найден', 'error');
    }
};

window.deleteContent = function(index) {
    if (confirm('Удалить сохраненный контент?')) {
        const content = savedContents[index];
        savedContents.splice(index, 1);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(savedContents));
        displaySavedContents();
        
        if (document.getElementById('contentViewer').style.display === 'block') {
            closeViewer();
        }
        showTemporaryMessage(`"${content.url.split('/').pop()}" удален`, 'success');
    }
};

function setupEventListeners() {
    document.getElementById('searchBtn').addEventListener('click', searchKeyword);
    document.getElementById('keywordInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') searchKeyword();
    });
}

async function searchKeyword() {
    const keyword = document.getElementById('keywordInput').value.trim();
    const urlsListDiv = document.getElementById('urlsList');
    const searchErrorDiv = document.getElementById('searchError');
    
    if (!keyword) {
        searchErrorDiv.textContent = 'Пожалуйста, введите ключевое слово';
        return;
    }
    
    searchErrorDiv.textContent = '';
    urlsListDiv.innerHTML = '<div class="loading"> Загрузка списка URL...</div>';
    
    try {
        const response = await fetch(`${API_BASE}/get-urls`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ keyword })
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Ошибка загрузки URL');
        }
        
        const data = await response.json();
        displayUrls(data.urls);
        
    } catch (error) {
        urlsListDiv.innerHTML = '';
        searchErrorDiv.textContent = ` Ошибка: ${error.message}`;
        console.error('Search error:', error);
    }
}

function displayUrls(urls) {
    const urlsListDiv = document.getElementById('urlsList');
    
    if (!urls || urls.length === 0) {
        urlsListDiv.innerHTML = '<div> URL не найдены для этого ключевого слова</div>';
        return;
    }
    
    urlsListDiv.innerHTML = '';
    urls.forEach((url, index) => {
        const urlDiv = document.createElement('div');
        urlDiv.className = 'url-item';
        const isImageUrl = url.includes('cat') || url.includes('dog') || url.includes('jpg') || url.includes('png');
        const icon = isImageUrl ? '📸' : '📄';
        urlDiv.innerHTML = `
            <div style="flex:1; word-break:break-all">
                <strong>${icon} ${url.split('/').pop().substring(0, 50)}</strong><br>
                <small style="color:#888;">${url.substring(0, 80)}${url.length > 80 ? '...' : ''}</small>
            </div>
            <button onclick="downloadContent('${escapeHtml(url)}')">⬇ Скачать</button>
        `;
        urlsListDiv.appendChild(urlDiv);
    });
}

// Скачивание контента
window.downloadContent = async function(url) {
    const statusDiv = document.getElementById('downloadStatus');
    const progressBar = document.getElementById('progressBar');
    const sizeInfo = document.getElementById('sizeInfo');
    const downloadError = document.getElementById('downloadError');
    
    statusDiv.style.display = 'block';
    progressBar.style.width = '0%';
    progressBar.textContent = '0%';
    sizeInfo.textContent = ' Подготовка к загрузке...';
    downloadError.textContent = '';
    
    try {
        const xhr = new XMLHttpRequest();
        
        xhr.open('POST', `${API_BASE}/download`);
        xhr.setRequestHeader('Content-Type', 'application/json');
        
        xhr.onprogress = (event) => {
            if (event.lengthComputable) {
                const percentComplete = (event.loaded / event.total) * 100;
                progressBar.style.width = `${percentComplete}%`;
                progressBar.textContent = `${percentComplete.toFixed(2)}%`;
                sizeInfo.textContent = ` Загружено: ${formatBytes(event.loaded)} из ${formatBytes(event.total)}`;
            } else {
                sizeInfo.textContent = ` Загружено: ${formatBytes(event.loaded)} (размер неизвестен)`;
            }
        };
        
        xhr.onload = function() {
            if (xhr.status === 200) {
                try {
                    const response = JSON.parse(xhr.responseText);
                    if (response.success) {
                        sizeInfo.textContent = ` Загружено: ${formatBytes(response.size)}`;
                        progressBar.style.width = '100%';
                        progressBar.textContent = '100%';
                        
                        saveContent({
                            url: response.url,
                            content: response.content,
                            size: response.size,
                            isImage: response.isImage || false,
                            contentType: response.contentType || (response.isImage ? 'image/jpeg' : 'text/plain'),
                            timestamp: Date.now()
                        });
                        
                        displayContent({
                            url: response.url,
                            content: response.content,
                            size: response.size,
                            isImage: response.isImage || false,
                            contentType: response.contentType
                        });
                        
                        setTimeout(() => {
                            statusDiv.style.display = 'none';
                        }, 2000);
                    }
                } catch (e) {
                    console.error('Parse error:', e);
                    downloadError.textContent = ' Ошибка обработки ответа сервера';
                }
            } else {
                try {
                    const error = JSON.parse(xhr.responseText);
                    throw new Error(error.error || 'Ошибка загрузки');
                } catch (e) {
                    throw new Error(`HTTP ${xhr.status}: ${xhr.statusText}`);
                }
            }
        };
        
        xhr.onerror = function() {
            throw new Error(' Сетевая ошибка при загрузке. Проверьте подключение к интернету');
        };
        
        xhr.ontimeout = function() {
            throw new Error(' Таймаут загрузки. Сервер не отвечает');
        };
        
        xhr.timeout = 30000;
        xhr.send(JSON.stringify({ url }));
        
    } catch (error) {
        downloadError.textContent = ` ${error.message}`;
        console.error('Download error:', error);
        setTimeout(() => {
            statusDiv.style.display = 'none';
        }, 4000);
    }
};

window.quickSearch = function(keyword) {
    document.getElementById('keywordInput').value = keyword;
    searchKeyword();
};

window.quickRandomCat = async function() {
    if (!navigator.onLine) {
        showTemporaryMessage(' Нет подключения к интернету для загрузки случайного котика', 'error');
        return;
    }
    
    try {
        showTemporaryMessage(' Ищем случайного котика...', 'success');
        const response = await fetch(`${API_BASE}/random-cat`);
        if (!response.ok) throw new Error('Не удалось получить котика');
        const data = await response.json();
        if (data.url) {
            document.getElementById('keywordInput').value = ' Случайный котик';
            downloadContent(data.url);
        } else {
            throw new Error('URL не найден');
        }
    } catch (error) {
        showTemporaryMessage(` Ошибка: ${error.message}`, 'error');
        console.error('Random cat error:', error);
    }
};

// Случайная собачка
window.quickRandomDog = async function() {
    if (!navigator.onLine) {
        showTemporaryMessage(' Нет подключения к интернету для загрузки случайной собачки', 'error');
        return;
    }
    
    try {
        showTemporaryMessage(' Ищем случайную собачку...', 'success');
        const response = await fetch(`${API_BASE}/random-dog`);
        if (!response.ok) throw new Error('Не удалось получить собачку');
        const data = await response.json();
        if (data.url) {
            document.getElementById('keywordInput').value = ' Случайная собачка';
            downloadContent(data.url);
        } else {
            throw new Error('URL не найден');
        }
    } catch (error) {
        showTemporaryMessage(` Ошибка: ${error.message}`, 'error');
        console.error('Random dog error:', error);
    }
};

function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showTemporaryMessage(message, type) {
    const messageDiv = document.createElement('div');
    messageDiv.className = type === 'error' ? 'error-message' : 'success-message';
    messageDiv.textContent = message;
    messageDiv.style.position = 'fixed';
    messageDiv.style.bottom = '20px';
    messageDiv.style.right = '20px';
    messageDiv.style.zIndex = '1000';
    messageDiv.style.maxWidth = '300px';
    messageDiv.style.animation = 'slideIn 0.3s ease-out';
    document.body.appendChild(messageDiv);
    
    setTimeout(() => {
        messageDiv.style.animation = 'slideOut 0.3s ease-in';
        setTimeout(() => messageDiv.remove(), 300);
    }, 3000);
}

const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
    
    .loading {
        text-align: center;
        padding: 20px;
        color: #888;
    }
`;
document.head.appendChild(style);

init();