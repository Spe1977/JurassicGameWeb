import type { ActiveTouchDrag, SwipeFeedbackEvent } from '../game/types';

interface Props {
  events: SwipeFeedbackEvent[];
  activeDrag?: ActiveTouchDrag | null;
}

function getSwipePalette(kind: SwipeFeedbackEvent['kind']): {
  stroke: string;
  glow: string;
  symbol: string;
} {
  switch (kind) {
    case 'left':
      return { stroke: '#fde047', glow: '#f59e0b', symbol: '←' };
    case 'right':
      return { stroke: '#fde047', glow: '#f59e0b', symbol: '→' };
    case 'up':
      return { stroke: '#38bdf8', glow: '#0284c7', symbol: '↑' };
    case 'down':
      return { stroke: '#4ade80', glow: '#16a34a', symbol: '↓' };
    case 'ability':
      return { stroke: '#fde047', glow: '#f59e0b', symbol: '✦' };
  }
}

/**
 * Lightweight, zero-backdrop-filter visual feedback layer for continuous 1:1
 * touch steering, vertical swipe trails, and double-tap ability pulses.
 */
export function SwipeFeedbackOverlay({ events, activeDrag }: Props) {
  if (events.length === 0 && !activeDrag) return null;

  return (
    <div
      className="fixed inset-0 z-30 pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      <svg className="w-full h-full">
        <defs>
          {activeDrag && (
            <linearGradient
              id="touch-drag-ribbon"
              gradientUnits="userSpaceOnUse"
              x1={activeDrag.anchorX}
              y1={activeDrag.currentY}
              x2={activeDrag.currentX}
              y2={activeDrag.currentY}
            >
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.18" />
              <stop offset="70%" stopColor="#fde047" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.88" />
            </linearGradient>
          )}
          {events.map((ev) => {
            if (ev.kind === 'ability') return null;
            const pal = getSwipePalette(ev.kind);
            return (
              <linearGradient
                key={`grad-${ev.id}`}
                id={`swipe-grad-${ev.id}`}
                gradientUnits="userSpaceOnUse"
                x1={ev.startX}
                y1={ev.startY}
                x2={ev.endX}
                y2={ev.endY}
              >
                <stop offset="0%" stopColor={pal.glow} stopOpacity="0" />
                <stop offset="55%" stopColor={pal.stroke} stopOpacity="0.68" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0.96" />
              </linearGradient>
            );
          })}
        </defs>

        {/* Subtle live horizontal 1:1 steering ribbon while finger glides */}
        {activeDrag && Math.abs(activeDrag.currentX - activeDrag.anchorX) > 4 && (
          <g>
            <circle
              cx={activeDrag.anchorX}
              cy={activeDrag.currentY}
              r={5}
              fill="#fde047"
              opacity={0.45}
            />
            <line
              x1={activeDrag.anchorX}
              y1={activeDrag.currentY}
              x2={activeDrag.currentX}
              y2={activeDrag.currentY}
              stroke="url(#touch-drag-ribbon)"
              strokeWidth={4}
              strokeLinecap="round"
            />
            <circle
              cx={activeDrag.currentX}
              cy={activeDrag.currentY}
              r={14}
              fill="rgba(253, 224, 71, 0.14)"
              stroke="#fde047"
              strokeWidth={2}
              opacity={0.78}
            />
          </g>
        )}

        {events.map((ev) => {
          const pal = getSwipePalette(ev.kind);
          if (ev.kind === 'ability') {
            return (
              <g key={ev.id} transform={`translate(${ev.endX}, ${ev.endY})`}>
                <circle
                  r={18}
                  fill="none"
                  stroke={pal.stroke}
                  strokeWidth={3.5}
                  className="animate-ability-ring"
                />
                <circle
                  r={10}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth={2}
                  className="animate-ability-ring-inner"
                />
              </g>
            );
          }

          // Extend short strokes slightly for crisp readability without cluttering the screen
          const dx = ev.endX - ev.startX;
          const dy = ev.endY - ev.startY;
          const len = Math.max(1, Math.hypot(dx, dy));
          const targetLen = Math.max(64, Math.min(132, len * 1.45));
          const ux = dx / len;
          const uy = dy / len;
          const x2 = ev.startX + ux * targetLen;
          const y2 = ev.startY + uy * targetLen;

          // Subtle arrowhead chevron at endpoint
          const headSize = 11;
          const leftWingX = x2 - ux * headSize - uy * (headSize * 0.65);
          const leftWingY = y2 - uy * headSize + ux * (headSize * 0.65);
          const rightWingX = x2 - ux * headSize + uy * (headSize * 0.65);
          const rightWingY = y2 - uy * headSize - ux * (headSize * 0.65);

          return (
            <g key={ev.id} className="animate-swipe-trail">
              {/* Soft outer ribbon */}
              <line
                x1={ev.startX}
                y1={ev.startY}
                x2={x2}
                y2={y2}
                stroke={pal.glow}
                strokeWidth={11}
                strokeLinecap="round"
                opacity={0.34}
              />
              {/* Crisp bright inner trail */}
              <line
                x1={ev.startX}
                y1={ev.startY}
                x2={x2}
                y2={y2}
                stroke={`url(#swipe-grad-${ev.id})`}
                strokeWidth={4.5}
                strokeLinecap="round"
              />
              {/* Directional chevron tip */}
              <polyline
                points={`${leftWingX},${leftWingY} ${x2},${y2} ${rightWingX},${rightWingY}`}
                fill="none"
                stroke="#ffffff"
                strokeWidth={3.2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
