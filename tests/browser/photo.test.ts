/// <reference types="vite/client" />
import { expect, test } from 'vitest';
import { sample } from '../../src/domain/model.mjs';
import { PHOTO_SESSION } from '../../src/photo/photo-core.mjs';
import photo from '../../photo.html?raw';
import '../../src/style.css';

test('Photo Studio opens a saved project and composes an interior preview', async () => {
  const project = sample();
  localStorage.setItem('custom-home.project.v1', JSON.stringify(project));
  sessionStorage.setItem(PHOTO_SESSION, JSON.stringify({ projectId: project.id }));
  const base = document.createElement('base');
  base.href = '/';
  document.head.append(base);
  document.body.innerHTML = new DOMParser().parseFromString(photo, 'text/html').body.innerHTML;
  try {
    await import('../../src/photo.mjs');
    const render = document.querySelector<HTMLButtonElement>('#photo-render')!;
    await expect.poll(() => !render.disabled, { timeout: 60000 }).toBe(true);
    expect(document.querySelector('#photo-project')?.textContent).toBe(project.name);
    const shot = document.querySelector<HTMLSelectElement>('#photo-shot')!;
    const room = Array.from(shot.options).find((option) => option.value.startsWith('room:'));
    expect(room).toBeDefined();
    shot.value = room!.value;
    shot.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelector('#photo-stage canvas')).not.toBeNull();
    expect(
      document.querySelector<HTMLSelectElement>('#photo-resolution')?.options.length,
    ).toBeGreaterThan(0);
    expect(document.querySelector<HTMLButtonElement>('#photo-download')?.disabled).toBe(true);
    expect(JSON.parse(localStorage.getItem('custom-home.project.v1')!)).toEqual(project);
  } finally {
    window.dispatchEvent(new Event('pagehide'));
    localStorage.removeItem('custom-home.project.v1');
    sessionStorage.removeItem(PHOTO_SESSION);
  }
});
