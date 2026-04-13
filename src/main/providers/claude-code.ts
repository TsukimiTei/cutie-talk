import { spawn } from 'child_process';

export interface ClaudeCodeConfig {
  cliPath?: string;
  workingDirectory?: string;
}

export class ClaudeCodeProvider {
  private config: ClaudeCodeConfig;

  constructor(configJson: string) {
    this.config = JSON.parse(configJson);
  }

  /**
   * Chat with Claude Code CLI.
   * Streams stdout chunks via onChunk callback for real-time display.
   */
  async chat(
    userMessage: string,
    systemPrompt?: string,
    onChunk?: (chunk: string) => void
  ): Promise<string> {
    const cliPath = this.config.cliPath || 'claude';
    const args = ['--print', '--output-format', 'text'];

    if (systemPrompt) {
      args.push('--system-prompt', systemPrompt);
    }

    args.push(userMessage);

    return new Promise<string>((resolve, reject) => {
      const proc = spawn(cliPath, args, {
        cwd: this.config.workingDirectory || process.env.HOME,
        env: { ...process.env },
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';

      proc.stdout?.on('data', (data: Buffer) => {
        const text = data.toString();
        stdout += text;
        if (onChunk) onChunk(text);
      });

      proc.stderr?.on('data', (data: Buffer) => {
        stderr += data.toString();
      });

      proc.on('close', (code) => {
        if (code === 0) {
          resolve(stdout.trim());
        } else {
          reject(new Error(`Claude Code exited with code ${code}: ${stderr || stdout}`));
        }
      });

      proc.on('error', (err) => {
        reject(new Error(`Failed to start Claude Code: ${err.message}`));
      });

      setTimeout(() => {
        proc.kill();
        reject(new Error('Claude Code request timed out after 5 minutes'));
      }, 5 * 60 * 1000);
    });
  }
}
