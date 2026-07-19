const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const axios = require('axios');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static(path.join(__dirname, 'public')));

const keywordsDb = {
    "новости": ["https://yandex.ru", "https://ura.news/"],
    "коты": ["https://http.cat", "https://placekitten.com"],
    "javascript": ["https://developer.mozilla.org/ru/docs/Web/JavaScript", "https://learn.javascript.ru/manuals-specifications"],
    "видеоигры": ["https://www.old-games.ru/","http://old-dos.ru/"]
};

wss.on('connection', (ws) => {
    console.log('Клиент подключился');

    ws.on('message', async (message) => {
        try {
            const data = JSON.parse(message);

            if (data.type === 'GET_URLS') {
                const keyword = data.payload.trim().toLowerCase();
                const urls = keywordsDb[keyword] || [];
                ws.send(JSON.stringify({ type: 'URLS_LIST', payload: { keyword, urls } }));
            }

            if (data.type === 'DOWNLOAD_URL') {
                const url = data.payload;
                
                try {
                    const response = await axios({
                        method: 'get',
                        url: url,
                        responseType: 'stream',
                        timeout: 10000
                    });

                    const totalLength = parseInt(response.headers['content-length'], 10) || 0;
                    let downloadedLength = 0;
                    let chunks = [];

                    response.data.on('data', (chunk) => {
                        downloadedLength += chunk.length;
                        chunks.push(chunk);

                        const progress = totalLength ? Math.round((downloadedLength / totalLength) * 100) : 0;

                        ws.send(JSON.stringify({
                            type: 'DOWNLOAD_PROGRESS',
                            payload: { url, total: totalLength, downloaded: downloadedLength, progress }
                        }));
                    });

                    response.data.on('end', () => {
                        const buffer = Buffer.concat(chunks);
                        const content = buffer.toString('utf-8'); 

                        ws.send(JSON.stringify({
                            type: 'DOWNLOAD_COMPLETE',
                            payload: { url, content, total: downloadedLength }
                        }));
                    });

                } catch (fetchError) {
                    ws.send(JSON.stringify({
                        type: 'ERROR',
                        payload: `Не удалось скачать URL: ${fetchError.message}`
                    }));
                }
            }

        } catch (err) {
            ws.send(JSON.stringify({ type: 'ERROR', payload: 'Ошибка обработки запроса сервером.' }));
        }
    });

    ws.on('close', () => console.log('Клиент отключился'));
});

const PORT = process.env.PORT || 8080;
server.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
});
