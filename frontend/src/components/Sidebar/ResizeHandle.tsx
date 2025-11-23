import { useState, useRef, useEffect } from 'react';
import { useThemeStore } from '../../store/themeStore';

interface ResizeHandleProps {
  onResize: (width: number) => void;
  minWidth?: number;
  maxWidth?: number;
  initialWidth?: number;
  side?: 'left' | 'right';
}

const ResizeHandle = ({ 
  onResize, 
  minWidth = 200, 
  maxWidth = 500, 
  initialWidth = 240,
  side = 'right'
}: ResizeHandleProps) => {
  const { isDark } = useThemeStore();
  const [isResizing, setIsResizing] = useState(false);
  const handleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing || !handleRef.current) return;

      let newWidth: number;

      if (side === 'right') {
        const sidebarElement = handleRef.current.previousElementSibling as HTMLElement;
        if (sidebarElement) {
          const sidebarRect = sidebarElement.getBoundingClientRect();
          newWidth = e.clientX - sidebarRect.left;
        } else {
          return;
        }
      } else {
        const memberListElement = handleRef.current.nextElementSibling as HTMLElement;
        if (memberListElement) {
          const memberListRect = memberListElement.getBoundingClientRect();
          newWidth = memberListRect.right - e.clientX;
        } else {
          return;
        }
      }

      const clampedWidth = Math.max(minWidth, Math.min(maxWidth, newWidth));
      onResize(clampedWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing, minWidth, maxWidth, onResize, side]);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  const borderColor = isDark ? 'border-[#3F4147]' : 'border-[#E3E5E8]';
  const hoverBgColor = isDark ? 'hover:bg-[#5865F2]/20' : 'hover:bg-[#5865F2]/10';
  const activeBgColor = isDark ? 'bg-[#5865F2]' : 'bg-[#5865F2]';

  return (
    <div
      ref={handleRef}
      onMouseDown={handleMouseDown}
      className={`w-1 cursor-col-resize transition-colors duration-200 ${borderColor} ${hoverBgColor} ${
        isResizing ? activeBgColor : ''
      }`}
      style={{ WebkitUserSelect: 'none' } as React.CSSProperties}
    />
  );
};

export default ResizeHandle;

