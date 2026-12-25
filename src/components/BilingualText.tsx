import React, { useState, useEffect } from 'react';
import { UserSettings } from '../types';

interface BilingualTextProps {
  text: string;
  mode?: UserSettings['bilingualMode'];
  className?: string;
  buttonClassName?: string;
  label?: string;
  as?: 'p' | 'span' | 'div';
}

export const BilingualText: React.FC<BilingualTextProps> = ({
  text,
  mode = 'both',
  className = 'text-xs text-slate-500',
  buttonClassName = 'text-[11px] text-slate-400 hover:text-sky-600 underline decoration-dotted underline-offset-2 cursor-pointer transition-colors',
  label = 'Show Chinese · 显示中文',
  as = 'p',
}) => {
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setRevealed(false);
  }, [text, mode]);

  if (!text || mode === 'english-only') {
    return null;
  }

  if (mode === 'click' && !revealed) {
    const Wrapper = as;
    return (
      <Wrapper className={className}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setRevealed(true);
          }}
          className={buttonClassName}
        >
          {label}
        </button>
      </Wrapper>
    );
  }

  const Tag = as;
  return (
    <Tag
      className={className}
      onClick={
        mode === 'click'
          ? (e) => {
              e.stopPropagation();
              setRevealed(false);
            }
          : undefined
      }
      title={mode === 'click' ? 'Click to hide Chinese' : undefined}
    >
      {text}
    </Tag>
  );
};
