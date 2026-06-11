import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { characters, getCharacter } from './characters.js';
import { clearMessages, getMessages, readDb, saveMessages } from './storage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 3001);
const aiBaseUrl = process.env.AI_BASE_URL || 'https://openrouter.ai/api/v1';
const aiModel = process.env.AI_MODEL || 'deepseek/deepseek-v4-flash';
const apiKey =
  process.env.AI_API_KEY ||
  process.env.OPENROUTER_API_KEY ||
  process.env.DEEPSEEK_API_KEY ||
  process.env.OPENAI_API_KEY;

app.use(express.json({ limit: '1mb' }));

app.get('/api/characters', (req, res) => {
  const offset = Math.max(Number(req.query.offset || 0), 0);
  const limit = Math.min(Math.max(Number(req.query.limit || 40), 1), 80);
  res.json({
    items: characters.slice(offset, offset + limit),
    total: characters.length,
    offset,
    limit
  });
});

app.get('/api/characters/:roleId', (req, res) => {
  const character = getCharacter(req.params.roleId);
  if (!character) return res.status(404).json({ error: 'Character not found' });
  res.json(character);
});

app.get('/api/chats/history', async (_req, res, next) => {
  try {
    const db = await readDb();
    const items = Object.entries(db.chats)
      .map(([roleId, chat]) => {
        const character = getCharacter(roleId);
        const latest = chat.messages.at(-1);
        return character && latest
          ? {
              roleId,
              character,
              latest,
              updatedAt: chat.updatedAt
            }
          : null;
      })
      .filter(Boolean)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    res.json({ items });
  } catch (error) {
    next(error);
  }
});

app.get('/api/chats/:roleId', async (req, res, next) => {
  try {
    const character = getCharacter(req.params.roleId);
    if (!character) return res.status(404).json({ error: 'Character not found' });

    let messages = await getMessages(character.id);
    if (messages.length === 0) {
      messages = [
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: character.opening,
          createdAt: new Date().toISOString()
        }
      ];
      await saveMessages(character.id, messages);
    }

    res.json({ character, messages });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/chats/:roleId', async (req, res, next) => {
  try {
    await clearMessages(req.params.roleId);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.post('/api/chats/:roleId/messages', async (req, res, next) => {
  try {
    const character = getCharacter(req.params.roleId);
    const content = String(req.body?.content || '').trim();

    if (!character) return res.status(404).json({ error: 'Character not found' });
    if (!content) return res.status(400).json({ error: 'Message content is required' });
    if (!apiKey) return res.status(500).json({ error: 'AI_API_KEY or OPENROUTER_API_KEY is not configured' });

    let messages = await getMessages(character.id);
    if (messages.length === 0) {
      messages = [
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: character.opening,
          createdAt: new Date().toISOString()
        }
      ];
    }

    const userMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      createdAt: new Date().toISOString()
    };
    messages.push(userMessage);
    await saveMessages(character.id, messages);

    res.writeHead(200, {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    res.write(JSON.stringify({ type: 'user', message: userMessage }) + '\n');

    const aiMessages = [
      { role: 'system', content: character.systemPrompt },
      ...messages.map((message) => ({
        role: message.role,
        content: message.content
      }))
    ];

    let answer = '';
    const response = await fetch(`${aiBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'http://localhost',
        'X-Title': 'AI Role Chat Demo'
      },
      body: JSON.stringify({
        model: aiModel,
        messages: aiMessages,
        stream: true
      })
    });

    if (!response.ok || !response.body) {
      const detail = await response.text();
      res.write(JSON.stringify({ type: 'error', message: detail || response.statusText }) + '\n');
      res.end();
      return;
    }

    for await (const text of parseOpenRouterStream(response.body)) {
      for (const char of Array.from(text)) {
        answer += char;
        res.write(JSON.stringify({ type: 'delta', content: char }) + '\n');
      }
    }

    const assistantMessage = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: answer,
      createdAt: new Date().toISOString()
    };
    messages.push(assistantMessage);
    await saveMessages(character.id, messages);

    res.write(JSON.stringify({ type: 'done', message: assistantMessage }) + '\n');
    res.end();
  } catch (error) {
    if (!res.headersSent) return next(error);
    res.write(JSON.stringify({ type: 'error', message: error.message }) + '\n');
    res.end();
  }
});

async function* parseOpenRouterStream(body) {
  const decoder = new TextDecoder();
  let buffer = '';

  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;

      const data = trimmed.slice(5).trim();
      if (data === '[DONE]') return;

      try {
        const parsed = JSON.parse(data);
        const content = parsed.choices?.[0]?.delta?.content;
        if (content) yield content;
      } catch {
        continue;
      }
    }
  }
}

app.use(express.static(path.join(__dirname, '..', 'dist')));
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'dist', 'index.html'));
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: error.message || 'Internal server error' });
});

app.listen(port, () => {
  console.log(`API server listening on http://127.0.0.1:${port}`);
});
