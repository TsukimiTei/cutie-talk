import { contextBridge, ipcRenderer } from 'electron';

const api = {
  // Agent
  agent: {
    list: () => ipcRenderer.invoke('agent:list'),
    get: (id: string) => ipcRenderer.invoke('agent:get', id),
    create: (agent: any) => ipcRenderer.invoke('agent:create', agent),
    update: (id: string, data: any) => ipcRenderer.invoke('agent:update', id, data),
    delete: (id: string, deleteMessages = false) =>
      ipcRenderer.invoke('agent:delete', id, deleteMessages),
  },

  // Messages
  message: {
    list: (agentId: string, limit?: number, before?: string) =>
      ipcRenderer.invoke('message:list', agentId, limit, before),
    create: (msg: any) => ipcRenderer.invoke('message:create', msg),
    update: (id: string, data: any) => ipcRenderer.invoke('message:update', id, data),
    delete: (id: string) => ipcRenderer.invoke('message:delete', id),
    search: (query: string, agentId?: string) =>
      ipcRenderer.invoke('message:search', query, agentId),
    export: (agentId: string, format: 'markdown' | 'json') =>
      ipcRenderer.invoke('message:export', agentId, format),
  },

  // Chat
  chat: {
    send: (agentId: string, content: string, attachments?: string[]) =>
      ipcRenderer.invoke('chat:send', agentId, content, attachments),
  },

  // Image
  image: {
    save: (agentId: string, imageData: ArrayBuffer, ext: string) =>
      ipcRenderer.invoke('image:save', agentId, Buffer.from(imageData), ext),
    getPath: (relativePath: string) => ipcRenderer.invoke('image:getPath', relativePath),
  },

  // Avatar
  avatar: {
    save: (sourcePath: string) =>
      ipcRenderer.invoke('avatar:save', sourcePath) as Promise<string>,
    url: (filename: string) =>
      ipcRenderer.invoke('avatar:url', filename) as Promise<string | null>,
  },

  // Dialog
  dialog: {
    openFile: (options?: any) => ipcRenderer.invoke('dialog:openFile', options),
    openDirectory: (options?: any) => ipcRenderer.invoke('dialog:openDirectory', options),
  },

  // Settings
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    set: (key: string, value: string) => ipcRenderer.invoke('settings:set', key, value),
  },

  // Storage
  storage: {
    stats: () => ipcRenderer.invoke('storage:stats'),
  },

  // Shell
  shell: {
    openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url),
  },

  // Clipboard
  clipboard: {
    writeText: (text: string) => ipcRenderer.invoke('clipboard:writeText', text),
  },

  // CLI Detection
  cli: {
    detectClaude: () => ipcRenderer.invoke('cli:detectClaude') as Promise<string | null>,
  },

  // Workspace
  workspace: {
    copyLive2d: (sourcePath: string, workingDir: string) =>
      ipcRenderer.invoke('workspace:copyLive2d', sourcePath, workingDir) as Promise<string>,
    writeSoulMd: (workingDir: string, content: string) =>
      ipcRenderer.invoke('workspace:writeSoulMd', workingDir, content) as Promise<string>,
    readFile: (filePath: string) =>
      ipcRenderer.invoke('workspace:readFile', filePath) as Promise<string>,
    init: (workingDir: string) => ipcRenderer.invoke('workspace:init', workingDir),
  },

  // Live2D
  live2d: {
    prepare: (modelDir: string) => ipcRenderer.invoke('live2d:prepare', modelDir),
    expressionMap: (modelDir: string) => ipcRenderer.invoke('live2d:expressionMap', modelDir),
  },

  // Event listeners
  on: (channel: string, callback: (...args: any[]) => void) => {
    const subscription = (_event: any, ...args: any[]) => callback(...args);
    ipcRenderer.on(channel, subscription);
    return () => ipcRenderer.removeListener(channel, subscription);
  },
};

contextBridge.exposeInMainWorld('api', api);

export type ApiType = typeof api;
