import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Removes inline color styles from HTML to ensure uniform text color
 * @param html - HTML string that may contain inline color styles
 * @returns HTML string without color styles
 */
export function removeInlineColors(html: string): string {
  if (!html) return html;
  
  // Remove style attributes that contain color
  let cleaned = html.replace(/style\s*=\s*["'][^"']*color\s*:[^;"']*[;"']?[^"']*["']/gi, (match) => {
    // Extract the style content
    const styleMatch = match.match(/style\s*=\s*["']([^"']*)["']/i);
    if (!styleMatch) return '';
    
    let styleContent = styleMatch[1];
    // Remove color properties
    styleContent = styleContent.replace(/color\s*:[^;]*(;|$)/gi, '');
    
    // If there are other styles left, keep the style attribute
    if (styleContent.trim() && styleContent.trim() !== ';') {
      return `style="${styleContent.trim()}"`;
    }
    // Otherwise remove the style attribute entirely
    return '';
  });
  
  // Also remove <font> tags with color attribute
  cleaned = cleaned.replace(/<font[^>]*color\s*=\s*["'][^"']*["'][^>]*>/gi, '');
  cleaned = cleaned.replace(/<\/font>/gi, '');
  
  return cleaned;
}

/**
 * Converts URLs in text to clickable HTML links, avoiding duplication
 * @param text - The text content that may contain URLs or HTML
 * @returns HTML string with URLs converted to clickable links
 */
export function linkifyText(text: string): string {
  if (!text) return text;
  
  // Split by existing HTML tags to avoid processing URLs inside tags
  const parts: string[] = [];
  let lastIndex = 0;
  const tagPattern = /<[^>]+>/g;
  let match;
  
  // Find all HTML tags
  const tags: Array<{index: number, length: number, tag: string}> = [];
  while ((match = tagPattern.exec(text)) !== null) {
    tags.push({
      index: match.index,
      length: match[0].length,
      tag: match[0]
    });
  }
  
  // Process text between tags
  for (let i = 0; i <= tags.length; i++) {
    const startIdx = i === 0 ? 0 : tags[i - 1].index + tags[i - 1].length;
    const endIdx = i === tags.length ? text.length : tags[i].index;
    const segment = text.substring(startIdx, endIdx);
    
    // Only linkify plain text segments (not inside HTML tags)
    const urlPattern = /(\b(https?|ftp):\/\/[-A-Z0-9+&@#\/%?=~_|!:,.;]*[-A-Z0-9+&@#\/%=~_|])|(\bwww\.[-A-Z0-9+&@#\/%?=~_|!:,.;]*[-A-Z0-9+&@#\/%=~_|])/gi;
    
    const linkified = segment.replace(urlPattern, (url) => {
      const href = url.startsWith('www.') ? `https://${url}` : url;
      return `<a href="${href}" target="_blank" rel="noopener noreferrer" style="color: inherit; text-decoration: underline; font-weight: 500;">${url}</a>`;
    });
    
    parts.push(linkified);
    
    // Add back the HTML tag if not at the end
    if (i < tags.length) {
      parts.push(tags[i].tag);
    }
  }
  
  // Remove any inline color styles before returning
  return removeInlineColors(parts.join(''));
}

/**
 * Strips all HTML tags from a string, returning plain text
 * @param html - HTML string to strip
 * @returns Plain text without HTML tags
 */
export function stripHtml(html: string): string {
  if (!html) return '';
  
  // Replace common HTML entities
  let text = html
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
  
  // Replace <br>, <br/>, <br /> with newlines
  text = text.replace(/<br\s*\/?>/gi, '\n');
  
  // Replace </p>, </div>, </li> with newlines for better readability
  text = text.replace(/<\/(p|div|li|h[1-6])>/gi, '\n');
  
  // Remove all remaining HTML tags
  text = text.replace(/<[^>]+>/g, '');
  
  // Clean up multiple newlines/spaces
  text = text.replace(/\n\s*\n/g, '\n\n').trim();
  
  return text;
}
