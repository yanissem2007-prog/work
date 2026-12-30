import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { downloadPlate } from './downloadPlate';

const plate = { serial: 42, series: '126', wilaya: '31' };
const context = {
  beginPath: vi.fn(),
  roundRect: vi.fn(),
  fill: vi.fn(),
  fillText: vi.fn(),
  measureText: () => ({ width: 300 })
};
let blob: Blob | null;

beforeEach(() => {
  blob = new Blob(['png']);
  Object.defineProperty(document, 'fonts', { value: { load: vi.fn(async () => []) }, configurable: true });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(blob));
  URL.createObjectURL = vi.fn(() => 'blob:plate');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  vi.restoreAllMocks();
  context.fillText.mockClear();
});

it('draws the three groups in order and saves a named PNG', async () => {
  let saved = '';
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    saved = this.download;
  });
  await downloadPlate(plate);

  const x = Object.fromEntries(context.fillText.mock.calls.map(([text, left]) => [text, left]));
  expect(Object.keys(x).sort()).toEqual(['00042', '126', '31']);
  expect(x['00042']).toBeLessThan(x['126']);
  expect(x['126']).toBeLessThan(x['31']);
  expect(saved).toBe('WORK-00042-126-31.png');
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:plate');
});

it('reports a drawing that could not be made', async () => {
  blob = null;
  await expect(downloadPlate(plate)).rejects.toThrow('Could not draw the plate');
});
