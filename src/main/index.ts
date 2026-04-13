import { app, BrowserWindow, ipcMain, dialog, shell, clipboard } from 'electron';
import path from 'path';
import { Database } from './database';
import { ImageStore } from './image-store';
import { OpenRouterProvider } from './providers/openrouter';
import { ClaudeCodeProvider } from './providers/claude-code';
import { writeEnhancedModel, getExpressionMapping } from './live2d-scanner';
import fs from 'fs';
import { execSync } from 'child_process';

let mainWindow: BrowserWindow | null = null;
let db: Database;
let imageStore: ImageStore;

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 16 },
    backgroundColor: '#f6f5f7',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Forward renderer console to main process stdout
  mainWindow.webContents.on('console-message', (_e, level, message, line, sourceId) => {
    const prefix = ['LOG', 'WARN', 'ERR'][level] || 'LOG';
    console.log(`[Renderer ${prefix}] ${message}`);
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function getAppDataPath() {
  return path.join(app.getPath('userData'), 'cutieagent-data');
}

function initServices() {
  const dataPath = getAppDataPath();
  fs.mkdirSync(dataPath, { recursive: true });

  db = new Database(path.join(dataPath, 'cutieagent.db'));
  imageStore = new ImageStore(path.join(dataPath, 'images'));
}

function registerIpcHandlers() {
  // ---- Agent CRUD ----
  ipcMain.handle('agent:list', () => db.getAgents());
  ipcMain.handle('agent:get', (_, id: string) => db.getAgent(id));
  ipcMain.handle('agent:create', (_, agent) => db.createAgent(agent));
  ipcMain.handle('agent:update', (_, id: string, data) => db.updateAgent(id, data));
  ipcMain.handle('agent:delete', (_, id: string, deleteMessages: boolean) => {
    if (deleteMessages) {
      db.deleteMessagesForAgent(id);
    }
    return db.deleteAgent(id);
  });

  // ---- Messages ----
  ipcMain.handle('message:list', (_, agentId: string, limit?: number, before?: string) =>
    db.getMessages(agentId, limit, before)
  );
  ipcMain.handle('message:create', (_, msg) => db.createMessage(msg));
  ipcMain.handle('message:update', (_, id: string, data) => db.updateMessage(id, data));
  ipcMain.handle('message:delete', (_, id: string) => db.deleteMessage(id));
  ipcMain.handle('message:search', (_, query: string, agentId?: string) =>
    db.searchMessages(query, agentId)
  );
  ipcMain.handle('message:export', (_, agentId: string, format: 'markdown' | 'json') =>
    db.exportMessages(agentId, format)
  );

  // ---- Chat (send message to AI backend) ----
  ipcMain.handle('chat:send', async (event, agentId: string, content: string, attachments?: string[]) => {
    const agent = db.getAgent(agentId);
    if (!agent) throw new Error('Agent not found');

    const userMsg = db.createMessage({
      agentId,
      role: 'user',
      content,
      attachments: attachments ? JSON.stringify(attachments) : undefined,
    });
    mainWindow?.webContents.send('message:new', userMsg);

    const assistantMsg = db.createMessage({
      agentId,
      role: 'assistant',
      content: '',
      status: 'pending',
    });
    mainWindow?.webContents.send('message:new', assistantMsg);

    try {
      const history = db.getMessages(agentId, 50);
      let systemPrompt = agent.soulPrompt || '';
      // If using external soul.md file, read from disk (picks up live edits)
      if ((agent as any).soulMode === 'soulmd' && (agent as any).soulMdPath) {
        try {
          systemPrompt = fs.readFileSync((agent as any).soulMdPath, 'utf-8');
        } catch {
          // Fall back to stored soulPrompt if file is missing
        }
      }

      let fullResponse = '';
      let streamedContent = '';

      if (agent.backendType === 'openrouter') {
        const provider = new OpenRouterProvider(agent.backendConfig);
        fullResponse = await provider.chat(
          systemPrompt,
          history.filter(m => m.id !== assistantMsg.id),
          (chunk: string) => {
            streamedContent += chunk;
            mainWindow?.webContents.send('message:stream', {
              id: assistantMsg.id,
              content: streamedContent,
            });
          }
        );
      } else if (agent.backendType === 'claude-code') {
        const provider = new ClaudeCodeProvider(agent.backendConfig);
        fullResponse = await provider.chat(content, systemPrompt, (chunk: string) => {
          streamedContent += chunk;
          mainWindow?.webContents.send('message:stream', {
            id: assistantMsg.id,
            content: streamedContent,
          });
        });
      }

      db.updateMessage(assistantMsg.id, { content: fullResponse, status: 'sent' });
      mainWindow?.webContents.send('message:update', {
        id: assistantMsg.id,
        content: fullResponse,
        status: 'sent',
      });

      // Update agent's last message time
      db.updateAgent(agentId, { lastMessageAt: new Date().toISOString() });

      return { userMsg, assistantMsg: { ...assistantMsg, content: fullResponse, status: 'sent' } };
    } catch (error: any) {
      const errorMessage = error.message || 'Unknown error';
      db.updateMessage(assistantMsg.id, { content: errorMessage, status: 'error' });
      mainWindow?.webContents.send('message:update', {
        id: assistantMsg.id,
        content: errorMessage,
        status: 'error',
      });
      throw error;
    }
  });

  // ---- Image storage ----
  ipcMain.handle('image:save', async (_, agentId: string, imageData: Buffer | string, ext: string) => {
    return imageStore.save(agentId, imageData, ext);
  });
  ipcMain.handle('image:getPath', (_, relativePath: string) => {
    return imageStore.getAbsolutePath(relativePath);
  });

  // ---- Avatar ----
  ipcMain.handle('avatar:save', async (_, sourcePath: string) => {
    if (!sourcePath || !fs.existsSync(sourcePath)) throw new Error('文件不存在');
    const avatarDir = path.join(getAppDataPath(), 'avatars');
    fs.mkdirSync(avatarDir, { recursive: true });
    const ext = path.extname(sourcePath);
    const hash = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const filename = `avatar_${hash}${ext}`;
    const destPath = path.join(avatarDir, filename);
    fs.copyFileSync(sourcePath, destPath);
    // Return just the filename — renderer resolves to full URL via avatar:url
    return filename;
  });

  ipcMain.handle('avatar:url', (_, filename: string) => {
    if (!filename) return null;
    return `http://127.0.0.1:${modelServerPort}/_avatars/${filename}`;
  });

  // ---- File dialogs ----
  ipcMain.handle('dialog:openFile', async (_, options) => {
    const result = await dialog.showOpenDialog(mainWindow!, options);
    return result;
  });
  ipcMain.handle('dialog:openDirectory', async (_, options) => {
    const result = await dialog.showOpenDialog(mainWindow!, {
      ...options,
      properties: ['openDirectory'],
    });
    return result;
  });

  // ---- Settings ----
  ipcMain.handle('settings:get', () => db.getSettings());
  ipcMain.handle('settings:set', (_, key: string, value: string) => db.setSetting(key, value));

  // ---- Storage stats ----
  ipcMain.handle('storage:stats', () => {
    const dbSize = db.getDbSize();
    const imageSize = imageStore.getTotalSize();
    return { dbSize, imageSize, total: dbSize + imageSize };
  });

  // ---- Shell ----
  ipcMain.handle('shell:openExternal', (_, url: string) => shell.openExternal(url));

  // ---- Clipboard ----
  ipcMain.handle('clipboard:writeText', (_, text: string) => {
    clipboard.writeText(text);
  });

  // ---- CLI Detection ----
  ipcMain.handle('cli:detectClaude', () => {
    try {
      const shellPaths = ['/bin/zsh', '/bin/bash'];
      for (const sh of shellPaths) {
        try {
          const result = execSync('which claude', {
            encoding: 'utf-8',
            shell: sh,
            timeout: 5000,
            env: { ...process.env },
          }).trim();
          if (result && fs.existsSync(result)) return result;
        } catch {}
      }
      const commonPaths = [
        '/usr/local/bin/claude',
        path.join(process.env.HOME || '', '.local/bin/claude'),
        path.join(process.env.HOME || '', '.npm-global/bin/claude'),
      ];
      for (const p of commonPaths) {
        if (fs.existsSync(p)) return p;
      }
      return null;
    } catch {
      return null;
    }
  });

  // ---- Workspace: Copy Live2D folder to Appearance ----
  ipcMain.handle('workspace:copyLive2d', async (_, sourcePath: string, workingDir: string) => {
    if (!sourcePath || !workingDir) throw new Error('路径不能为空');

    const appearanceDir = path.join(workingDir, 'Appearance');
    fs.mkdirSync(appearanceDir, { recursive: true });

    const folderName = path.basename(sourcePath);
    const destPath = path.join(appearanceDir, folderName);

    fs.cpSync(sourcePath, destPath, { recursive: true });
    return destPath;
  });

  // ---- Workspace: Write soul.md ----
  ipcMain.handle('workspace:writeSoulMd', async (_, workingDir: string, content: string) => {
    if (!workingDir) throw new Error('工作目录不能为空');
    fs.mkdirSync(workingDir, { recursive: true });
    const soulPath = path.join(workingDir, 'soul.md');
    fs.writeFileSync(soulPath, content, 'utf-8');
    return soulPath;
  });

  // ---- Workspace: Read file content ----
  ipcMain.handle('workspace:readFile', async (_, filePath: string) => {
    if (!filePath) throw new Error('文件路径不能为空');
    if (!fs.existsSync(filePath)) throw new Error('文件不存在');
    return fs.readFileSync(filePath, 'utf-8');
  });

  // ---- Workspace: Initialize directory structure ----
  ipcMain.handle('workspace:init', async (_, workingDir: string) => {
    if (!workingDir) return;
    const dirs = ['Appearance', 'memory', 'assets'];
    for (const dir of dirs) {
      fs.mkdirSync(path.join(workingDir, dir), { recursive: true });
    }
  });

  // ---- Live2D ----
  ipcMain.handle('live2d:prepare', (_, modelDir: string) => {
    const enhancedPath = writeEnhancedModel(modelDir);
    if (!enhancedPath) return null;

    // Create a mount for this model directory on the local HTTP server
    // Use a stable hash of the dir as the mount ID
    const crypto = require('crypto');
    const mountId = crypto.createHash('md5').update(modelDir).digest('hex').slice(0, 8);
    modelMounts.set(mountId, modelDir);

    // Return HTTP URL that pixi-live2d-display can fetch with relative paths
    return `http://127.0.0.1:${modelServerPort}/${mountId}/_enhanced.model3.json`;
  });

  ipcMain.handle('live2d:expressionMap', (_, modelDir: string) => {
    return getExpressionMapping(modelDir);
  });
}

// Local HTTP server for serving Live2D model files
import http from 'http';
let modelServer: http.Server | null = null;
let modelServerPort = 0;
// Map of active model directory mounts: id -> absolute dir path
const modelMounts = new Map<string, string>();

function startModelServer(): Promise<number> {
  return new Promise((resolve) => {
    modelServer = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(req.url || '');

      // Serve avatar files: /_avatars/filename
      if (urlPath.startsWith('/_avatars/')) {
        const filename = path.basename(urlPath.slice('/_avatars/'.length));
        const avatarDir = path.join(getAppDataPath(), 'avatars');
        const fullPath = path.join(avatarDir, filename);
        if (!fullPath.startsWith(avatarDir)) { res.writeHead(403); res.end(); return; }
        fs.readFile(fullPath, (err, data) => {
          if (err) { res.writeHead(404); res.end(); return; }
          const ext = path.extname(fullPath).toLowerCase();
          const mime: Record<string, string> = {
            '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
            '.webp': 'image/webp', '.gif': 'image/gif',
          };
          res.writeHead(200, {
            'Content-Type': mime[ext] || 'application/octet-stream',
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'public, max-age=3600',
          });
          res.end(data);
        });
        return;
      }

      // URL: /mount-id/relative/path/to/file
      const firstSlash = urlPath.indexOf('/', 1);
      if (firstSlash < 0) { res.writeHead(404); res.end(); return; }

      const mountId = urlPath.slice(1, firstSlash);
      const filePath = urlPath.slice(firstSlash + 1);
      const baseDir = modelMounts.get(mountId);
      if (!baseDir) { res.writeHead(404); res.end(); return; }

      const fullPath = path.join(baseDir, filePath);

      // Security: ensure the resolved path is within the base dir
      if (!fullPath.startsWith(baseDir)) { res.writeHead(403); res.end(); return; }

      fs.readFile(fullPath, (err, data) => {
        if (err) { res.writeHead(404); res.end(); return; }

        // Determine content type
        const ext = path.extname(fullPath).toLowerCase();
        const mimeMap: Record<string, string> = {
          '.json': 'application/json',
          '.moc3': 'application/octet-stream',
          '.png': 'image/png',
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
        };
        res.writeHead(200, {
          'Content-Type': mimeMap[ext] || 'application/octet-stream',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=3600',
        });
        res.end(data);
      });
    });

    modelServer.listen(0, '127.0.0.1', () => {
      const addr = modelServer!.address();
      modelServerPort = typeof addr === 'object' && addr ? addr.port : 0;
      console.log(`[Live2D] Model server on http://127.0.0.1:${modelServerPort}`);
      resolve(modelServerPort);
    });
  });
}

app.whenReady().then(async () => {
  await startModelServer();

  initServices();
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  if (db) db.close();
  if (modelServer) modelServer.close();
});
