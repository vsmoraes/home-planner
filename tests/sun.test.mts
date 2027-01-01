import { expect, it } from 'vitest';
import { clampHour, formatHour, isEvening, sunVector, validSun } from '../src/domain/sun.mjs';
import { furnishedSample, validateProject } from '../src/domain/model.mjs';
it('moves from east to west, through the south in the north and the north in the south', () => {
  // North is up: east is +x, south is +z.
  expect(sunVector(9).x).toBeGreaterThan(0);
  expect(sunVector(15).x).toBeLessThan(0);
  expect(sunVector(12).z).toBeGreaterThan(0);
  expect(sunVector(12, { north: 0, hemisphere: 'south' }).z).toBeLessThan(0);
  expect(sunVector(12).y).toBeGreaterThan(sunVector(8).y);
  expect(sunVector(20).y).toBeLessThan(0);
  const { x, y, z } = sunVector(10, { north: 75 });
  expect(Math.hypot(x, y, z)).toBeCloseTo(1, 6);
});
it('turns with the plan', () => {
  // North points right, so the noon sun in the south comes from the left.
  const noon = sunVector(12, { north: 90 });
  expect(noon.x).toBeLessThan(-0.5);
  expect(noon.z).toBeCloseTo(0, 6);
});
it('reads times and rejects broken settings', () => {
  expect(formatHour(15.25)).toBe('15:15');
  expect(clampHour(NaN)).toBe(15);
  expect(clampHour(40)).toBe(22);
  expect(isEvening(20)).toBe(true);
  expect(isEvening(12)).toBe(false);
  expect(validSun({ north: 45 })).toBe(true);
  for (const bad of [null, {}, { north: 400 }, { north: 0, hemisphere: 'east' }])
    expect(validSun(bad)).toBe(false);
});
it('is optional in saved projects and survives a round trip', () => {
  const project = furnishedSample();
  expect(validateProject(project).sun).toBeUndefined();
  const turned = { ...project, sun: { north: 90, hemisphere: 'south' as const } };
  expect(validateProject(JSON.parse(JSON.stringify(turned))).sun).toEqual(turned.sun);
  expect(() => validateProject({ ...project, sun: { north: 'up' } })).toThrow();
});
