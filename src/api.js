export async function getCharacters(offset = 0, limit = 40) {
  const response = await fetch(`/api/characters?offset=${offset}&limit=${limit}`);
  return readJson(response);
}

export async function getChat(roleId) {
  const response = await fetch(`/api/chats/${roleId}`);
  return readJson(response);
}

export async function getHistory() {
  const response = await fetch('/api/chats/history');
  return readJson(response);
}

export async function clearChat(roleId) {
  const response = await fetch(`/api/chats/${roleId}`, { method: 'DELETE' });
  if (!response.ok) throw new Error('清空聊天记录失败');
}

export async function streamMessage(roleId, content, onEvent) {
  const response = await fetch(`/api/chats/${roleId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content })
  });

  if (!response.ok) {
    const data = await readJson(response);
    throw new Error(data.error || '发送失败');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.trim()) continue;
      onEvent(JSON.parse(line));
    }
  }
}

async function readJson(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || response.statusText);
  return data;
}
