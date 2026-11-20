import { StringDecoder } from 'node:string_decoder';
import { Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import JSZip from 'jszip';
import { SaxesParser } from 'saxes';
import { unprocessable } from '../common/api-error.js';

export const ROSTER_WORKBOOK_LIMITS = {
  entries: 128,
  expandedBytes: 16 * 1_024 * 1_024,
  xmlElements: 100_000,
  rows: 5_000,
  cellCharacters: 1_000,
};

function refuse(message: string): never {
  throw unprocessable('roster_file_invalid', message);
}

// Check actual inflated bytes and XML structure before ExcelJS builds its in-memory model.
export async function checkRosterArchive(buffer: Buffer, limits = ROSTER_WORKBOOK_LIMITS) {
  // Use ExcelJS's ZIP decoder too, so malformed metadata cannot hide entries from this check.
  const zip = await JSZip.loadAsync(buffer);
  const entries = Object.values(zip.files);
  let expandedBytes = 0;
  let elements = 0;
  if (entries.length > limits.entries) refuse('The workbook contains too many ZIP entries.');
  for (const entry of entries) {
    if (entry.dir) continue;
    const parser = /\.(xml|rels)$/.test(entry.name) ? new SaxesParser({ xmlns: false }) : undefined;
    const worksheet = /^xl\/worksheets\/[^/]+\.xml$/.test(entry.name);
    let rows = 0;
    let inCell = false;
    let cellCharacters = 0;
    parser?.on('doctype', () => refuse('Workbook XML must not contain a DOCTYPE.'));
    parser?.on('opentag', (tag) => {
      if (++elements > limits.xmlElements) refuse('The workbook contains too many XML elements.');
      const name = tag.name.split(':').pop();
      if (worksheet && name === 'row') {
        const number = Number(tag.attributes.r ?? rows + 1);
        if (
          ++rows > limits.rows + 1 ||
          !Number.isInteger(number) ||
          number < 1 ||
          number > limits.rows + 1
        ) {
          refuse(`The worksheet must not exceed ${limits.rows} data rows.`);
        }
      }
      if (name === 'c' || name === 'si') {
        inCell = true;
        cellCharacters = 0;
      }
    });
    const text = (value: string) => {
      if (inCell && (cellCharacters += value.length) > limits.cellCharacters) {
        refuse(`Cell content must not exceed ${limits.cellCharacters} characters.`);
      }
    };
    parser?.on('text', text);
    parser?.on('cdata', text);
    parser?.on('closetag', (tag) => {
      const name = tag.name.split(':').pop();
      if (name === 'c' || name === 'si') inCell = false;
    });
    const decoder = new StringDecoder('utf8');
    await pipeline(
      entry.nodeStream('nodebuffer'),
      new Writable({
        write(chunk: Buffer, _encoding, callback) {
          try {
            expandedBytes += chunk.length;
            if (expandedBytes > limits.expandedBytes) {
              refuse(`The expanded workbook must not exceed ${limits.expandedBytes} bytes.`);
            }
            parser?.write(decoder.write(chunk));
            callback();
          } catch (error) {
            callback(error instanceof Error ? error : new Error('Invalid workbook content.'));
          }
        },
      }),
    );
    parser?.write(decoder.end()).close();
  }
}
