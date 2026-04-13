import React, { useEffect, useRef, useState } from 'react';
import * as PIXI from 'pixi.js';
import { Live2DModel } from 'pixi-live2d-display/cubism4';

(window as any).PIXI = PIXI;

interface Props {
  modelPath: string;
  width: number;
  height: number;
  expression?: string;
}

const EXPRESSION_EVENT_MAP: Record<string, string[]> = {
  idle: [],
  attention: ['xingxingyan', 'star', 'notice'],
  thinking: ['shoushi', 'gesture', 'thinking'],
  happy: ['xingxingyan', 'star', 'happy', 'smile'],
  sad: ['shangxin', 'sad', 'kuqi', 'cry'],
  angry: ['shengqi', 'angry', 'mad'],
  surprised: ['chidai', 'surprised', 'shock', 'daze'],
  bored: ['wuyu', 'bored', 'sleepy', 'speechless'],
};

// Persist model transform (position, scale) across re-mounts per modelPath
const savedTransforms = new Map<string, { x: number; y: number; scale: number }>();

export default function Live2DAvatar({ modelPath, width, height, expression = 'idle' }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<PIXI.Application | null>(null);
  const modelRef = useRef<any>(null);
  const initedRef = useRef(false);
  const camRef = useRef<any>(null);
  const prevExpressionRef = useRef('idle');
  const userTransformRef = useRef({ x: 0, y: 0, scale: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initedRef.current) return;
    let cancelled = false;
    const cleanups: (() => void)[] = [];

    const init = async () => {
      const container = containerRef.current;
      if (!container) return;

      if (!(window as any).Live2DCubismCore) {
        setError('CubismCore SDK 未加载'); setLoading(false); return;
      }
      setLoading(true); setError(null);

      try {
        const canvas = document.createElement('canvas');
        // Canvas is LARGER than container so character can overflow boundaries
        canvas.style.position = 'absolute';
        canvas.style.top = '-10%';
        canvas.style.left = '-30%';
        canvas.style.width = '160%';
        canvas.style.height = '120%';
        canvas.style.display = 'block';
        canvas.style.pointerEvents = 'auto';
        container.appendChild(canvas);

        // PIXI dimensions match the actual (larger) canvas size
        const w = Math.round((container.clientWidth || 320) * 1.6);
        const h = Math.round((container.clientHeight || 600) * 1.2);

        const app = new PIXI.Application({
          view: canvas, width: w, height: h,
          backgroundAlpha: 0, antialias: true, resolution: 2, autoDensity: true,
        });
        if (cancelled) { app.destroy(true); return; }
        appRef.current = app;
        initedRef.current = true;

        const modelUrl = await window.api.live2d.prepare(modelPath);
        if (cancelled) return;
        if (!modelUrl) throw new Error('无法加载模型文件');

        const model = await Live2DModel.from(modelUrl, { autoInteract: false, autoUpdate: true });
        if (cancelled) { model.destroy(); return; }
        modelRef.current = model;

        // Restore saved transform or use default fit
        const saved = savedTransforms.get(modelPath);
        if (saved) {
          model.anchor.set(0.5, 0.5);
          model.scale.set(saved.scale);
          model.x = saved.x;
          model.y = saved.y;
          userTransformRef.current = { x: saved.x, y: saved.y, scale: saved.scale };
        } else {
          const fitScale = Math.min(w / model.width, h / model.height) * 0.82;
          model.scale.set(fitScale);
          model.anchor.set(0.5, 0.5);
          model.x = w / 2;
          model.y = h / 2;
          userTransformRef.current = { x: model.x, y: model.y, scale: fitScale };
        }
        app.stage.addChild(model);
        try { model.motion('Idle', 0); } catch {}
        setLoading(false);

        // =============================================
        //  Smooth parameter system (lerp every frame)
        // =============================================
        const coreModel = model.internalModel?.coreModel;
        if (!coreModel) return;

        // Target values — set instantly by mouse events
        const target: Record<string, number> = {
          ParamEyeBallX: 0, ParamEyeBallY: 0,
          ParamAngleX: 0, ParamAngleY: 0, ParamAngleZ: 0,
          ParamBodyAngleX: 0, ParamBodyAngleY: 0,
          ParamMouthOpenY: 0,
          ParamEyeLOpen: 1, ParamEyeROpen: 1,
        };
        // Current values — smoothly approach targets
        const current: Record<string, number> = { ...target };
        // Lerp speed per param (higher = snappier)
        const speed: Record<string, number> = {
          ParamEyeBallX: 0.28, ParamEyeBallY: 0.28,
          ParamAngleX: 0.10, ParamAngleY: 0.10, ParamAngleZ: 0.10,
          ParamBodyAngleX: 0.05, ParamBodyAngleY: 0.05,
          ParamMouthOpenY: 0.18,
          ParamEyeLOpen: 0.22, ParamEyeROpen: 0.22,
        };

        // =============================================
        //  Autonomous "camera" system
        //  The character drives its own position/scale/rotation
        // =============================================
        const cam = {
          x: 0, y: 0, scale: 1, rotation: 0,
          tx: 0, ty: 0, tscale: 1, trotation: 0,
          speed: 0.03,
          userDragging: false,
          lastInteraction: Date.now(),
        };
        camRef.current = cam;

        // Autonomous behavior scheduler
        const behaviors = [
          // Lean in close — "looking at you"
          () => {
            cam.tscale = 1.35 + Math.random() * 0.15;
            cam.ty = height * 0.08;
            cam.speed = 0.025;
            return 2500 + Math.random() * 1500;
          },
          // Pull back — return to normal
          () => {
            cam.tscale = 1;
            cam.tx = 0; cam.ty = 0; cam.trotation = 0;
            cam.speed = 0.035;
            return 3000 + Math.random() * 2000;
          },
          // Slight shift left or right — restless
          () => {
            cam.tx = (Math.random() - 0.5) * width * 0.18;
            cam.ty = (Math.random() - 0.5) * height * 0.06;
            cam.trotation = (Math.random() - 0.5) * 0.04;
            cam.speed = 0.02;
            return 2000 + Math.random() * 2000;
          },
          // Tilt head — curious
          () => {
            cam.trotation = (Math.random() - 0.5) * 0.08;
            cam.tscale = 1 + Math.random() * 0.08;
            cam.speed = 0.02;
            return 1500 + Math.random() * 1500;
          },
          // Dramatic zoom — sudden close-up then retreat
          () => {
            cam.tscale = 1.5;
            cam.ty = height * 0.1;
            cam.speed = 0.06; // faster for drama
            setTimeout(() => {
              cam.tscale = 1;
              cam.tx = 0; cam.ty = 0; cam.trotation = 0;
              cam.speed = 0.025;
            }, 1200);
            return 3000;
          },
        ];

        let autoTimer: any = null;
        const scheduleNext = () => {
          const delay = 4000 + Math.random() * 8000; // 4-12 seconds between moves
          autoTimer = setTimeout(() => {
            // Only run autonomous behaviors if user hasn't interacted recently
            if (!cam.userDragging && Date.now() - cam.lastInteraction > 3000) {
              const behavior = behaviors[Math.floor(Math.random() * behaviors.length)];
              const duration = behavior();
              // After behavior duration, schedule next
              autoTimer = setTimeout(scheduleNext, duration);
            } else {
              scheduleNext(); // Try again later
            }
          }, delay);
        };
        scheduleNext();
        cleanups.push(() => clearTimeout(autoTimer));

        // Every frame: lerp params + autonomous camera
        const tickerFn = () => {
          // 1. Lerp Live2D parameters
          for (const key of Object.keys(target)) {
            const diff = target[key] - current[key];
            if (Math.abs(diff) < 0.0005) {
              current[key] = target[key];
            } else {
              current[key] += diff * (speed[key] || 0.12);
            }
            try { coreModel.setParameterValueById(key, current[key]); } catch {}
          }

          // 2. Lerp autonomous camera (position/scale/rotation)
          if (!cam.userDragging) {
            cam.x += (cam.tx - cam.x) * cam.speed;
            cam.y += (cam.ty - cam.y) * cam.speed;
            cam.scale += (cam.tscale - cam.scale) * cam.speed;
            cam.rotation += (cam.trotation - cam.rotation) * cam.speed;

            const m = modelRef.current;
            if (m) {
              m.x = userTransformRef.current.x + cam.x;
              m.y = userTransformRef.current.y + cam.y;
              m.scale.set(userTransformRef.current.scale * cam.scale);
              m.rotation = cam.rotation;
            }
          }
        };
        app.ticker.add(tickerFn);
        cleanups.push(() => app.ticker.remove(tickerFn));

        // =============================================
        //  Mouse tracking — ENTIRE Electron window
        // =============================================
        const onDocMouseMove = (e: MouseEvent) => {
          const rect = canvas.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          // Normalize relative to canvas center, clamp to [-1, 1]
          const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / (rect.width * 0.8)));
          const ny = Math.max(-1, Math.min(1, (e.clientY - cy) / (rect.height * 0.8)));

          target.ParamEyeBallX = nx;
          target.ParamEyeBallY = -ny;
          target.ParamAngleX = nx * 22;
          target.ParamAngleY = -ny * 18;
          target.ParamAngleZ = nx * -6;
          target.ParamBodyAngleX = nx * 8;
          target.ParamBodyAngleY = -ny * 5;

          // Mouth proximity — only when cursor is over the canvas in the mouth zone
          if (e.clientX >= rect.left && e.clientX <= rect.right &&
              e.clientY >= rect.top && e.clientY <= rect.bottom) {
            const lnx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
            const lny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
            if (Math.abs(lnx) < 0.35 && lny > -0.05 && lny < 0.4) {
              target.ParamMouthOpenY = Math.max(0, 1 - Math.abs(lnx) / 0.35) *
                Math.max(0, 1 - Math.abs(lny - 0.15) / 0.25) * 0.9;
            } else {
              target.ParamMouthOpenY = 0;
            }
          } else {
            target.ParamMouthOpenY = 0;
          }
        };

        // Mouse enters the Electron window — eyes widen
        const onHtmlEnter = () => {
          target.ParamEyeLOpen = 1.1;
          target.ParamEyeROpen = 1.1;
        };

        // Mouse leaves the Electron window — gently relax everything
        const onHtmlLeave = () => {
          target.ParamEyeBallX = 0; target.ParamEyeBallY = 0;
          target.ParamAngleX = 0; target.ParamAngleY = 0; target.ParamAngleZ = 0;
          target.ParamBodyAngleX = 0; target.ParamBodyAngleY = 0;
          target.ParamMouthOpenY = 0;
          target.ParamEyeLOpen = 1; target.ParamEyeROpen = 1;
        };

        document.addEventListener('mousemove', onDocMouseMove);
        document.documentElement.addEventListener('mouseenter', onHtmlEnter);
        document.documentElement.addEventListener('mouseleave', onHtmlLeave);
        cleanups.push(() => {
          document.removeEventListener('mousemove', onDocMouseMove);
          document.documentElement.removeEventListener('mouseenter', onHtmlEnter);
          document.documentElement.removeEventListener('mouseleave', onHtmlLeave);
        });

        // =============================================
        //  Click reactions (on canvas only)
        // =============================================
        let tapCount = 0;
        let tapTimer: any = null;
        let dragMoved = false;

        const onCanvasClick = () => {
          if (dragMoved) return;
          const m = modelRef.current;
          if (!m) return;

          tapCount++;
          clearTimeout(tapTimer);
          tapTimer = setTimeout(() => { tapCount = 0; }, 8000);

          if (tapCount >= 6) {
            triggerExpression(m, 'angry');
            triggerMotion(m, 'angry');
            target.ParamEyeLOpen = 0.2; target.ParamEyeROpen = 0.2;
            setTimeout(() => { target.ParamEyeLOpen = 1; target.ParamEyeROpen = 1; }, 1500);
          } else if (tapCount >= 3) {
            triggerExpression(m, 'surprised');
            triggerMotion(m, 'surprised');
          } else {
            triggerExpression(m, 'happy');
            // Quick blink via targets (lerp makes it smooth)
            target.ParamEyeLOpen = 0; target.ParamEyeROpen = 0;
            setTimeout(() => { target.ParamEyeLOpen = 1; target.ParamEyeROpen = 1; }, 150);
          }
          setTimeout(() => {
            if (modelRef.current && tapCount < 3) try { modelRef.current.expression(); } catch {}
          }, tapCount >= 6 ? 3000 : 2000);
        };
        canvas.addEventListener('click', onCanvasClick);
        cleanups.push(() => canvas.removeEventListener('click', onCanvasClick));

        // =============================================
        //  Scroll zoom
        // =============================================
        const onWheel = (e: WheelEvent) => {
          e.preventDefault();
          cam.lastInteraction = Date.now();
          const m = modelRef.current;
          if (!m) return;
          const nextScale = Math.max(0.02, Math.min(1.6, userTransformRef.current.scale * (e.deltaY > 0 ? 0.92 : 1.08)));
          userTransformRef.current.scale = nextScale;
          m.scale.set(nextScale * cam.scale);
          cam.scale = 1; cam.tscale = 1;
        };
        canvas.addEventListener('wheel', onWheel, { passive: false });
        cleanups.push(() => canvas.removeEventListener('wheel', onWheel));

        // =============================================
        //  Drag to pan
        // =============================================
        let dragging = false;
        let dragStart = { x: 0, y: 0 };
        let modelStart = { x: 0, y: 0 };

        const onMouseDown = (e: MouseEvent) => {
          dragging = true; dragMoved = false;
          cam.userDragging = true;
          cam.lastInteraction = Date.now();
          dragStart = { x: e.clientX, y: e.clientY };
          const m = modelRef.current;
          if (m) modelStart = { x: m.x, y: m.y };
          canvas.style.cursor = 'grabbing';
        };
        const onWinMouseMove = (e: MouseEvent) => {
          if (!dragging) return;
          const dx = e.clientX - dragStart.x, dy = e.clientY - dragStart.y;
          if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragMoved = true;
          const m = modelRef.current;
          if (m) {
            userTransformRef.current.x = modelStart.x + dx;
            userTransformRef.current.y = modelStart.y + dy;
            m.x = userTransformRef.current.x + cam.x;
            m.y = userTransformRef.current.y + cam.y;
          }
        };
        const onWinMouseUp = () => {
          if (dragging) {
            dragging = false;
            cam.userDragging = false;
            cam.lastInteraction = Date.now();
          }
          canvas.style.cursor = 'grab';
        };

        canvas.addEventListener('mousedown', onMouseDown);
        window.addEventListener('mousemove', onWinMouseMove);
        window.addEventListener('mouseup', onWinMouseUp);
        cleanups.push(() => {
          canvas.removeEventListener('mousedown', onMouseDown);
          window.removeEventListener('mousemove', onWinMouseMove);
          window.removeEventListener('mouseup', onWinMouseUp);
        });
        canvas.style.cursor = 'grab';

        // =============================================
        //  Resize observer
        // =============================================
        const ro = new ResizeObserver(() => {
          if (!appRef.current || !containerRef.current) return;
          const nw = Math.round(containerRef.current.clientWidth * 1.6);
          const nh = Math.round(containerRef.current.clientHeight * 1.2);
          appRef.current.renderer.resize(nw, nh);
          const m = modelRef.current;
          if (!m) return;
          const hasSaved = savedTransforms.has(modelPath);
          if (!hasSaved) {
            userTransformRef.current.x = nw / 2;
            userTransformRef.current.y = nh / 2;
            m.x = userTransformRef.current.x + cam.x;
            m.y = userTransformRef.current.y + cam.y;
          }
        });
        ro.observe(container);
        cleanups.push(() => ro.disconnect());

      } catch (err: any) {
        if (!cancelled) {
          console.error('[Live2D] Error:', err);
          setError(err.message || '模型加载失败');
          setLoading(false);
        }
      }
    };

    init();
    return () => {
      cancelled = true;
      // Save current transform before destroying
      if (modelRef.current) {
        savedTransforms.set(modelPath, {
          x: modelRef.current.x,
          y: modelRef.current.y,
          scale: modelRef.current.scale.x,
        });
      }
      cleanups.forEach(fn => fn());
      if (modelRef.current) { try { modelRef.current.destroy(); } catch {} modelRef.current = null; }
      if (appRef.current) { try { appRef.current.destroy(true); } catch {} appRef.current = null; }
      initedRef.current = false;
    };
  }, [modelPath]);

  // Chat expression (from sentiment analysis) + camera reaction
  useEffect(() => {
    const model = modelRef.current;
    const cam = camRef.current;
    if (!model || expression === prevExpressionRef.current) return;
    prevExpressionRef.current = expression;

    if (expression === 'idle') {
      try { model.expression(); } catch {}
      // Gently return camera
      if (cam) { cam.tscale = 1; cam.tx = 0; cam.ty = 0; cam.trotation = 0; cam.speed = 0.025; }
      return;
    }

    triggerExpression(model, expression);
    triggerMotion(model, expression);

    // Camera reacts to emotions
    if (cam) {
      if (expression === 'happy' || expression === 'surprised') {
        // Excited bounce forward
        cam.tscale = 1.2; cam.ty = 10; cam.speed = 0.05;
      } else if (expression === 'sad') {
        // Shrink back, look down
        cam.tscale = 0.92; cam.ty = -15; cam.trotation = -0.03; cam.speed = 0.02;
      } else if (expression === 'angry') {
        // Shake then lean in aggressively
        cam.tscale = 1.3; cam.tx = 0; cam.ty = 15; cam.speed = 0.07;
        cam.trotation = 0.02;
      } else if (expression === 'thinking') {
        // Slight tilt, lean back
        cam.tscale = 0.97; cam.trotation = 0.04; cam.speed = 0.02;
      } else if (expression === 'attention') {
        // Perk up, slight zoom
        cam.tscale = 1.08; cam.speed = 0.04;
      }
    }
  }, [expression]);

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%', height: '100%', overflow: 'visible' }}>
      {loading && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'var(--color-bg-tertiary)', zIndex: 1,
        }}>
          <div style={{
            width: 20, height: 20, border: '2px solid var(--color-accent)',
            borderTopColor: 'transparent', borderRadius: '50%',
            animation: 'spin 0.8s linear infinite',
          }} />
        </div>
      )}
      {error && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: 8,
          background: 'var(--color-bg-tertiary)', padding: 16, zIndex: 1,
        }}>
          <span style={{ fontSize: 12, color: 'var(--color-text-muted)', textAlign: 'center' }}>{error}</span>
        </div>
      )}
    </div>
  );
}

function triggerExpression(model: any, event: string) {
  const candidates = EXPRESSION_EVENT_MAP[event] || [];
  const available = getAvailableExpressions(model);
  for (const c of candidates) {
    const match = available.find((n: string) => n.toLowerCase().includes(c.toLowerCase()));
    if (match) {
      try { model.expression(available.indexOf(match)); } catch {
        try { model.expression(match); } catch {}
      }
      return;
    }
  }
}

function triggerMotion(model: any, event: string) {
  const map: Record<string, string[]> = {
    angry: ['shengqi'], sad: ['kuqi'], happy: ['xingxingyan'], surprised: ['shoushi'],
  };
  for (const c of (map[event] || [])) { try { model.motion(c, 0); return; } catch {} }
}

function getAvailableExpressions(model: any): string[] {
  try {
    const mgr = model.internalModel?.motionManager?.expressionManager;
    if (mgr?.definitions) return mgr.definitions.map((d: any) => d.Name || d.name || '');
  } catch {}
  return [];
}
