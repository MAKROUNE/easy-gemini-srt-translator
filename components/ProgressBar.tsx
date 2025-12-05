import React from 'react';

interface ProgressBarProps {
  current: number;
  total: number;
  label?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ current, total, label }) => {
  const percentage = Math.min(100, Math.max(0, (current / total) * 100));

  return (
    <div className="w-full space-y-2">
      <div className="flex justify-between items-end text-sm">
        <span className="text-gray-600 dark:text-gray-400 font-medium">{label || 'Progress'}</span>
        <span className="text-blue-600 dark:text-blue-400 font-mono">
          {Math.round(percentage)}% <span className="text-gray-400 dark:text-gray-600 text-xs">({current}/{total})</span>
        </span>
      </div>
      <div className="h-2 w-full bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-blue-600 to-indigo-500 transition-all duration-500 ease-out"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};