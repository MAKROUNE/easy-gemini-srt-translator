import { Subtitle } from '../types';

/**
 * Parses raw SRT string content into structured Subtitle objects.
 */
export const parseSRT = (content: string): Subtitle[] => {
  const normalizedContent = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalizedContent.split(/\n\n+/);
  
  const subtitles: Subtitle[] = [];

  for (const block of blocks) {
    const lines = block.trim().split('\n');
    if (lines.length < 3) continue;

    // Line 1: ID
    const id = parseInt(lines[0].trim(), 10);
    
    // Line 2: Timecode
    const timecodeLine = lines[1].trim();
    const timeMatch = timecodeLine.match(/(\d{2}:\d{2}:\d{2},\d{3}) --> (\d{2}:\d{2}:\d{2},\d{3})/);
    
    if (!timeMatch || isNaN(id)) continue;

    const startTime = timeMatch[1];
    const endTime = timeMatch[2];

    // Line 3+: Text content
    // Join remaining lines with newline
    const text = lines.slice(2).join('\n');

    subtitles.push({
      id,
      startTime,
      endTime,
      originalText: text,
      translatedText: '' // Initialize empty
    });
  }

  return subtitles;
};

/**
 * Generates an SRT string from an array of Subtitle objects.
 * Uses translatedText if available, otherwise originalText (or blank if desired).
 */
export const generateSRT = (subtitles: Subtitle[], useTranslated: boolean = true): string => {
  return subtitles.map(sub => {
    const textContent = useTranslated && sub.translatedText ? sub.translatedText : sub.originalText;
    return `${sub.id}\n${sub.startTime} --> ${sub.endTime}\n${textContent}\n`;
  }).join('\n');
};

/**
 * Helper to download text as a file
 */
export const downloadFile = (filename: string, content: string) => {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};