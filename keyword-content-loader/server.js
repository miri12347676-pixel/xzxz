const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

let keywordsData = {};
try {
  const data = fs.readFileSync(path.join(__dirname, 'data', 'keywords.json'), 'utf8');
  keywordsData = JSON.parse(data);
  console.log(' Загружено ключевых слов:', Object.keys(keywordsData).length);
} catch (err) {
  console.error('Ошибка загрузки keywords.json:', err);
  keywordsData = {};
}

app.post('/api/get-urls', (req, res) => {
  const { keyword } = req.body;
  
  if (!keyword) {
    return res.status(400).json({ error: 'Ключевое слово обязательно' });
  }
  
  const normalizedKeyword = keyword.toLowerCase();
  let urls = keywordsData[normalizedKeyword];
  
  if (!urls) {
    const partialMatches = Object.keys(keywordsData).filter(k => 
      k.includes(normalizedKeyword) || normalizedKeyword.includes(k)
    );
    if (partialMatches.length > 0) {
      urls = keywordsData[partialMatches[0]];
    }
  }
  
  if (!urls || urls.length === 0) {
    return res.status(404).json({ error: 'URL для данного ключевого слова не найдены. Попробуйте: cats, dogs, kittens, puppies, cat photos, dog photos' });
  }
  
  res.json({ keyword: normalizedKeyword, urls });
});

app.post('/api/download', (req, res) => {
  const { url } = req.body;
  
  if (!url) {
    return res.status(400).json({ error: 'URL обязателен' });
  }
  
  const protocol = url.startsWith('https') ? https : http;
  
  const request = protocol.get(url, (response) => {
    if (response.statusCode !== 200 && response.statusCode !== 201) {
      return res.status(response.statusCode).json({ 
        error: `Ошибка загрузки: статус ${response.statusCode}` 
      });
    }
    
    const contentType = response.headers['content-type'] || '';
    const isImage = contentType.startsWith('image/');
    const contentLength = response.headers['content-length'];
    const totalSize = contentLength ? parseInt(contentLength, 10) : null;
    let downloadedSize = 0;
    let chunks = [];
    
    res.setHeader('Content-Type', 'application/json');
    
    response.on('data', (chunk) => {
      downloadedSize += chunk.length;
      chunks.push(chunk);
      
      if (totalSize) {
        const progress = ((downloadedSize / totalSize) * 100).toFixed(2);
        if (Math.floor(progress) % 10 === 0) {
          console.log(`Прогресс ${url}: ${progress}%`);
        }
      }
    });
    
    response.on('end', () => {
      let content;
      if (isImage) {
        const buffer = Buffer.concat(chunks);
        content = `data:${contentType};base64,${buffer.toString('base64')}`;
      } else {
        content = Buffer.concat(chunks).toString('utf8');
      }
      
      res.json({
        url,
        content,
        size: downloadedSize,
        isImage: isImage,
        contentType: contentType,
        success: true
      });
    });
  });
  
  request.on('error', (err) => {
    console.error('Ошибка загрузки:', err);
    res.status(500).json({ error: `Ошибка загрузки: ${err.message}` });
  });
  
  request.setTimeout(30000, () => {
    request.destroy();
    res.status(408).json({ error: 'Таймаут загрузки. Попробуйте другой URL' });
  });
});

app.get('/api/random-cat', (req, res) => {
  const catUrls = keywordsData['cat photos'] || [];
  if (catUrls.length > 0) {
    const randomUrl = catUrls[Math.floor(Math.random() * catUrls.length)];
    res.json({ url: randomUrl });
  } else {
    res.status(404).json({ error: 'Нет доступных URL котиков' });
  }
});

app.get('/api/random-dog', (req, res) => {
  const dogUrls = keywordsData['dog photos'] || [];
  if (dogUrls.length > 0) {
    const randomUrl = dogUrls[Math.floor(Math.random() * dogUrls.length)];
    res.json({ url: randomUrl });
  } else {
    res.status(404).json({ error: 'Нет доступных URL собачек' });
  }
});

app.listen(PORT, () => {
  console.log(` Сервер запущен на http://localhost:${PORT}`);
  console.log(` Доступные ключевые слова: ${Object.keys(keywordsData).join(', ')}`);
  console.log(` Введи "cats", "dogs", "kittens", "puppies", "cat photos" или "dog photos" для милых фото!`);
});