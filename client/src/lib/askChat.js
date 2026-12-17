export function mapStoredMessages(messages = []) {
  return messages
    .filter(
      (message) =>
        message &&
        (message.role === 'user' || message.role === 'assistant') &&
        typeof message.content === 'string',
    )
    .map((message, index) => ({
      id: `${message.createdAt || 'msg'}-${index}`,
      role: message.role,
      content: message.content,
      citations: Array.isArray(message.citations) ? message.citations : [],
      streaming: false,
    }));
}

export function getChatListFromCache(cacheValue) {
  if (Array.isArray(cacheValue)) return cacheValue;
  if (Array.isArray(cacheValue?.data)) return cacheValue.data;
  if (Array.isArray(cacheValue?.data?.data)) return cacheValue.data.data;
  return [];
}

export function setChatListOnCache(previousValue, chats) {
  if (Array.isArray(previousValue)) return chats;
  if (previousValue && typeof previousValue === 'object') {
    if (Array.isArray(previousValue.data)) {
      return { ...previousValue, data: chats };
    }
    if (previousValue.data && typeof previousValue.data === 'object') {
      return {
        ...previousValue,
        data: { ...previousValue.data, data: chats },
      };
    }
    return { ...previousValue, data: chats };
  }
  return { success: true, data: chats };
}

export function buildChatSnapshot(messages = []) {
  return messages
    .filter(
      (message) =>
        message &&
        (message.role === 'user' || message.role === 'assistant') &&
        typeof message.content === 'string',
    )
    .slice(-50)
    .map((message) => ({
      role: message.role,
      content: message.content,
      citations: Array.isArray(message.citations) ? message.citations : [],
      createdAt: message.createdAt || null,
    }));
}

export function readStoredJson(storageKey) {
  if (!storageKey || typeof window === 'undefined') return null;

  try {
    const raw = window.localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function parseSSEPart(part) {
  if (!part.trim()) return null;

  let eventType = 'message';
  let dataString = '';

  for (const line of part.split('\n')) {
    if (line.startsWith('event: ')) {
      eventType = line.slice(7).trim();
    } else if (line.startsWith('data: ')) {
      dataString += line.slice(6);
    }
  }

  if (!dataString) return null;

  try {
    return { type: eventType, data: JSON.parse(dataString) };
  } catch {
    return null;
  }
}

export async function consumeChatStream(response, handlers) {
  const reader = response.body
    .pipeThrough(new TextDecoderStream())
    .getReader();

  let buffer = '';

  while (true) {
    const { done, value: chunk } = await reader.read();
    if (done) break;

    buffer += chunk;
    const parts = buffer.split('\n\n');
    buffer = parts.pop() || '';

    for (const part of parts) {
      const event = parseSSEPart(part);
      if (!event) continue;

      if (event.type === 'delta') {
        if (typeof event.data.text === 'string' && event.data.text) {
          handlers.onDelta(event.data.text);
        }
      } else if (event.type === 'citations') {
        handlers.onCitations(event.data.citations);
      } else if (event.type === 'done') {
        handlers.onDone(event.data);
      } else if (event.type === 'error') {
        handlers.onError(event.data.error);
      }
    }
  }
}
