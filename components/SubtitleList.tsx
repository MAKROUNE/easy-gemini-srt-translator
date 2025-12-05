import React, { useEffect, useRef } from 'react';
import { Subtitle } from '../types';
import { Clock } from 'lucide-react';

interface SubtitleListProps {
  subtitles: Subtitle[];
  activeIndex?: number; // For future auto-scroll if needed
}

export const SubtitleList: React.FC<SubtitleListProps> = ({ subtitles }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto scroll to bottom if translating
  useEffect(() => {
    if (scrollRef.current) {
      // Optional: Keep scroll logic if we want live following
    }
  }, [subtitles]);

  return (
    <div className="flex flex-col h-full bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="grid grid-cols-12 bg-white dark:bg-[#161b22] p-4 border-b border-gray-200 dark:border-gray-800 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider sticky top-0 z-10">
        <div className="col-span-1 text-center">#</div>
        <div className="col-span-2 text-center">Time</div>
        <div className="col-span-9 grid grid-cols-2 gap-4">
          <div>Original</div>
          <div>Translation</div>
        </div>
      </div>

      {/* List */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar"
        style={{ minHeight: '400px', maxHeight: '600px' }}
      >
        {subtitles.map((sub) => (
          <div
            key={sub.id}
            className="grid grid-cols-12 gap-2 p-3 rounded-lg bg-white dark:bg-gray-800/30 hover:bg-gray-50 dark:hover:bg-gray-800/80 transition-colors border border-gray-100 dark:border-transparent hover:border-gray-300 dark:hover:border-gray-700 items-start text-sm shadow-sm dark:shadow-none"
          >
            {/* ID */}
            <div className="col-span-1 flex items-center justify-center text-gray-500 font-mono text-xs">
              {sub.id}
            </div>

            {/* Time */}
            <div className="col-span-2 flex flex-col items-center justify-center text-gray-500 text-xs font-mono space-y-1">
              <span className="flex items-center space-x-1">
                <span>{sub.startTime.split(',')[0]}</span>
              </span>
              <div className="h-3 w-px bg-gray-300 dark:bg-gray-700"></div>
              <span className="flex items-center space-x-1 opacity-75">
                <span>{sub.endTime.split(',')[0]}</span>
              </span>
            </div>

            {/* Content */}
            <div className="col-span-9 grid grid-cols-2 gap-4">
              <div className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">
                {sub.originalText}
              </div>
              <div className={`whitespace-pre-wrap leading-relaxed ${sub.translatedText ? 'text-blue-600 dark:text-blue-200' : 'text-gray-400 dark:text-gray-600 italic'}`}>
                {sub.translatedText || '...'}
              </div>
            </div>
          </div>
        ))}

        {subtitles.length === 0 && (
          <div className="flex flex-col items-center justify-center h-48 text-gray-600">
            <p>No subtitles to display</p>
          </div>
        )}
      </div>
    </div>
  );
};