<template>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-mark">AI</div>
        <div>
          <strong>角色宇宙</strong>
          <span>与 220+ AI 角色对话</span>
        </div>
      </div>

      <nav class="side-nav">
        <button :class="{ active: view === 'home' }" type="button" @click="goHome">
          <span>✦</span>
          角色广场
        </button>
        <button :class="{ active: view === 'history' }" type="button" @click="goHistory">
          <span>•</span>
          聊天历史
        </button>
      </nav>

      <div class="tip-card">
        <strong>体验提示</strong>
        <p>点击角色进入聊天，AI 会流式回复并自动保存记录。</p>
        <button type="button" @click="goHistory">查看聊天历史</button>
      </div>
    </aside>

    <div class="workspace">
      <header class="topbar">
        <button v-if="view === 'chat'" class="icon-button back-button" title="返回首页" @click="goHome">← 返回</button>
        <div class="topbar-title">
          <h1>{{ pageTitle }}</h1>
          <p>{{ pageSubtitle }}</p>
        </div>
        <div class="topbar-actions">
          <button class="history-button" title="聊天历史" @click="goHistory">历史</button>
          <button
            v-if="view === 'chat'"
            class="danger-button"
            type="button"
            :disabled="!activeRoleId || sending"
            @click="handleClear"
          >
            清空
          </button>
        </div>
      </header>

      <main>
        <section v-if="view === 'home'" class="home-page">
          <div class="hero-panel">
            <div>
              <span>AI CHARACTER UNIVERSE</span>
              <h2>发现你的专属对话伙伴</h2>
              <p>每位角色都有独立头像与人设，支持流式对话与历史记录。</p>
            </div>
            <button type="button" @click="goHistory">查看聊天历史</button>
          </div>

          <div
            ref="listRef"
            class="virtual-list"
            @scroll="onListScroll"
          >
            <div class="grid-spacer" :style="{ height: `${topSpacer}px` }"></div>
            <div class="character-grid" :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }">
              <button
                v-for="character in visibleCharacters"
                :key="character.id"
                class="character-card"
                type="button"
                @click="openChat(character.id)"
              >
                <span class="serial-badge">#{{ character.serialLabel }}</span>
                <span :class="['bot-avatar', `tone-${character.tone || 0}`]">
                  <span class="bot-face"></span>
                </span>
                <strong>{{ character.name }}</strong>
                <span>{{ character.intro }}</span>
                <em>开始聊天 →</em>
              </button>
            </div>
            <div class="grid-spacer" :style="{ height: `${bottomSpacer}px` }"></div>
            <div v-if="loadingCharacters" class="list-state">加载中...</div>
            <div v-else-if="characters.length >= totalCharacters" class="list-state">已加载全部角色</div>
          </div>
        </section>

        <section v-else-if="view === 'history'" class="history-page">
          <div v-if="historyLoading" class="empty-state">加载中...</div>
          <div v-else-if="history.length === 0" class="empty-state">还没有聊天记录</div>
          <template v-else>
            <button
              v-for="item in history"
              :key="item.roleId"
              class="history-row"
              type="button"
              @click="openChat(item.roleId)"
            >
              <span :class="['bot-avatar compact', `tone-${item.character.tone || 0}`]">
                <span class="bot-face"></span>
              </span>
              <span class="character-copy">
                <strong>{{ item.character.name }}</strong>
                <span>{{ item.latest.role === 'user' ? '我：' : '' }}{{ item.latest.content }}</span>
              </span>
            </button>
          </template>
        </section>

        <section v-else class="chat-page">
          <div ref="messagesRef" class="messages">
            <div v-if="chatLoading" class="empty-state">加载中...</div>
            <div v-else-if="activeCharacter" class="chat-profile">
              <span :class="['bot-avatar compact', `tone-${activeCharacter.tone || 0}`]">
                <span class="bot-face"></span>
              </span>
              <div>
                <strong>{{ activeCharacter.name }}</strong>
                <span>{{ activeCharacter.intro }}</span>
              </div>
            </div>
            <article
              v-for="message in messages"
              :key="message.id"
              :class="['message', message.role]"
            >
              <span v-if="message.role === 'assistant'" :class="['bot-avatar tiny', `tone-${activeCharacter?.tone || 0}`]">
                <span class="bot-face"></span>
              </span>
              <div class="message-content">
                <div v-if="message.content" class="message-bubble markdown-body" v-html="renderMarkdown(message.content)"></div>
                <div v-else class="message-bubble typing-dots" aria-label="AI 正在回复">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
              </div>
            </article>
          </div>

          <form class="composer" @submit.prevent="send">
            <textarea
              v-model="draft"
              :disabled="sending"
              rows="2"
              placeholder="输入消息，支持 **粗体** 和 *斜体*"
              @keydown.enter.exact.prevent="send"
            ></textarea>
            <button type="submit" :disabled="sending || !draft.trim()">发送</button>
          </form>
        </section>
      </main>
    </div>

    <nav class="bottom-nav">
      <button :class="{ active: view === 'home' }" type="button" @click="goHome">首页</button>
      <button :class="{ active: view === 'history' }" type="button" @click="goHistory">历史</button>
      <button :class="{ active: view === 'chat' }" type="button" :disabled="!activeRoleId" @click="openChat(activeRoleId)">聊天</button>
    </nav>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { clearChat, getCharacters, getChat, getHistory, streamMessage } from './api';
import { renderMarkdown } from './markdown';

const PAGE_SIZE = 48;
const CARD_HEIGHT = 184;
const GRID_GAP = 12;
const BUFFER_ROWS = 3;

