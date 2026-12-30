import React, { useRef, useState } from 'react';

/**
 * OBS-style accessible draggable split-pane divider.
 * Supports smooth pointer-capture dragging, keyboard Arrow/Home/End resizing,
 * and double-click to reset to default proportions.
 */
export const PanelSplitter = React.memo(function PanelSplitter({
  orientation = 'vertical',
  label = 'Resize panels',
  value,
  min,
  max,
  step = 18,
  onDragStart,
  onDragDelta,
  onDragEnd,
  onKeyboardDelta,
  onReset,
  className = '',
}) {
  const isVertical = orientation === 'vertical'; // vertical bar separates left/right panes
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef(null);

  const handlePointerDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const startSnap = onDragStart ? onDragStart() : null;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startSnap,
    };
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Fallback safely when pointer capture is unavailable
    }
    setIsDragging(true);
  };

  const handlePointerMove = (e) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    const delta = isVertical ? e.clientX - active.startX : e.clientY - active.startY;
    onDragDelta?.(delta, active.startSnap);
  };

  const finishDrag = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setIsDragging(false);
    onDragEnd?.();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || (e.key === '0' && (e.ctrlKey || e.metaKey))) {
      e.preventDefault();
      onReset?.();
      return;
    }

    const mult = e.shiftKey ? 3 : 1;
    if (isVertical) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onKeyboardDelta?.(-step * mult);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onKeyboardDelta?.(step * mult);
      } else if (e.key === 'Home') {
        e.preventDefault();
        onKeyboardDelta?.(-9999);
      } else if (e.key === 'End') {
        e.preventDefault();
        onKeyboardDelta?.(9999);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      onKeyboardDelta?.(-step * mult);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onKeyboardDelta?.(step * mult);
    } else if (e.key === 'Home') {
      e.preventDefault();
      onKeyboardDelta?.(-9999);
    } else if (e.key === 'End') {
      e.preventDefault();
      onKeyboardDelta?.(9999);
    }
  };

  const cls = [
    'po-splitter',
    isVertical ? 'is-vertical' : 'is-horizontal',
    isDragging ? 'is-dragging' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation={orientation}
      aria-label={`${label}. Drag or use arrow keys to resize, double-click or press Enter to reset.`}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value !== undefined ? Math.round(value) : undefined}
      title={`${label} (double-click to reset)`}
      className={cls}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onLostPointerCapture={finishDrag}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onReset?.();
      }}
      onKeyDown={handleKeyDown}
    >
      <span className="po-splitter-grip" aria-hidden="true" />
    </div>
  );
});

export default PanelSplitter;
