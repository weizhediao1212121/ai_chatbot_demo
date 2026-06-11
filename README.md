# AI 角色聊天应用

一个前后端分离的 AI 角色聊天 Demo。

前端使用 Vue 3 + Vite，实现角色广场、虚拟滚动列表、聊天页面、聊天历史入口和 H5 适配。后端使用 Express，负责调用 AI 接口、保护 API Key、流式返回 AI 回复，并把每个角色的聊天记录独立保存到本地 JSON 文件。

## 功能

- 240 个 AI 角色，支持分页加载和虚拟滚动
- 点击角色进入独立聊天页
- 首次进入角色聊天页自动生成开场白
- 用户消息和 AI 回复支持 Markdown
- AI 回复按字流式显示
- 每个角色拥有独立聊天上下文
- 刷新页面后聊天记录仍保留
- 支持查看聊天历史和清空单个角色记录
- API Key 只放在后端 `.env`，不会暴露给前端

## 运行方式

进入项目目录：

```bash
cd /mnt/data/abcd/Downloads/ai-role-chat-demo
```

安装依赖：

```bash
npm install
```

创建环境变量文件：

```bash
cp .env.example .env
```

运行：

```bash
npm run build
npm run start
```

打开浏览器访问：

```text
http://127.0.0.1:3001
```

## 配置 API Key

`.env.example` 里的 `sk-or-v1-xxxxx` 只是示例，不是真实 Key。

如果使用 OpenRouter，编辑 `.env`：

```bash
PORT=3001
AI_BASE_URL=https://openrouter.ai/api/v1
AI_MODEL=deepseek/deepseek-v4-flash
AI_API_KEY=sk-or-v1-your-real-openrouter-key
```

如果使用 DeepSeek 官方 API：

```bash
PORT=3001
AI_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-v4-flash
AI_API_KEY=your-real-deepseek-key
```

## 目录说明

```text
src/              前端 Vue 页面和接口调用
server/           Express 后端、AI 流式接口、本地聊天记录存储
server/data/      本地聊天记录文件，运行后自动生成
.env.example      环境变量示例
```

## 推送到 GitHub

第一次推送：

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/你的用户名/你的仓库名.git
git push -u origin main
```

如果远程仓库已经配置好：

```bash
git add .
git commit -m "Update AI role chat demo"
git push
```
