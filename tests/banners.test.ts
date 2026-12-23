import assert from 'node:assert/strict';
import test from 'node:test';
import type { TFile } from 'obsidian';
import dragBanner from 'src/banner/actions/dragBanner';
import { extractBannerData, updateBannerData } from 'src/bannerData';
import { extensionFor } from 'src/commands/downloadBanner';
import LocalImageModal from 'src/modals/LocalImageModal';
import {
  TFile as File, TFolder as Folder, settings, vault 
} from './stubs';

const note = { basename: 'Note', path: 'Note.md' } as TFile;

test('numbers in the frontmatter do not break rendering', () => {
  const data = extractBannerData({ banner: 'x.png', banner_header: 2024, banner_icon: 7 }, note);
  assert.equal(data.header, '2024');
  assert.deepEqual(data.icon, { type: 'text', value: '7' });
  const list = extractBannerData({ banner: 'x.png', banner_header: ['a']}, note);
  assert.equal(list.header, undefined);
});

test('removing a property deletes it, and no change means no write', async () => {
  vault.frontmatter = { banner: 'x.png', banner_x: 0.5, title: 'kept' };
  vault.writes = 0;
  await updateBannerData(note, { source: undefined, x: undefined });
  assert.deepEqual(Object.keys(vault.frontmatter), ['title']);
  await updateBannerData(note, {});
  assert.equal(vault.writes, 1);
});

test('images are found in subfolders, whatever the case of their extension', () => {
  const file = (path: string) => Object.assign(new File(), { path, extension: path.split('.')[1] });
  const sub = Object.assign(new Folder(), { children: [file('b.JPG'), file('c.md')]});
  vault.folder = Object.assign(new Folder(), { children: [file('a.png'), sub]});
  settings.bannersFolder = 'Banners';
  const found = new LocalImageModal(note).getItems().map((f) => f.path);
  assert.deepEqual(found, ['a.png', 'b.JPG']);
});

test('downloads get the right extension, and must be images', () => {
  assert.equal(extensionFor('photo.jpg', 'image/jpeg'), null);
  assert.equal(extensionFor('photo', 'image/jpeg; charset=binary'), 'jpg');
  assert.equal(extensionFor('photo.v2', 'image/png'), 'png');
  assert.throws(() => extensionFor('photo.jpg', 'text/html'), /Expected an image/);
  assert.throws(() => extensionFor('photo'), /did not say/);
});

/* An image of 100x50 in the page, showing part of a taller one */
const drag = (naturalHeight: number, moves: number[]) => {
  const g = globalThis as Record<string, unknown>;
  class Mouse extends Event {
    constructor(type: string, public clientX: number, public clientY: number) { super(type); }
  }
  g.MouseEvent = Mouse;
  g.document = new EventTarget();
  const img = Object.assign(new EventTarget(), {
    clientWidth: 100, clientHeight: 50, naturalWidth: 100, naturalHeight
  });
  const ends: unknown[] = [];
  img.addEventListener('dragBannerEnd', (e) => ends.push((e as CustomEvent).detail));
  dragBanner(img as unknown as HTMLImageElement, {
    x: 0.5, y: 0.5, draggable: true, modKey: 'None'
  });
  img.dispatchEvent(new Mouse('mousedown', 0, 0));
  for (const y of moves) img.dispatchEvent(new Mouse('mousemove', 0, y));
  img.dispatchEvent(new Mouse('mouseup', 0, moves.at(-1) ?? 0));
  return ends;
};

test('dragging saves the new position', () => {
  assert.deepEqual(drag(150, [-10, -20]), [{ y: 0.7 }]);
});

test('clicking a banner changes nothing', () => {
  assert.deepEqual(drag(150, []), [{}]);
});

test('an image that fits exactly has no position to save', () => {
  assert.deepEqual(drag(50, [-10]), [{}]);
});
