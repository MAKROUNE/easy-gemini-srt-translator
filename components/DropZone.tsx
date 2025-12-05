import React, { useRef, useState } from 'react';
import { Upload, AlertCircle } from 'lucide-react';

interface DropZoneProps {
  onFilesLoaded: (files: Array<{ name: string; content: string }>) => void;
}

export const DropZone: React.FC<DropZoneProps> = ({ onFilesLoaded }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const processFile = (file: File) => {
    setError(null);
    if (!file.name.toLowerCase().endsWith('.srt')) {
      setError('Please upload a valid .srt file');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      onFilesLoaded([{ name: file.name, content }]);
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        className={`relative group border-2 border-dashed rounded-2xl p-12 transition-all duration-300 ease-in-out cursor-pointer
          ${isDragging
            ? 'border-blue-500 bg-blue-500/10 scale-[1.02]'
            : 'border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800/50 hover:border-blue-400 hover:bg-gray-50 dark:hover:bg-gray-800'
          }
        `}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
      >
        <input
          type="file"
          ref={inputRef}
          className="hidden"
          accept=".srt"
          onChange={handleChange}
        />

        <div className="flex flex-col items-center justify-center text-center space-y-4">
          <div className={`p-4 rounded-full transition-colors duration-300 ${isDragging ? 'bg-blue-500/20 text-blue-400' : 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 group-hover:bg-gray-200 dark:group-hover:bg-gray-600 group-hover:text-gray-600 dark:group-hover:text-gray-300'}`}>
            <Upload size={32} />
          </div>
          <div className="space-y-2">
            <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-200">
              Upload SRT File
            </h3>
            <p className="text-gray-500 dark:text-gray-400 text-sm max-w-sm">
              Drag and drop your subtitle file here, or click to browse.
              <br />
              Supports standard .srt encoding.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-4 flex items-center justify-center space-x-2 text-red-400 bg-red-400/10 p-3 rounded-lg animate-fade-in">
          <AlertCircle size={18} />
          <span className="text-sm font-medium">{error}</span>
        </div>
      )}
    </div>
  );
};