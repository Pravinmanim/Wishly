export interface TextMeasurer {
  measureText: (text: string) => { width: number };
}

const FALLBACK_GRAPHEME_RE =
  /[\u{1F1E6}-\u{1F1FF}]{2}|(?:\P{M}(?:\p{M}|[\u{1F3FB}-\u{1F3FF}]|\uFE0E|\uFE0F)*(?:\u200D\P{M}(?:\p{M}|[\u{1F3FB}-\u{1F3FF}]|\uFE0E|\uFE0F)*)*)|\p{M}+/gu;

/**
 * Splits text into user-perceived Unicode grapheme clusters without tearing
 * apart Tamil combining marks (`்`, `ா`, `ி`, etc.), emoji modifiers, or ZWJ.
 * Avoids `[...str]` which splits Tamil vowel signs from their base consonants.
 */
export function segmentGraphemes(
  text: string,
  useIntlSegmenter = true,
): string[] {
  if (!text) {
    return [];
  }

  if (
    useIntlSegmenter &&
    typeof Intl !== 'undefined' &&
    typeof Intl.Segmenter === 'function'
  ) {
    const segmenter = new Intl.Segmenter(undefined, {
      granularity: 'grapheme',
    });
    return Array.from(segmenter.segment(text), (part) => part.segment);
  }

  const matches = text.match(FALLBACK_GRAPHEME_RE);
  return matches ?? [];
}

function truncateLineToWidth(
  line: string,
  maxWidth: number,
  measurer: TextMeasurer,
): string {
  const ellipsis = '…';
  if (measurer.measureText(line).width <= maxWidth) {
    return line;
  }
  const clusters = segmentGraphemes(line);
  while (clusters.length > 0) {
    clusters.pop();
    const candidate = clusters.join('').trimEnd() + ellipsis;
    if (measurer.measureText(candidate).width <= maxWidth) {
      return candidate;
    }
  }
  return ellipsis;
}

function breakLongWord(
  word: string,
  maxWidth: number,
  measurer: TextMeasurer,
): string[] {
  const clusters = segmentGraphemes(word);
  const parts: string[] = [];
  let current = '';

  for (const cluster of clusters) {
    const next = current + cluster;
    if (current !== '' && measurer.measureText(next).width > maxWidth) {
      parts.push(current);
      current = cluster;
    } else {
      current = next;
    }
  }
  if (current) {
    parts.push(current);
  }
  return parts;
}

/**
 * Wraps text into lines within `maxWidth`, respecting explicit newlines,
 * Tamil grapheme boundaries, and `maxLines` clamping with ellipsis.
 */
export function wrapTextLines(params: {
  text: string;
  maxWidth: number;
  maxLines: number;
  measurer: TextMeasurer;
}): string[] {
  const { text, maxWidth, maxLines, measurer } = params;
  if (!text.trim() || maxLines <= 0 || maxWidth <= 0) {
    return [];
  }

  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];
  let truncated = false;

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx += 1) {
    const paragraph = paragraphs[pIdx].trim();
    if (!paragraph) {
      if (lines.length < maxLines && lines.length > 0) {
        lines.push('');
      }
      continue;
    }

    const words = paragraph.split(/\s+/);
    let currentLine = '';

    for (let wIdx = 0; wIdx < words.length; wIdx += 1) {
      const word = words[wIdx];
      const candidate = currentLine ? `${currentLine} ${word}` : word;

      if (measurer.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
        continue;
      }

      if (currentLine) {
        lines.push(currentLine);
        currentLine = '';
        if (lines.length >= maxLines) {
          truncated = true;
          break;
        }
      }

      if (measurer.measureText(word).width <= maxWidth) {
        currentLine = word;
      } else {
        const broken = breakLongWord(word, maxWidth, measurer);
        for (let bIdx = 0; bIdx < broken.length; bIdx += 1) {
          if (bIdx < broken.length - 1) {
            lines.push(broken[bIdx]);
            if (lines.length >= maxLines) {
              truncated = true;
              break;
            }
          } else {
            currentLine = broken[bIdx];
          }
        }
        if (truncated) {
          break;
        }
      }
    }

    if (truncated) {
      break;
    }
    if (currentLine) {
      lines.push(currentLine);
      if (lines.length >= maxLines && pIdx < paragraphs.length - 1) {
        truncated = true;
        break;
      }
    }
  }

  if (lines.length > maxLines) {
    lines.length = maxLines;
    truncated = true;
  }

  if (truncated && lines.length > 0) {
    const lastIdx = lines.length - 1;
    const base = lines[lastIdx] || '…';
    lines[lastIdx] = truncateLineToWidth(
      base.endsWith('…') ? base : `${base}…`,
      maxWidth,
      measurer,
    );
  }

  return lines;
}
