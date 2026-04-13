import fs from 'fs';
import path from 'path';

interface Model3Json {
  Version: number;
  FileReferences: {
    Moc: string;
    Textures: string[];
    Physics?: string;
    DisplayInfo?: string;
    Expressions?: { Name: string; File: string }[];
    Motions?: {
      [group: string]: { File: string; FadeInTime?: number; FadeOutTime?: number }[];
    };
  };
  Groups?: any[];
}

/**
 * Scans a Live2D model directory and builds an enhanced model3.json
 * that includes all expressions and motions found in the directory.
 */
export function scanAndEnhanceModel(modelDir: string): Model3Json | null {
  // Find the model3.json file
  const model3Path = findModel3Json(modelDir);
  if (!model3Path) return null;

  const model3: Model3Json = JSON.parse(fs.readFileSync(model3Path, 'utf-8'));

  // Scan for expressions (.exp3.json files)
  const expressions = scanExpressions(modelDir);
  if (expressions.length > 0) {
    model3.FileReferences.Expressions = expressions;
  }

  // Scan for motions (.motion3.json files)
  const motions = scanMotions(modelDir);
  if (Object.keys(motions).length > 0) {
    model3.FileReferences.Motions = motions;
  }

  return model3;
}

/**
 * Writes the enhanced model3.json to the model directory as model3.enhanced.json
 * and returns the path.
 */
export function writeEnhancedModel(modelDir: string): string | null {
  const enhanced = scanAndEnhanceModel(modelDir);
  if (!enhanced) return null;

  const outputPath = path.join(modelDir, '_enhanced.model3.json');
  fs.writeFileSync(outputPath, JSON.stringify(enhanced, null, 2));
  return outputPath;
}

function findModel3Json(dir: string): string | null {
  const files = fs.readdirSync(dir);
  // Look for .model3.json files (excluding our enhanced version)
  const model3Files = files.filter(
    (f) => f.endsWith('.model3.json') && !f.startsWith('_enhanced')
  );
  if (model3Files.length > 0) {
    return path.join(dir, model3Files[0]);
  }
  return null;
}

function scanExpressions(dir: string): { Name: string; File: string }[] {
  const expressions: { Name: string; File: string }[] = [];

  // Check root directory
  scanExpressionsInDir(dir, '', expressions);

  // Check common subdirectories
  const subdirs = ['biaoqing', 'expressions', 'exp'];
  for (const sub of subdirs) {
    const subPath = path.join(dir, sub);
    if (fs.existsSync(subPath) && fs.statSync(subPath).isDirectory()) {
      scanExpressionsInDir(subPath, sub, expressions);
    }
  }

  return expressions;
}

function scanExpressionsInDir(
  dir: string,
  prefix: string,
  expressions: { Name: string; File: string }[]
) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    if (file.endsWith('.exp3.json')) {
      const name = file.replace('.exp3.json', '');
      const relativePath = prefix ? `${prefix}/${file}` : file;
      expressions.push({ Name: name, File: relativePath });
    }
  }
}

function scanMotions(dir: string): Record<string, { File: string; FadeInTime?: number; FadeOutTime?: number }[]> {
  const motions: Record<string, { File: string; FadeInTime?: number; FadeOutTime?: number }[]> = {};

  const files = fs.readdirSync(dir);
  const motionFiles = files.filter((f) => f.endsWith('.motion3.json'));

  if (motionFiles.length > 0) {
    // Group motions: put them all under a default group first
    // Try to detect idle motions vs. expression-linked motions
    const idleMotions: string[] = [];
    const expressionMotions: string[] = [];

    for (const file of motionFiles) {
      const name = file.replace('.motion3.json', '').toLowerCase();
      if (name.includes('idle') || name.includes('breath') || name.includes('standby')) {
        idleMotions.push(file);
      } else {
        expressionMotions.push(file);
      }
    }

    if (idleMotions.length > 0) {
      motions['Idle'] = idleMotions.map((f) => ({
        File: f,
        FadeInTime: 0.5,
        FadeOutTime: 0.5,
      }));
    }

    if (expressionMotions.length > 0) {
      motions['Tap'] = expressionMotions.map((f) => ({
        File: f,
        FadeInTime: 0.3,
        FadeOutTime: 0.5,
      }));

      // Also create individual groups by motion name
      for (const file of expressionMotions) {
        const name = file.replace('.motion3.json', '');
        motions[name] = [{
          File: file,
          FadeInTime: 0.3,
          FadeOutTime: 0.5,
        }];
      }
    }
  }

  // Check subdirectories for motions
  const subdirs = ['motions', 'motion'];
  for (const sub of subdirs) {
    const subPath = path.join(dir, sub);
    if (fs.existsSync(subPath) && fs.statSync(subPath).isDirectory()) {
      const subFiles = fs.readdirSync(subPath).filter((f) => f.endsWith('.motion3.json'));
      if (subFiles.length > 0) {
        const groupName = sub;
        motions[groupName] = subFiles.map((f) => ({
          File: `${sub}/${f}`,
          FadeInTime: 0.5,
          FadeOutTime: 0.5,
        }));
      }
    }
  }

  return motions;
}

/**
 * Get expression mapping suggestions for a model.
 * Maps chat events to available expression names using fuzzy matching.
 */
export function getExpressionMapping(
  modelDir: string
): Record<string, string | null> {
  const enhanced = scanAndEnhanceModel(modelDir);
  if (!enhanced || !enhanced.FileReferences.Expressions) {
    return {};
  }

  const available = enhanced.FileReferences.Expressions.map((e) => e.Name);

  const eventMapping: Record<string, string[]> = {
    attention: ['xingxingyan', 'star', 'notice', 'attention', 'look'],
    thinking: ['shoushi', 'gesture', 'thinking', 'think', 'ponder'],
    happy: ['xingxingyan', 'star', 'happy', 'smile', 'joy', 'laugh'],
    sad: ['shangxin', 'sad', 'kuqi', 'cry', 'tear'],
    angry: ['shengqi', 'angry', 'mad', 'rage'],
    surprised: ['chidai', 'surprised', 'shock', 'amazed', 'daze'],
    bored: ['wuyu', 'bored', 'sleepy', 'tired', 'speechless'],
  };

  const result: Record<string, string | null> = {};

  for (const [event, candidates] of Object.entries(eventMapping)) {
    let matched: string | null = null;
    for (const candidate of candidates) {
      const found = available.find(
        (a) => a.toLowerCase().includes(candidate.toLowerCase())
      );
      if (found) {
        matched = found;
        break;
      }
    }
    result[event] = matched;
  }

  return result;
}
