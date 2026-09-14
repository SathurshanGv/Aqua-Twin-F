import { spawn } from 'node:child_process';
import path from 'node:path';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export interface PythonBridgeInput {
  modelScript: string;
  data: unknown;
}

export interface PythonBridgeOutput {
  success: boolean;
  result?: unknown;
  error?: string;
}

export async function runPythonModel(input: PythonBridgeInput): Promise<PythonBridgeOutput> {
  const { modelScript, data } = input;
  const scriptPath = path.resolve(env.ML_MODELS_PATH, modelScript);

  return new Promise((resolve) => {
    const pythonProcess = spawn(env.PYTHON_PATH, [scriptPath]);

    let stdout = '';
    let stderr = '';

    const timeout = setTimeout(() => {
      pythonProcess.kill();
      resolve({ success: false, error: 'Python model execution timed out after 30s' });
    }, 30000);

    pythonProcess.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
    });

    pythonProcess.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    pythonProcess.on('close', (code: number | null) => {
      clearTimeout(timeout);
      if (code !== 0) {
        logger.error(`Python model exited with code ${code}: ${stderr}`);
        resolve({ success: false, error: stderr || `Process exited with code ${code}` });
        return;
      }
      try {
        const result = JSON.parse(stdout);
        resolve({ success: true, result });
      } catch {
        resolve({ success: true, result: stdout.trim() });
      }
    });

    pythonProcess.stdin.write(JSON.stringify(data));
    pythonProcess.stdin.end();
  });
}
