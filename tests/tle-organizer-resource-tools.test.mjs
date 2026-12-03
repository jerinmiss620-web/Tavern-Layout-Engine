import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync('development/organizer/TLE.js', 'utf8');
const start = source.indexOf('  function parseOrganizerChatTimestamp(');
const end = source.indexOf('  async function quickBackgroundCatalog(', start);
assert.ok(start >= 0 && end > start, 'Organizer resource helper region must exist');
const helperSource = source.slice(start, end);
const sandbox = { HOST_WIN: { fetch: async () => { throw new Error('Unexpected fallback fetch'); } } };
vm.runInNewContext(
  helperSource + '\nthis.__tools = { parseOrganizerChatTimestamp, createOrganizerBackgroundTools, isCurrentOrganizerChat, createOrganizerChatFileTools };',
  sandbox,
);
const tools = sandbox.__tools;

function makeResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  };
}

const requestCalls = [];
const headers = { 'X-TLE-Test': 'organizer' };
const context = { getRequestHeaders: () => headers };
const getBackgroundPath = name => 'backgrounds/' + encodeURIComponent(name);
const lockedUrl = 'url("' + getBackgroundPath('chat image.png') + '")';
const backgroundTools = tools.createOrganizerBackgroundTools({
  context,
  fetcher: async (url, init) => {
    requestCalls.push({ url, init });
    if (url === '/api/backgrounds/all') {
      return makeResponse({ images: [
        { filename: 'global.png', isAnimated: false },
        { filename: 'chat image.png', isAnimated: true },
        { filename: 'other.png', isAnimated: false },
      ] });
    }
    return makeResponse('ok');
  },
});

const backgrounds = await backgroundTools.list('global.png', lockedUrl, getBackgroundPath);
assert.equal(backgrounds.length, 3);
assert.equal(backgrounds.find(item => item.value === 'global.png').disabled, true,
  'The globally selected background must be protected');
assert.equal(backgrounds.find(item => item.value === 'chat image.png').disabled, true,
  'The current chat-locked background must be protected');
assert.equal(backgrounds.find(item => item.value === 'chat image.png').statusLabel, '当前聊天使用');
assert.equal(backgrounds.find(item => item.value === 'other.png').disabled, false);
assert.equal(backgrounds.find(item => item.value === 'chat image.png').detail, '动画背景');
await assert.rejects(backgroundTools.remove('global.png', 'global.png'), /当前正在使用/);
await assert.rejects(backgroundTools.remove('chat image.png', 'global.png', lockedUrl, getBackgroundPath), /当前正在使用/);
await backgroundTools.remove('other.png', 'global.png', lockedUrl, getBackgroundPath);
assert.equal(requestCalls.at(-1).url, '/api/backgrounds/delete');
assert.deepEqual(JSON.parse(requestCalls.at(-1).init.body), { bg: 'other.png' });
assert.equal(requestCalls.at(-1).init.method, 'POST');
assert.equal(requestCalls.at(-1).init.headers, headers);

assert.equal(tools.parseOrganizerChatTimestamp(1700000000), 1700000000000);
assert.equal(tools.parseOrganizerChatTimestamp(1700000000000), 1700000000000);
assert.equal(tools.parseOrganizerChatTimestamp('2026-12-03T10:00:00.000Z'), Date.parse('2026-12-03T10:00:00.000Z'));
assert.equal(tools.isCurrentOrganizerChat(
  { avatar: 'hero.png', chatName: 'current-chat' }, 'hero.png', 'current-chat.jsonl',
), true);
assert.equal(tools.isCurrentOrganizerChat(
  { avatar: 'other.png', chatName: 'current-chat' }, 'hero.png', 'current-chat',
), false);

const chatCalls = [];
const chatEvents = [];
const chatTools = tools.createOrganizerChatFileTools({
  context,
  fetcher: async (url, init) => {
    chatCalls.push({ url, init });
    if (url === '/api/chats/search') {
      return makeResponse([
        { file_name: 'older-chat', file_size: '1 KB', message_count: 2, last_mes: 1000, preview_message: 'older' },
        { file_name: 'newer-chat.jsonl', file_size: '2 KB', message_count: 4, last_mes: 2000, preview_message: 'newer' },
      ]);
    }
    return makeResponse({ ok: true });
  },
});
const chats = await chatTools.listCharacterChats('hero.png');
assert.equal(chats.length, 2);
assert.equal(chats[0].chatName, 'newer-chat');
assert.equal(chats[0].fileName, 'newer-chat.jsonl');
assert.equal(chats[0].timestamp, 2000000);
assert.equal(chats[1].chatName, 'older-chat');
assert.deepEqual(JSON.parse(chatCalls[0].init.body), {
  query: '', avatar_url: 'hero.png', group_id: null,
});
await chatTools.deleteCharacterChat('hero.png', 'older-chat');
assert.equal(chatCalls.at(-1).url, '/api/chats/delete');
assert.deepEqual(JSON.parse(chatCalls.at(-1).init.body), {
  chatfile: 'older-chat.jsonl', avatar_url: 'hero.png',
});
await chatTools.updateCharacterChatPointer('hero.png', 'newer-chat');
assert.equal(chatCalls.at(-1).url, '/api/characters/merge-attributes');
assert.deepEqual(JSON.parse(chatCalls.at(-1).init.body), {
  avatar: 'hero.png', chat: 'newer-chat',
});
await chatTools.emitChatDeleted('older-chat', {
  eventSource: { emit: async (...args) => chatEvents.push(args) },
  event_types: { CHAT_DELETED: 'CHAT_DELETED' },
});
assert.deepEqual(chatEvents, [['CHAT_DELETED', 'older-chat']]);

console.log('Organizer resource tools: global/chat-locked background protection, native API payloads, current-chat guard and default-chat metadata helpers passed.');
