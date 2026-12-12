import React, { useEffect } from 'react';

/**
 * TVRemoteNavigator provides Smart TV D-Pad & Remote Control Support
 * Handles: ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Enter (OK Button), Backspace/Escape (Return Button)
 */
export const TVRemoteNavigator: React.FC = () => {
  useEffect(() => {
    let focusableIndex = 0;

    const getFocusableElements = (): HTMLElement[] => {
      return Array.from(
        document.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex="0"]'
        )
      ).filter(el => el.offsetParent !== null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const elements = getFocusableElements();
      if (!elements.length) return;

      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowDown':
          e.preventDefault();
          focusableIndex = (focusableIndex + 1) % elements.length;
          elements[focusableIndex]?.focus();
          elements[focusableIndex]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          break;

        case 'ArrowLeft':
        case 'ArrowUp':
          e.preventDefault();
          focusableIndex = (focusableIndex - 1 + elements.length) % elements.length;
          elements[focusableIndex]?.focus();
          elements[focusableIndex]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          break;

        case 'Enter':
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.click();
          }
          break;

        case 'Escape':
        case 'Backspace':
          const closeButtons = document.querySelectorAll<HTMLElement>('[data-tv-back="true"]');
          if (closeButtons.length > 0) {
            closeButtons[closeButtons.length - 1].click();
          }
          break;

        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return null;
};