const view = ref('home');
const characters = ref([]);
const totalCharacters = ref(0);
const loadingCharacters = ref(false);
const listRef = ref(null);
const scrollTop = ref(0);
const columns = ref(3);
let resizeObserver;

const activeRoleId = ref('');
const activeCharacter = ref(null);
const messages = ref([]);
const chatLoading = ref(false);
const sending = ref(false);
const draft = ref('');
const messagesRef = ref(null);

const history = ref([]);
const historyLoading = ref(false);

const pageTitle = computed(() => {
  if (view.value === 'chat') return activeCharacter.value?.name || '聊天';
  if (view.value === 'history') return '聊天历史';
  return '角色广场';
});

const pageSubtitle = computed(() => {
  if (view.value === 'chat') return activeCharacter.value?.intro || '独立上下文，实时流式回复';
  if (view.value === 'history') return '查看已经聊过的角色';
  return `已收录 ${totalCharacters.value || 240} 位 AI 角色`;
});

const rowHeight = computed(() => CARD_HEIGHT + GRID_GAP);
const startRow = computed(() => Math.max(Math.floor(scrollTop.value / rowHeight.value) - BUFFER_ROWS, 0));
const startIndex = computed(() => startRow.value * columns.value);
const visibleRows = computed(() => {
  const height = listRef.value?.clientHeight || window.innerHeight;
  return Math.ceil(height / rowHeight.value) + BUFFER_ROWS * 2;
});
const visibleCount = computed(() => visibleRows.value * columns.value);
const visibleCharacters = computed(() => characters.value.slice(startIndex.value, startIndex.value + visibleCount.value));
const topSpacer = computed(() => startRow.value * rowHeight.value);
const bottomSpacer = computed(() => {
  const remaining = Math.max(characters.value.length - startIndex.value - visibleCharacters.value.length, 0);
  return Math.ceil(remaining / columns.value) * rowHeight.value;
});

onMounted(async () => {
  parseHash();
  window.addEventListener('hashchange', parseHash);
  await loadMoreCharacters();
  await nextTick();
  updateColumns();
  resizeObserver = new ResizeObserver(updateColumns);
  if (listRef.value) resizeObserver.observe(listRef.value);
});

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', parseHash);
  resizeObserver?.disconnect();
});

async function loadMoreCharacters() {
  if (loadingCharacters.value) return;
  if (totalCharacters.value && characters.value.length >= totalCharacters.value) return;

  loadingCharacters.value = true;
  try {
    const data = await getCharacters(characters.value.length, PAGE_SIZE);
    characters.value.push(...data.items);
    totalCharacters.value = data.total;
  } finally {
    loadingCharacters.value = false;
  }
}

function updateColumns() {
  const width = listRef.value?.clientWidth || window.innerWidth;
  if (width < 660) columns.value = 1;
  else if (width < 980) columns.value = 2;
  else columns.value = 3;
}

function onListScroll() {
  const element = listRef.value;
  if (!element) return;
  scrollTop.value = element.scrollTop;

  const nearBottom = element.scrollTop + element.clientHeight > element.scrollHeight - 480;
  if (nearBottom) loadMoreCharacters();
}

function parseHash() {
  const hash = window.location.hash || '#/';
  if (hash.startsWith('#/chat/')) {
    const roleId = hash.replace('#/chat/', '');
    loadChat(roleId);
    return;
  }
  if (hash === '#/history') {
    view.value = 'history';
    loadHistory();
    return;
  }
  view.value = 'home';
}

function goHome() {
  window.location.hash = '#/';
}

function goHistory() {
  window.location.hash = '#/history';
}

function openChat(roleId) {
  if (!roleId) return;
  window.location.hash = `#/chat/${roleId}`;
}

async function loadChat(roleId) {
  view.value = 'chat';
  activeRoleId.value = roleId;
  chatLoading.value = true;
  try {
    const data = await getChat(roleId);
    activeCharacter.value = data.character;
    messages.value = data.messages;
    await scrollMessagesToBottom();
  } finally {
    chatLoading.value = false;
  }
}

async function loadHistory() {
  historyLoading.value = true;
  try {
    const data = await getHistory();
    history.value = data.items;
  } finally {
    historyLoading.value = false;
  }
}

async function send() {
  const content = draft.value.trim();
  if (!content || sending.value || !activeRoleId.value) return;

  draft.value = '';
  sending.value = true;
  const assistantDraft = {
    id: `stream-${Date.now()}`,
    role: 'assistant',
    content: '',
    createdAt: new Date().toISOString()
  };

  try {
    await streamMessage(activeRoleId.value, content, async (event) => {
      if (event.type === 'user') {
        messages.value.push(event.message);
        messages.value.push(assistantDraft);
      }
      if (event.type === 'delta') {
        assistantDraft.content += event.content;
      }
      if (event.type === 'done') {
        Object.assign(assistantDraft, event.message);
      }
      if (event.type === 'error') {
        assistantDraft.content = `**AI 调用失败：** ${event.message}`;
      }
      await scrollMessagesToBottom();
    });
  } catch (error) {
    messages.value.push({
      id: `error-${Date.now()}`,
      role: 'assistant',
      content: `**发送失败：** ${error.message}`,
      createdAt: new Date().toISOString()
    });
  } finally {
    sending.value = false;
    await scrollMessagesToBottom();
  }
}

async function handleClear() {
  if (!activeRoleId.value || sending.value) return;
  await clearChat(activeRoleId.value);
  await loadChat(activeRoleId.value);
}

async function scrollMessagesToBottom() {
  await nextTick();
  const element = messagesRef.value;
  if (element) element.scrollTop = element.scrollHeight;
}
</script>
